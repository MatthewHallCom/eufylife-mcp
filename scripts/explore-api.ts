#!/usr/bin/env bun
/**
 * EufyLife API Explorer — Step 0
 * Hit each known endpoint with real credentials, log full responses.
 * Usage: EUFYLIFE_EMAIL=you@email.com EUFYLIFE_PASSWORD=pass bun run scripts/explore-api.ts
 */

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const API_BASE = "https://api.eufylife.com";
const CLIENT_ID = "eufy-app";
const CLIENT_SECRET = "8FHf22gaTKu7MZXqz5zytw";

const email = process.env.EUFYLIFE_EMAIL;
const password = process.env.EUFYLIFE_PASSWORD;

if (!email || !password) {
  console.error(
    "Usage: EUFYLIFE_EMAIL=you@email.com EUFYLIFE_PASSWORD=pass bun run scripts/explore-api.ts"
  );
  process.exit(1);
}

const outDir = join(import.meta.dir, "api-responses");
await mkdir(outDir, { recursive: true });

async function save(name: string, data: unknown) {
  const path = join(outDir, `${name}.json`);
  await writeFile(path, JSON.stringify(data, null, 2));
  console.log(`  Saved → ${path}`);
}

function logSection(title: string) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`  ${title}`);
  console.log("=".repeat(60));
}

// ── 1. Login ────────────────────────────────────────────────

logSection("1. POST /v1/user/v2/email/login");

const loginHeaders = {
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

const loginRes = await fetch(`${API_BASE}/v1/user/v2/email/login`, {
  method: "POST",
  headers: loginHeaders,
  body: JSON.stringify({
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    email,
    password,
  }),
});

const loginData = await loginRes.json();
console.log(`  Status: ${loginRes.status}`);
console.log(`  res_code: ${loginData.res_code}`);
console.log(`  Top-level keys: ${Object.keys(loginData).join(", ")}`);

if (loginData.access_token) {
  console.log(`  access_token: ${loginData.access_token.slice(0, 20)}...`);
  console.log(`  user_id: ${loginData.user_id}`);
  console.log(`  expires_in: ${loginData.expires_in}`);
  console.log(`  devices: ${JSON.stringify(loginData.devices?.length ?? "missing")}`);
  console.log(`  customers: ${JSON.stringify(loginData.customers?.length ?? "missing")}`);

  if (loginData.customers?.length) {
    console.log(`  First customer keys: ${Object.keys(loginData.customers[0]).join(", ")}`);
  }
  if (loginData.devices?.length) {
    console.log(`  First device keys: ${Object.keys(loginData.devices[0]).join(", ")}`);
  }
}

await save("login", loginData);

if (loginData.res_code !== 1) {
  console.error("\n  Login failed. Cannot continue.");
  console.error(`  Message: ${loginData.message}`);
  process.exit(1);
}

// Auth headers for data endpoints
const authHeaders = {
  Host: "api.eufylife.com",
  Accept: "*/*",
  Uid: loginData.user_id,
  "Accept-Encoding": "gzip, deflate, br",
  "User-Agent": "Eufylife-iOS-3.3.7-281",
  "Accept-Language": "en-US,en;q=0.9",
  Token: loginData.access_token,
};

// ── 2. Device Data (full) ───────────────────────────────────

logSection("2. GET /v1/device/data (full history)");

const deviceRes = await fetch(`${API_BASE}/v1/device/data`, {
  headers: authHeaders,
});

const deviceData = await deviceRes.json();
console.log(`  Status: ${deviceRes.status}`);

const records = Array.isArray(deviceData) ? deviceData : deviceData?.data ?? [];
console.log(`  res_code: ${deviceData.res_code ?? "N/A (array response)"}`);
console.log(`  Total records: ${records.length}`);

if (records.length > 0) {
  const first = records[0];
  console.log(`  First record keys: ${Object.keys(first).join(", ")}`);
  if (first.scale_data) {
    console.log(`  scale_data keys: ${Object.keys(first.scale_data).join(", ")}`);
    console.log(`  scale_data.weight raw value: ${first.scale_data.weight}`);
  }
  // Show the most recent record too
  const last = records[records.length - 1];
  if (last.scale_data) {
    console.log(`  Latest record scale_data.weight: ${last.scale_data.weight}`);
    console.log(`  Latest record update_time: ${last.update_time}`);
  }
}

await save("device-data", deviceData);

// ── 3. Device Data (incremental) ────────────────────────────

logSection("3. GET /v1/device/data?after={timestamp} (incremental)");

// Use a timestamp from 7 days ago
const sevenDaysAgo = Math.floor(Date.now() / 1000) - 7 * 24 * 60 * 60;
const incrRes = await fetch(`${API_BASE}/v1/device/data?after=${sevenDaysAgo}`, {
  headers: authHeaders,
});

const incrData = await incrRes.json();
const incrRecords = Array.isArray(incrData) ? incrData : incrData?.data ?? [];
console.log(`  Status: ${incrRes.status}`);
console.log(`  res_code: ${incrData.res_code ?? "N/A"}`);
console.log(`  Records (last 7 days): ${incrRecords.length}`);

await save("device-data-incremental", incrData);

// ── 4. Customer All Target ──────────────────────────────────

logSection("4. GET /v1/customer/all_target");

const allTargetRes = await fetch(`${API_BASE}/v1/customer/all_target`, {
  headers: authHeaders,
});

const allTargetData = await allTargetRes.json();
console.log(`  Status: ${allTargetRes.status}`);
console.log(`  Top-level keys: ${Object.keys(allTargetData).join(", ")}`);
console.log(`  Full response preview: ${JSON.stringify(allTargetData).slice(0, 500)}`);

await save("customer-all-target", allTargetData);

// ── 5. Customer Target Detail ───────────────────────────────

const customerIds: string[] =
  loginData.customers?.map((c: any) => c.id ?? c.customer_id ?? c) ?? [];

if (customerIds.length > 0) {
  logSection(`5. GET /v1/customer/target/${customerIds[0]} (first customer)`);

  const detailRes = await fetch(`${API_BASE}/v1/customer/target/${customerIds[0]}`, {
    headers: authHeaders,
  });

  const detailData = await detailRes.json();
  console.log(`  Status: ${detailRes.status}`);
  console.log(`  Top-level keys: ${Object.keys(detailData).join(", ")}`);
  console.log(`  Full response preview: ${JSON.stringify(detailData).slice(0, 500)}`);

  await save("customer-target-detail", detailData);
} else {
  console.log("\n  Skipping customer detail — no customer IDs found in login response.");
  console.log("  Check login.json for how customers are structured.");
}

// ── Summary ─────────────────────────────────────────────────

logSection("DONE — Summary");
console.log(`  Responses saved to: ${outDir}/`);
console.log(`  Files: login.json, device-data.json, device-data-incremental.json,`);
console.log(`         customer-all-target.json, customer-target-detail.json`);
console.log(`\n  Review the JSON files and update the plan with actual response shapes.`);
