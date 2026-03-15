import type {
  LoginResponse,
  DeviceDataResponse,
  DeviceRecord,
  CustomerProfile,
  DeviceInfo,
  CustomerTargetResponse,
  Measurement,
} from "../types.ts";

const API_BASE = "https://api.eufylife.com";
const CLIENT_ID = "eufy-app";
const CLIENT_SECRET = "8FHf22gaTKu7MZXqz5zytw";
const FETCH_TIMEOUT_MS = 30_000;
const TOKEN_REFRESH_BUFFER_S = 300;

const LOGIN_HEADERS: Record<string, string> = {
  Accept: "*/*",
  "Accept-Language": "en-US,en;q=0.9",
  "Accept-Encoding": "gzip, deflate, br",
  "User-Agent": "EufyLife-iOS-3.3.7",
  Category: "Health",
  Language: "en",
  Timezone: "UTC",
  Country: "US",
  "Content-Type": "application/json",
};

export class EufyLifeClient {
  private accessToken: string | null = null;
  private userId: string | null = null;
  private expiresAt: number = 0;
  private storedEmail: string | null = null;
  private storedPassword: string | null = null;
  private customers: CustomerProfile[] = [];
  private devices: DeviceInfo[] = [];

  async login(email: string, password: string): Promise<LoginResponse> {
    this.storedEmail = email;
    this.storedPassword = password;

    const res = await fetch(`${API_BASE}/v1/user/v2/email/login`, {
      method: "POST",
      headers: LOGIN_HEADERS,
      body: JSON.stringify({
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        email,
        password,
      }),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    const data = (await res.json()) as LoginResponse;

    if (data.res_code !== 1) {
      throw new Error(`Login failed: ${data.message || "unknown error"}`);
    }

    this.accessToken = data.access_token;
    this.userId = data.user_id;
    this.expiresAt = Math.floor(Date.now() / 1000) + data.expires_in;
    this.customers = data.customers ?? [];
    this.devices = data.devices ?? [];

    return data;
  }

  ensureAuth(): void {
    if (!this.accessToken || !this.userId) {
      throw new Error(
        "Not authenticated. Call login first or set EUFYLIFE_EMAIL/EUFYLIFE_PASSWORD env vars."
      );
    }
  }

  private async autoRefreshIfNeeded(): Promise<void> {
    const now = Math.floor(Date.now() / 1000);
    if (this.expiresAt - now < TOKEN_REFRESH_BUFFER_S) {
      if (this.storedEmail && this.storedPassword) {
        await this.login(this.storedEmail, this.storedPassword);
      } else {
        throw new Error("Token expired and no stored credentials for refresh.");
      }
    }
  }

  private get authHeaders(): Record<string, string> {
    return {
      Host: "api.eufylife.com",
      Accept: "*/*",
      Uid: this.userId!,
      "Accept-Encoding": "gzip, deflate, br",
      "User-Agent": "Eufylife-iOS-3.3.7-281",
      "Accept-Language": "en-US,en;q=0.9",
      Token: this.accessToken!,
    };
  }

  async getDeviceData(after?: number): Promise<DeviceRecord[]> {
    this.ensureAuth();
    await this.autoRefreshIfNeeded();

    let url = `${API_BASE}/v1/device/data`;
    if (after !== undefined) {
      url += `?after=${after}`;
    }

    const res = await fetch(url, {
      headers: this.authHeaders,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    const data = (await res.json()) as DeviceDataResponse;

    if (data.res_code !== 1) {
      throw new Error(
        `Failed to fetch device data: ${data.message || "unknown error"}`
      );
    }

    return data.data ?? [];
  }

  async getMeasurements(customerId?: string): Promise<Measurement[]> {
    const records = await this.getDeviceData();
    const all = this.processRecords(records, customerId);

    // Return only the most recent measurement per customer
    const latest = new Map<string, Measurement>();
    for (const m of all) {
      const existing = latest.get(m.customer_id);
      if (!existing || m.create_time > existing.create_time) {
        latest.set(m.customer_id, m);
      }
    }
    return Array.from(latest.values());
  }

  async getMeasurementHistory(
    since?: number,
    customerId?: string
  ): Promise<Measurement[]> {
    const records = await this.getDeviceData(since);
    return this.processRecords(records, customerId);
  }

  async getCustomerTarget(
    customerId: string
  ): Promise<CustomerTargetResponse> {
    this.ensureAuth();
    await this.autoRefreshIfNeeded();

    const res = await fetch(
      `${API_BASE}/v1/customer/target/${customerId}`,
      {
        headers: this.authHeaders,
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }
    );

    const data = (await res.json()) as CustomerTargetResponse;

    if (data.res_code !== 1) {
      throw new Error(
        `Failed to fetch customer target: ${data.message || "unknown error"}`
      );
    }

    return data;
  }

  getUsers(): CustomerProfile[] {
    this.ensureAuth();
    return this.customers;
  }

  getDevices(): DeviceInfo[] {
    this.ensureAuth();
    return this.devices;
  }

  getCustomerIds(): string[] {
    return this.customers.map((c) => c.id);
  }

  isAuthenticated(): boolean {
    return this.accessToken !== null && this.userId !== null;
  }

  private processRecords(
    records: DeviceRecord[],
    customerId?: string
  ): Measurement[] {
    let filtered = records;
    if (customerId) {
      filtered = records.filter((r) => r.customer_id === customerId);
    }

    return filtered.map((record) => {
      const sd = record.scale_data;
      return {
        id: record.id,
        device_id: record.device_id,
        customer_id: record.customer_id,
        timestamp: new Date(record.create_time * 1000).toISOString(),
        create_time: record.create_time,
        update_time: record.update_time,
        product_code: record.product_code,
        weight_kg: sd.weight ? sd.weight / 10 : null,
        bmi: nullIfZero(sd.bmi),
        body_fat_pct: nullIfZero(sd.body_fat),
        subcutaneous_fat_rate_pct: nullIfZero(sd.subcutaneous_fat_rate),
        visceral_fat_index: nullIfZero(sd.visceral_fat_index),
        muscle_pct: nullIfZero(sd.muscle),
        muscle_mass_kg: nullIfZero(sd.muscle_mass),
        skeletal_muscle_mass_kg: nullIfZero(sd.skeletal_muscle_mass),
        bmr_kcal: nullIfZero(sd.bmr),
        bone_kg: nullIfZero(sd.bone),
        bone_mass_kg: nullIfZero(sd.bone_mass),
        water_pct: nullIfZero(sd.water),
        body_age_years: nullIfZero(sd.body_age),
        protein_ratio_pct: nullIfZero(sd.protein_ratio),
        visceral_fat_level: nullIfZero(sd.visceral_fat),
        fat_free_weight_kg: nullIfZero(sd.fat_free_weight),
        body_fat_mass_kg: nullIfZero(sd.body_fat_mass),
        heart_rate_bpm: nullIfZero(sd.heart_rate),
        body_type: nullIfZero(sd.body_type),
        height_cm: nullIfZero(sd.height),
      };
    });
  }
}

function nullIfZero(value: number | undefined | null): number | null {
  if (value === undefined || value === null || value === 0) {
    return null;
  }
  return value;
}
