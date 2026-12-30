import { NextResponse } from "next/server";
import { prisma as db } from "@/lib/db";
import { requireApiRole } from "@/lib/auth/guards";

/**
 * Retailer-scoped store list.
 * Strictly isolated to the authenticated retailer's own stores (or admin).
 */
export async function GET() {
  const auth = await requireApiRole(["retailer", "admin"]);
  if (!auth.ok) return auth.response;

  const isAdmin = auth.ctx.account.roles.includes("admin");
  const retailerId = auth.ctx.account.retailer?.id;

  if (!isAdmin && !retailerId) {
    return NextResponse.json({ stores: [] });
  }

  const stores = await db.store.findMany({
    where: isAdmin ? undefined : { retailerId },
    select: {
      id: true,
      storeCode: true,
      name: true,
      formattedAddress: true,
      approvalStatus: true,
      rejectionReason: true,
      additionalInfoNote: true,
      isOpen: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ stores });
}
