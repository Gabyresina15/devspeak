export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  isConfigured: boolean;
}

const PLACEHOLDER_URL = "https://placeholder-unconfigured.supabase.co";
const PLACEHOLDER_KEY = "placeholder-anon-key";

export function getSupabaseEnv(): SupabaseEnvConfig {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const rawKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

  const isConfigured =
    rawUrl.length > 0 &&
    rawKey.length > 0 &&
    !rawUrl.includes("your-project-ref") &&
    rawKey !== "your-supabase-anon-key";

  return {
    url: isConfigured ? rawUrl : PLACEHOLDER_URL,
    anonKey: isConfigured ? rawKey : PLACEHOLDER_KEY,
    isConfigured,
  };
}
