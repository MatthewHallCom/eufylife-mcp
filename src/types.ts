// ── Raw API Response Types ──────────────────────────────────

export interface LoginResponse {
  res_code: number;
  message: string;
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user_id: string;
  email: string;
  user_info: UserInfo;
  devices: DeviceInfo[];
  customers: CustomerProfile[];
  has_blood_pressure: number;
  pop: number;
  user_center_token: string;
  user_center_id: string;
  T9150_min_version: string;
  scale_ota_message: unknown;
}

export interface UserInfo {
  id: string;
  nick_name: string;
  email: string;
  mobile: string;
  phone_code: string;
  country: string;
  timezone: string;
  avatar: string;
  unit_height: string;
  registered_region: string;
  request_host: string;
  t9147_sdk_flag: number;
  language: string;
  user_center_user_id: string;
  safety_email: string;
  is_device_init: number;
  init_device_name: string;
}

export interface DeviceInfo {
  id: string;
  sn: string;
  name: string;
  alias_name: string;
  bluetooth: {
    name: string;
    std_mac: string;
    ble_mac: string;
  };
  wifi: unknown;
  product: {
    id: string;
    name: string;
    region: string;
    default_name: string;
    icon_url: string;
    category: string;
    appliance: string;
    connect_type: number;
    description: string;
    product_code: string;
    wifi_ssid_prefix: string;
    wifi_ssid_prefix_full: string;
    index: number;
    create_time: number;
    update_time: number;
    is_show: boolean;
    tuya_pid: string;
    app_ble_ssid_prefix: string;
    device_ble_ssid_prefix: string;
    wifi_ssid_prefix_list: unknown;
    device_ble_ssid_prefix_list: unknown;
    is_additional: boolean;
    is_enable_whitelist: boolean;
    is_only_mega: boolean;
  };
  user_id: string;
  owner_info: unknown;
  home_id: string;
  home_name: string;
  room_id: string;
  room_name: string;
  connect_type: number;
  grant_by: number;
  software_version: string;
  index: number;
  device_key: string;
  create_time: number;
  update_time: number;
  hardware_version: string;
  scale_type: string;
  member_type: number;
  user_center_user_id: string;
  is_not_work: boolean;
  local_code: string;
  setting: {
    id: string;
    device_id: string;
    is_default: boolean;
    scale_setting: {
      unit_weight: string;
      safe_mode: number;
      heart_rate: boolean;
      tap_switch: boolean;
    };
  };
  need_update: boolean;
  update_version: {
    mcu: string;
    wifi: string;
    ble: string;
    res: string;
  };
  current_version: {
    mcu: string;
    wifi: string;
    ble: string;
    res: string;
  };
}

export interface CustomerProfile {
  id: string;
  default: boolean;
  index: number;
  customer_no: number;
  name: string;
  avatar: string;
  sex: string;
  birthday: number;
  height: number;
  target_weight: number;
  create_time: number;
  member_type: string;
  species: string;
  pet_id_number: string;
  home_card_order: unknown;
  skin_color: string;
  scale_card_order: unknown;
  update_time: number;
  update_nickname_time: number;
  unit_height: string;
}

export interface DeviceDataResponse {
  res_code: number;
  message: string;
  page_size: number;
  offset: number;
  data: DeviceRecord[];
}

export interface DeviceRecord {
  id: string;
  device_id: string;
  user_id: string;
  customer_id: string;
  group_id: string;
  create_time: number;
  update_time: number;
  scale_data: ScaleData;
  status: number;
  product_code: string;
}

export interface ScaleData {
  mode: number;
  weight: number;
  standard_weight: number;
  water_weight: number;
  bmi: number;
  body_fat: number;
  subcutaneous_fat_rate: number;
  visceral_fat_index: number;
  muscle: number;
  muscle_mass: number;
  skeletal_muscle_mass: number;
  bmr: number;
  bone: number;
  bone_mass: number;
  water: number;
  body_age: number;
  protein_ratio: number;
  impedance: number;
  visceral_fat: number;
  fat_free_weight: number;
  body_fat_mass: number;
  fat_mode: number;
  heart_rate: number;
  body_type: number;
  head_size: number;
  height: number;
}

export interface CustomerTargetResponse {
  res_code: number;
  message: string;
  target: {
    customer_id: string;
    target_weight: number;
    current_weight: number;
    weight_reach_time: number;
    target_weight_created_time: number;
    update_time: number;
    target_bodyfat: number;
    current_bodyfat: number;
    bodyfat_reach_time: number;
    target_bodyfat_created_time: number;
    target_muscle_mass: number;
    current_muscle_mass: number;
    muscle_mass_reach_time: number;
    target_muscle_mass_created_time: number;
    current_analysis: unknown;
    diet: unknown;
    sport: unknown;
    data: unknown;
    plan_time: number;
    weight_loss_info: unknown;
  };
}

// ── Processed Output Types ─────────────────────────────────

export interface Measurement {
  id: string;
  device_id: string;
  customer_id: string;
  timestamp: string;
  create_time: number;
  update_time: number;
  product_code: string;
  weight_kg: number | null;
  bmi: number | null;
  body_fat_pct: number | null;
  subcutaneous_fat_rate_pct: number | null;
  visceral_fat_index: number | null;
  muscle_pct: number | null;
  muscle_mass_kg: number | null;
  skeletal_muscle_mass_kg: number | null;
  bmr_kcal: number | null;
  bone_kg: number | null;
  bone_mass_kg: number | null;
  water_pct: number | null;
  body_age_years: number | null;
  protein_ratio_pct: number | null;
  visceral_fat_level: number | null;
  fat_free_weight_kg: number | null;
  body_fat_mass_kg: number | null;
  heart_rate_bpm: number | null;
  body_type: number | null;
  height_cm: number | null;
}
