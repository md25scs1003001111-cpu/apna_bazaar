import { NextResponse, type NextRequest } from "next/server";
import { ApplicationStatus } from "@prisma/client";
import { prisma as db } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth/guards";

const ALLOWED_STATUSES = new Set<ApplicationStatus>([
  "PENDING_VERIFICATION",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "ADDITIONAL_INFO_REQUIRED",
]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (!auth.ok) return auth.response;

  const { id: storeId } = await context.params;
  let body: { status?: string; note?: string };
  try {
    body = (await request.json()) as { status?: string; note?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const nextStatus = body.status as ApplicationStatus | undefined;
  if (!nextStatus || !ALLOWED_STATUSES.has(nextStatus)) {
    return NextResponse.json(
      { error: "Invalid application status value." },
      { status: 400 }
    );
  }

  const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";

  const existing = await db.store.findUnique({
    where: { id: storeId },
    select: { id: true, retailerId: true, approvalStatus: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Store not found." }, { status: 404 });
  }

  const updated = await db.$transaction(async (tx) => {
    const store = await tx.store.update({
      where: { id: storeId },
      data: {
        approvalStatus: nextStatus,
        rejectionReason: nextStatus === "REJECTED" ? note || null : null,
        additionalInfoNote:
          nextStatus === "ADDITIONAL_INFO_REQUIRED" ? note || null : null,
      },
      select: {
        id: true,
        storeCode: true,
        name: true,
        approvalStatus: true,
        rejectionReason: true,
        additionalInfoNote: true,
      },
    });

    await tx.retailer.update({
      where: { id: existing.retailerId },
      data: {
        applicationStatus: nextStatus,
        rejectionReason: nextStatus === "REJECTED" ? note || null : null,
        additionalInfoNote:
          nextStatus === "ADDITIONAL_INFO_REQUIRED" ? note || null : null,
      },
    });

    await tx.storeApprovalLog.create({
      data: {
        storeId,
        adminUserId: auth.ctx.account.appUserId,
        fromStatus: existing.approvalStatus,
        toStatus: nextStatus,
        note: note || null,
      },
    });

    return store;
  });

  return NextResponse.json({ store: updated });
}
