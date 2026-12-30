import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicSupabaseConfig } from "./config";

/**
 * Server-side Supabase client for Server Components, Server Actions, and Route Handlers.
 * Reads and writes cookie-backed auth sessions using Next.js `cookies()`.
 */
export async function createSupabaseServerClient() {
  const { url, key } = getPublicSupabaseConfig();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component where cookie mutation is not permitted.
          // Safe to ignore when `src/proxy.ts` refreshes auth cookies on each request.
        }
      },
    },
  });
}
