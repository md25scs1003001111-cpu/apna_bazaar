import { NextResponse } from "next/server";
import { prisma as db } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth/guards";

export async function GET() {
  const auth = await requireApiAdmin();
  if (!auth.ok) return auth.response;

  const stores = await db.store.findMany({
    select: {
      id: true,
      storeCode: true,
      name: true,
      formattedAddress: true,
      approvalStatus: true,
      rejectionReason: true,
      additionalInfoNote: true,
      isMockSeed: true,
      createdAt: true,
      retailer: {
        select: {
          id: true,
          retailerCode: true,
          ownerName: true,
          mobile: true,
          email: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ stores });
}
