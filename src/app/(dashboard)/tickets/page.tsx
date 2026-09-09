import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import TicketsView from "@/components/TicketsView";
import type { SystemRole } from "@/lib/types";

export default async function TicketsPage() {
  const session = await auth();
  const role = session!.user.systemRole as SystemRole;

  const where: Record<string, unknown> = {};
  if (role === "ARCHITECT") where.assignees = { some: { userId: session!.user.id } };
  if (role === "QUALITY_CONTROLLER") where.status = "CLIENT_REVIEW";

  const tickets = await prisma.ticket.findMany({
    where,
    include: {
      assignees: { include: { user: { select: { id: true, fullName: true } } } },
      project: { select: { id: true, name: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const serialized = tickets.map((t) => ({
    ...t,
    deadline: t.deadline ? t.deadline.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    scheduledDate: t.scheduledDate ? t.scheduledDate.toISOString() : null,
  }));

  return (
    <div className="p-8">
      <div className="mb-6">
        <p className="ip-label mb-1">PMO</p>
        <h1 className="text-2xl font-medium" style={{ color: "var(--text-1)" }}>Zadania</h1>
      </div>
      <TicketsView tickets={serialized} userRole={role} />
    </div>
  );
}
