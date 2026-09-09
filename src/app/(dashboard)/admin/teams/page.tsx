import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import type { SystemRole } from "@/lib/types";
import AdminTeamsClient from "@/components/AdminTeamsClient";

export default async function AdminTeamsPage() {
  const session = await auth();
  if (!session || !isAdmin(session.user.systemRole as SystemRole)) redirect("/dashboard");

  const [teams, users, projects] = await Promise.all([
    prisma.team.findMany({
      include: {
        leader: { select: { id: true, fullName: true, systemRole: true } },
        members: { include: { user: { select: { id: true, fullName: true, systemRole: true } } } },
        // Załaduj przypisane projekty żeby pokazać listę z opcją odpięcia
        projects: {
          include: {
            project: { select: { id: true, name: true, status: true } },
          },
        },
        _count: { select: { projects: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, fullName: true, systemRole: true },
      orderBy: { fullName: "asc" },
    }),
    prisma.project.findMany({
      where: { status: { in: ["CONTRACTED", "CONCEPT", "BUILDING_PERMIT", "AWAITING_PERMIT", "EXECUTIVE_DESIGN", "TENDER", "CONSTRUCTION"] } },
      select: { id: true, name: true },
      orderBy: { id: "asc" },
    }),
  ]);

  return (
    <div className="p-8 max-w-5xl">
      <div className="mb-6">
        <p className="ip-label mb-1">Administracja</p>
        <h1 className="text-2xl font-medium" style={{ color: "var(--text-1)" }}>Zespoły</h1>
        <p className="text-sm mt-1" style={{ color: "var(--text-3)" }}>
          Zarządzaj predefiniowanymi zespołami i przypisuj je do projektów jednym kliknięciem.
        </p>
      </div>
      <AdminTeamsClient
        teams={teams.map((t) => ({ ...t, updatedAt: undefined, createdAt: undefined }))}
        users={users}
        projects={projects}
      />
    </div>
  );
}
