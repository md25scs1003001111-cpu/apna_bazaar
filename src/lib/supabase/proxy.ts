import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "./config";

/**
 * Refreshes Supabase cookie-backed auth sessions inside Next.js 16 `src/proxy.ts`.
 * Also forwards Supabase Auth callback parameters (`code`, `token_hash`, `error_code`)
 * that land on `/` (Site URL fallback) directly to `/auth/confirm` so confirmation
 * links are never silently dropped on the portal homepage.
 */
export async function updateSession(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  if (
    pathname === "/" &&
    (searchParams.has("code") ||
      (searchParams.has("token_hash") && searchParams.has("type")) ||
      searchParams.has("error_code") ||
      searchParams.has("error"))
  ) {
    const confirmUrl = request.nextUrl.clone();
    confirmUrl.pathname = "/auth/confirm";
    return NextResponse.redirect(confirmUrl);
  }

  let supabaseResponse = NextResponse.next({ request });

  if (!isSupabaseConfigured()) {
    return supabaseResponse;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim()!;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
        if (headers) {
          Object.entries(headers).forEach(([headerKey, headerValue]) =>
            supabaseResponse.headers.set(headerKey, headerValue)
          );
        }
      },
    },
  });

  // Do not run code between createServerClient and getClaims() to avoid
  // subtle token-refresh desynchronization.
  const { data } = await supabase.auth.getClaims();
  const hasClaims = Boolean(data?.claims?.sub);

  // Optimistic redirect for unauthenticated access to `/admin`.
  // Real admin role verification still executes server-side on the route & API.
  if (pathname.startsWith("/admin") && !hasClaims) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/auth/customer/login";
    loginUrl.searchParams.set("redirect", "/admin");
    return NextResponse.redirect(loginUrl);
  }

  return supabaseResponse;
}
