import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import type { SystemRole } from "@/lib/types";
import AdminUsersClient from "@/components/AdminUsersClient";

export default async function AdminUsersPage() {
  const session = await auth();
  if (!session || !isAdmin(session.user.systemRole as SystemRole)) redirect("/dashboard");

  const role = session.user.systemRole as SystemRole;

  const users = await prisma.user.findMany({
    where: { deletedAt: null },
    select: {
      id: true, fullName: true, email: true, systemRole: true,
      hourlyCostRatePln: true, dailyCapacityHours: true, isActive: true, createdAt: true,
    },
    orderBy: { fullName: "asc" },
  });

  const serialized = users.map((u) => ({
    ...u,
    hourlyCostRatePln: u.hourlyCostRatePln ? Number(u.hourlyCostRatePln) : null,
    createdAt: u.createdAt.toISOString(),
  }));

  return (
    <div className="p-8 max-w-5xl space-y-8">
      <div className="mb-6">
        <p className="ip-label mb-1">Administracja</p>
        <h1 className="text-2xl font-medium" style={{ color: "var(--text-1)" }}>Pracownicy</h1>
        <p className="text-sm mt-1" style={{ color: "var(--text-3)" }}>
          Zarządzaj kontami, rolami i stawkami godzinowymi zespołu.
        </p>
      </div>
      <AdminUsersClient users={serialized} currentUserId={session.user.id} isBoardOwner={role === "BOARD_OWNER"} />
    </div>
  );
}
