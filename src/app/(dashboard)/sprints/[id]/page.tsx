import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import type { SystemRole } from "@/lib/types";
import SprintDetailClient from "@/components/SprintDetailClient";

export default async function SprintDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const role = session!.user.systemRole as SystemRole;

  const [sprint, allTeams, backlogTickets] = await Promise.all([
    prisma.sprint.findUnique({
      where: { id },
      include: {
        teamCapacities: {
          include: {
            team: {
              include: {
                members: { include: { user: { select: { id: true, fullName: true, systemRole: true } } } },
                leader: { select: { id: true, fullName: true } },
              },
            },
          },
        },
        tickets: {
          include: {
            project: { select: { id: true, name: true } },
            assignees: { include: { user: { select: { id: true, fullName: true } } } },
            sprintTeam: { select: { id: true, name: true } },
            timeLogs: { select: { loggedHours: true } },
          },
          orderBy: [{ priority: "desc" }, { estimatedHours: "desc" }],
        },
      },
    }),
    // All available teams for assignment
    prisma.team.findMany({
      include: {
        leader: { select: { id: true, fullName: true } },
        members: { select: { userId: true } },
      },
      orderBy: { name: "asc" },
    }),
    // Unassigned tickets (Backlog) — no sprintId, ordered by priority
    prisma.ticket.findMany({
      where: { sprintId: null, status: { notIn: ["APPROVED", "CANCELLED"] } },
      include: {
        project: { select: { id: true, name: true } },
        assignees: { include: { user: { select: { id: true, fullName: true } } } },
      },
      orderBy: [{ priority: "desc" }, { estimatedHours: "desc" }],
      take: 100,
    }),
  ]);

  if (!sprint) notFound();

  const canManage = isAdmin(role) || role === "PROJECT_COORDINATOR";

  // Compute used capacity per team
  const teamUsedMap = new Map<string, number>();
  for (const t of sprint.tickets) {
    if (t.sprintTeamId && t.estimatedHours) {
      teamUsedMap.set(t.sprintTeamId, (teamUsedMap.get(t.sprintTeamId) ?? 0) + t.estimatedHours);
    }
  }

  const serialized = {
    ...sprint,
    startDate: sprint.startDate.toISOString(),
    endDate: sprint.endDate.toISOString(),
    createdAt: sprint.createdAt.toISOString(),
    teamCapacities: sprint.teamCapacities.map((tc) => ({
      ...tc,
      usedCapacityHours: teamUsedMap.get(tc.teamId) ?? 0,
      pct: tc.totalCapacityHours > 0 ? ((teamUsedMap.get(tc.teamId) ?? 0) / tc.totalCapacityHours) * 100 : 0,
    })),
    tickets: sprint.tickets.map((t) => ({
      ...t,
      deadline: t.deadline?.toISOString() ?? null,
      scheduledDate: t.scheduledDate?.toISOString() ?? null,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
      loggedHours: t.timeLogs.reduce((s, l) => s + l.loggedHours, 0),
    })),
  };

  const serializedBacklog = backlogTickets.map((t) => ({
    ...t,
    deadline: t.deadline?.toISOString() ?? null,
    scheduledDate: t.scheduledDate?.toISOString() ?? null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }));

  return (
    <SprintDetailClient
      sprint={serialized}
      allTeams={allTeams}
      backlogTickets={serializedBacklog}
      canManage={canManage}
      currentUserId={session!.user.id}
    />
  );
}
