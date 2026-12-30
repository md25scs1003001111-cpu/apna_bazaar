import { NextResponse, type NextRequest } from "next/server";
import { RoleType } from "@prisma/client";
import { prisma as db } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth/guards";

const ALLOWED_ROLES = new Set<RoleType>(["customer", "retailer", "admin"]);

/**
 * Admin-only role assignment/revocation endpoint.
 * No public registration path can ever invoke this route.
 */
export async function POST(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (!auth.ok) return auth.response;

  let body: { userId?: string; role?: string; action?: "grant" | "revoke" };
  try {
    body = (await request.json()) as {
      userId?: string;
      role?: string;
      action?: "grant" | "revoke";
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const targetUserId = body.userId?.trim();
  const role = body.role as RoleType | undefined;
  const action = body.action;

  if (!targetUserId || !role || !ALLOWED_ROLES.has(role) || (action !== "grant" && action !== "revoke")) {
    return NextResponse.json(
      { error: "Provide valid userId, role, and action ('grant' | 'revoke')." },
      { status: 400 }
    );
  }

  if (action === "revoke" && targetUserId === auth.ctx.account.appUserId && role === "admin") {
    return NextResponse.json(
      { error: "Administrators cannot revoke their own admin role." },
      { status: 400 }
    );
  }

  if (action === "grant") {
    await db.userRoleAssignment.upsert({
      where: { userId_role: { userId: targetUserId, role } },
      update: {},
      create: {
        userId: targetUserId,
        role,
        grantedBy: auth.ctx.account.appUserId,
      },
    });
  } else {
    await db.userRoleAssignment.deleteMany({
      where: { userId: targetUserId, role },
    });
  }

  const roles = await db.userRoleAssignment.findMany({
    where: { userId: targetUserId },
    select: { role: true },
  });

  return NextResponse.json({
    userId: targetUserId,
    roles: roles.map((r) => r.role),
  });
}
