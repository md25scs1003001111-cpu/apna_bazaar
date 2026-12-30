import { createBrowserClient } from "@supabase/ssr";
import { getPublicSupabaseConfig } from "./config";

/**
 * Browser-side Supabase client for Client Components.
 * Uses only public project URL and publishable/anon key.
 */
export function createSupabaseBrowserClient() {
  const { url, key } = getPublicSupabaseConfig();
  return createBrowserClient(url, key);
}
