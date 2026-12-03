//===================================
// Mirrored from open-bsp-api/.../_shared/types/extra_types.ts
//
// To re-sync: paste the API file over this one, then re-apply each line tagged
// `// @ui-divergence` below (run `scripts/check-type-sync.sh` to list them).
// Pure UI-only additions (no API counterpart) live in ./ui_types.ts.
//===================================

// @ui-divergence: import Json instead of the API's DatabaseGenerated +
// SQLToolConfig (server-only deps the UI does not vendor).
import type { Json } from "../db_types";

export type Memory = {
  [key: string]: string | undefined | Memory;
};

export type PreprocessingConfig = {
  mode?: "active" | "inactive";
  model?: "gemini-2.5-pro" | "gemini-2.5-flash";
  api_key?: string;
  language?: string;
  extra_prompt?: string;
};

export type BusinessHoursDay =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";
export type BusinessHoursTimeRange = { start_time: string; end_time: string };
export type BusinessHoursSchedule = {
  enabled?: boolean;
  mode: "all_days" | "per_day";
  timezone: string;
  all_days: BusinessHoursTimeRange;
  per_day: Record<
    BusinessHoursDay,
    BusinessHoursTimeRange & { enabled: boolean }
  >;
  holidays?: Array<{
    date: string;
    closed: boolean;
    start_time?: string;
    end_time?: string;
  }>;
};
export type BusinessHoursSettings = BusinessHoursSchedule & {
  handoff_message?: string;
  queue_overrides?: Record<string, BusinessHoursSchedule | null>;
  outside_hours_message?: string;
  no_agents_message?: string;
};

export type OrganizationExtra = {
  business_hours?: BusinessHoursSettings;
  response_delay_seconds?: number;
  welcome_message?: string;
  authorized_contacts_only?: boolean;
  default_agent_id?: string;
  media_preprocessing?: PreprocessingConfig;
  error_messages_direction?: "internal" | "outgoing";
};

export type WhatsAppOrganizationAddressExtra = {
  waba_id?: string;
  business_id?: string;
  application_id?: string;
  phone_number?: string;
  verified_name?: string;
  quality_rating?: string;
  phone_number_status?: string;
  messaging_limit_tier?: string;
  profile_synced_at?: string;
  business_profile?: {
    about?: string;
    address?: string;
    description?: string;
    email?: string;
    profile_picture_url?: string;
    websites?: string[];
    vertical?: string;
  };
  flow_type?: "only_waba" | "new_phone_number" | "existing_phone_number";
  access_token?: string; // Meta system-user token
  callback_url?: string | null;
  verify_token?: string | null;
};

export type InstagramOrganizationAddressExtra = {
  ig_user_id?: string;
  username?: string;
  name?: string;
  profile_picture_url?: string;
  access_token?: string; // Per-IG-account OAuth user token (long-lived, 60 days)
  token_expires_at?: string; // ISO; when the long-lived token expires
  token_refreshed_at?: string; // ISO; last successful refresh (or initial issue)
  scopes?: string[]; // granted permissions
  needs_reauth?: string; // ISO; set when a refresh failed and re-login is required
};

// Union — the column accepts either shape; consumers narrow via the row's
// `service` column (or via a cast at WA-/IG-specific read sites).
export type OrganizationAddressExtra =
  | WhatsAppOrganizationAddressExtra
  | InstagramOrganizationAddressExtra
  | TikTokOrganizationAddressExtra
  | WhatsAppWebOrganizationAddressExtra;

export type WhatsAppWebOrganizationAddressExtra = {
  access_token?: never;
  phone_number?: string;
  connection_method?: "linked_device";
  connection_issue?: "logged_out" | "temporary_ban" | null;
};

// Public profile only. Tokens live in backend-only tiktok_credentials.
export type TikTokOrganizationAddressExtra = {
  access_token?: never;
  refresh_token?: never;
  open_id?: string;
  username?: string;
  name?: string;
  profile_picture_url?: string;
  token_expires_at?: string;
  scopes?: string[];
  needs_reauth?: string;
};

export type ConversationExtra = {
  memory?: Memory;
  // @ui-divergence: paused/archived/pinned are `string | null` (API: `string`).
  paused?: string | null;
  archived?: string | null;
  pinned?: string | null;
  default_agent_id?: string;
  // @ui-divergence: `draft` is UI-only (API has a commented-out `test_run`).
  draft?: {
    text: string;
    origin: string;
    timestamp: string;
  } | null;
};

export type ContactExtra = Record<PropertyKey, never>;

export type WhatsAppContactAddressExtra = {
  name?: string;
  username?: string;
  phone_number?: string;
  bsuid?: string;
  address_type?: "phone" | "bsuid";
  synced?: {
    // if the contact address was synced from WhatsApp
    name: string;
    action: "add" | "remove";
  };
  replaces_address?: string;
  replaced_by_address?: string;
};

export type InstagramContactAddressExtra = {
  name?: string;
  username?: string;
  biography?: string;
  profile_picture_url?: string;
  name_fetched_at?: string;
  replaces_address?: string;
  replaced_by_address?: string;
};

// Union — the column accepts either shape; consumers narrow via the row's
// `service` column (or via the per-service Row/Insert aliases below).
export type ContactAddressExtra =
  | WhatsAppContactAddressExtra
  | InstagramContactAddressExtra;

// Function tools have a JSON input (data part).
export type LocalFunctionToolConfig = {
  provider: "local";
  type: "function";
  name: string;
};

// Custom tools have a free-grammar input (text part).
export type LocalCustomToolConfig = {
  provider: "local";
  type: "custom";
  name: string;
};

export type LocalSimpleToolConfig =
  | LocalFunctionToolConfig
  | LocalCustomToolConfig;

export type LocalMCPToolConfig = {
  provider: "local";
  type: "mcp";
  label: string; // server label
  config: {
    url: string;
    // @ui-divergence: `product` includes "openbsp" (API: "calendar" | "sheets").
    product?: "calendar" | "sheets" | "openbsp";
    headers?: Record<string, string>;
    allowed_tools?: string[];
    files?: string[];
    email?: string;
  };
};

export type LocalSQLToolConfig = {
  provider: "local";
  type: "sql";
  label: string; // database label
  // @ui-divergence: `config` is Json (API: SQLToolConfig, not vendored UI-side).
  config: Json;
};

export type LocalHTTPToolConfig = {
  provider: "local";
  type: "http";
  label: string; // client label
  config: {
    headers?: Record<string, string>;
    url?: string;
    methods?: string[];
  };
};

export type LocalSpecialToolConfig = LocalSQLToolConfig | LocalHTTPToolConfig;

export type ToolConfig =
  | LocalSimpleToolConfig
  | LocalSpecialToolConfig
  | LocalMCPToolConfig;

export type HumanAgentExtra = {
  // @ui-divergence: role enum inlined (API: DatabaseGenerated[...]["Enums"]["role"]).
  role: "agent" | "member" | "supervisor" | "admin" | "owner";
  invitation?: {
    organization_name: string;
    email: string;
    status: "pending" | "accepted" | "rejected";
  };
};

// HumanAgentExtraInsert / HumanAgentExtraUpdate moved to ./ui_types.ts (UI-only).

export type AIAgentExtra = {
  mode?: "active" | "draft" | "inactive";
  description?: string;
  api_url?: string;
  api_key?: string;
  model?: string;
  // Keep A2A for existing configured agents; new agents can use Responses.
  protocol?: "a2a" | "chat_completions" | "responses";
  response_delay_seconds?: number;
  welcome_message?: string;
  multi_message_response?: boolean;
  max_messages?: number;
  temperature?: number;
  max_tokens?: number;
  thinking?: "minimal" | "low" | "medium" | "high";
  instructions?: string;
  send_inline_files_up_to_size_mb?: number;
  tools?: ToolConfig[];
};
