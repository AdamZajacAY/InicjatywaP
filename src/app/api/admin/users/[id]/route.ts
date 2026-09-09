import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/admin";
import { SystemRole } from "@/lib/types";
import type { SystemRole as SystemRoleType } from "@/lib/types";

const VALID_ROLES = Object.values(SystemRole);

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.systemRole as SystemRoleType)) {
    return NextResponse.json({ error: "Forbidden — wymagana rola: Zarząd lub COO." }, { status: 403 });
  }

  const { id } = await params;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  // Prevent admin from accidentally deactivating their own account
  if (body.isActive === false && id === session.user.id) {
    return NextResponse.json({ error: "Nie możesz dezaktywować własnego konta." }, { status: 400 });
  }

  if (body.systemRole && !VALID_ROLES.includes(body.systemRole)) {
    return NextResponse.json({ error: "Nieprawidłowa rola w systemie." }, { status: 422 });
  }

  let user;
  try {
    user = await prisma.user.update({
      where: { id },
      data: {
        ...(body.systemRole && { systemRole: body.systemRole as SystemRoleType }),
        ...(body.hourlyCostRatePln !== undefined && {
          hourlyCostRatePln: body.hourlyCostRatePln ? parseFloat(body.hourlyCostRatePln) : null,
        }),
        ...(body.dailyCapacityHours !== undefined && {
          dailyCapacityHours: parseFloat(body.dailyCapacityHours) || 6.5,
        }),
        ...(body.isActive !== undefined && { isActive: body.isActive }),
      },
      select: { id: true, fullName: true, email: true, systemRole: true, isActive: true,
                hourlyCostRatePln: true, dailyCapacityHours: true },
    });
  } catch (err: unknown) {
    const code = (err as { code?: string }).code;
    if (code === "P2025") {
      return NextResponse.json({ error: "Pracownik nie istnieje." }, { status: 404 });
    }
    throw err;
  }

  return NextResponse.json({
    ...user,
    hourlyCostRatePln: user.hourlyCostRatePln ? Number(user.hourlyCostRatePln) : null,
  });
}
