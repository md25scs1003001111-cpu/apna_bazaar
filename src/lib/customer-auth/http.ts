import "server-only";
import { NextResponse } from "next/server";
import {
  MissingClientIpError,
  extractTrustedClientIp,
  isDeployedEnvironment,
  resolveClientIpBucket,
  type ClientIpBucket,
  type EnvLike,
} from "./secrets";
import {
  CUSTOMER_SESSION_COOKIE_NAME,
  computeSessionCookieMaxAgeSeconds,
} from "./tokens";

/**
 * Shared HTTP utilities for Customer ID + PIN route handlers:
 * - Secure HttpOnly SameSite=Lax session cookies
 * - Same-origin CSRF check on state-changing requests
 * - Trusted-proxy IP extraction (never spoofing-prone leftmost X-Forwarded-For)
 * - Server-configured canonical origin builder for email links
 */

export function setCustomerSessionCookie(
  response: NextResponse,
  rawToken: string,
  session: { expiresAt: Date; absoluteExpiresAt: Date; revokedAt: Date | null },
  now: Date = new Date()
): void {
  const maxAge = computeSessionCookieMaxAgeSeconds(session, now);
  response.cookies.set(CUSTOMER_SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isDeployedEnvironment(),
    maxAge,
  });
}

export function clearCustomerSessionCookie(response: NextResponse): void {
  response.cookies.set(CUSTOMER_SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isDeployedEnvironment(),
    maxAge: 0,
  });
}

export function readCustomerSessionCookieFromRequest(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const eqIdx = pair.indexOf("=");
    if (eqIdx === -1) continue;
    const name = pair.slice(0, eqIdx).trim();
    if (name === CUSTOMER_SESSION_COOKIE_NAME) {
      const value = pair.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

/**
 * Same-origin CSRF defense for state-changing POST/PATCH/DELETE handlers.
 * Allows requests with no Origin/Referer (e.g. server-to-server tests/curl)
 * while rejecting mismatched cross-origin browser requests.
 */
export function verifySameOriginRequest(request: Request): NextResponse | null {
  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");
  const sourceHeader = originHeader || refererHeader;
  if (!sourceHeader) return null;

  let sourceOrigin: string;
  try {
    sourceOrigin = new URL(sourceHeader).origin;
  } catch {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  let requestOrigin: string;
  try {
    requestOrigin = new URL(request.url).origin;
  } catch {
    return NextResponse.json({ error: "Invalid request URL." }, { status: 403 });
  }

  const configuredOrigin =
    process.env.APP_ORIGIN?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim();
  const allowedOrigins = new Set<string>([requestOrigin]);
  if (configuredOrigin) {
    try {
      allowedOrigins.add(new URL(configuredOrigin).origin);
    } catch {
      // Ignore invalid optional env here; email builder validates strictly
    }
  }

  if (!allowedOrigins.has(sourceOrigin)) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  }
  return null;
}

export function resolveRequestIpBucket(
  request: Request,
  env: EnvLike = process.env
): { ok: true; bucket: ClientIpBucket } | { ok: false; response: NextResponse } {
  const trustedIp = extractTrustedClientIp(request.headers, { env });
  try {
    const bucket = resolveClientIpBucket(trustedIp, { env });
    return { ok: true, bucket };
  } catch (err) {
    if (err instanceof MissingClientIpError) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Request could not be verified safely. Please try again later." },
          { status: 503 }
        ),
      };
    }
    throw err;
  }
}

export function getSanitizedUserAgent(request: Request): string | null {
  const ua = request.headers.get("user-agent")?.trim();
  if (!ua) return null;
  return ua.slice(0, 256);
}

export function buildServerAppUrl(
  pathname: string,
  params?: Record<string, string>,
  env: EnvLike = process.env
): string {
  const rawOrigin = env.APP_ORIGIN?.trim() || env.NEXT_PUBLIC_APP_URL?.trim();
  const origin = rawOrigin || (!isDeployedEnvironment(env) ? "http://localhost:3000" : "");
  if (!origin) {
    throw new Error("APP_ORIGIN (or NEXT_PUBLIC_APP_URL) is required in deployed environments.");
  }
  const url = new URL(pathname, origin);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

export async function readSafeJsonBody(
  request: Request
): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; response: NextResponse }> {
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        ok: false,
        response: NextResponse.json({ error: "Invalid request payload." }, { status: 400 }),
      };
    }
    return { ok: true, body: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 }),
    };
  }
}
