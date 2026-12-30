/**
 * Server-only environment validation helpers.
 * Throws cleanly at call time when required backend variables are missing.
 * NEVER import this file into Client Components.
 */

export function getRequiredServerEnv(name: string): string {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(
      `Missing required server environment variable: ${name}. See .env.example for setup instructions.`
    );
  }
  return value.trim();
}

export function getDatabaseConfigStatus() {
  return {
    hasDatabaseUrl: Boolean(process.env.DATABASE_URL?.trim()),
    hasDirectUrl: Boolean(process.env.DIRECT_URL?.trim()),
    hasSupabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()),
    hasSupabaseAnonKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()),
    hasServiceRoleKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
  };
}
