import { NextResponse } from "next/server";
import {
  AuthServiceUnavailableError,
  getVerifiedAuthContext,
} from "@/lib/auth/guards";
import { mapAuthUserToVerifiedFlags } from "@/lib/auth/provisioning";

/**
 * Returns the currently verified Supabase Auth user and provisioned application account.
 * NEVER auto-creates a customer or retailer row on read.
 */
export async function GET() {
  let ctx;
  try {
    ctx = await getVerifiedAuthContext();
  } catch (err) {
    if (err instanceof AuthServiceUnavailableError) {
      return NextResponse.json(
        { authenticated: false, account: null, error: err.message },
        { status: 503 }
      );
    }
    throw err;
  }

  if (!ctx) {
    return NextResponse.json({ authenticated: false, account: null }, { status: 401 });
  }

  const flags = mapAuthUserToVerifiedFlags(ctx.authUser);

  return NextResponse.json({
    authenticated: true,
    authUser: {
      id: ctx.authUser.id,
      email: flags.email,
      phone: flags.phone,
      emailVerified: flags.emailVerified,
      phoneVerified: flags.phoneVerified,
    },
    account: ctx.account,
    needsProvisioning: ctx.account === null,
  });
}
