import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseConfig } from "./config";

/**
 * Privileged server-only Supabase admin client.
 * NEVER import into Client Components or expose SUPABASE_SERVICE_ROLE_KEY to browsers.
 * Returns null if SUPABASE_SERVICE_ROLE_KEY is not configured in the current environment.
 */
export function createSupabaseAdminClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!serviceRoleKey || serviceRoleKey.includes("<")) {
    return null;
  }
  const { url } = getPublicSupabaseConfig();
  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
