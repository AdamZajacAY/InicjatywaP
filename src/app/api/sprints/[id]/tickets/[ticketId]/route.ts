import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { SystemRole } from "@/lib/types";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; ticketId: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (!["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: sprintId, ticketId } = await params;
  const body = await req.json();
  const teamId: string | undefined = body.teamId;

  const [sprint, ticket] = await Promise.all([
    prisma.sprint.findUnique({ where: { id: sprintId } }),
    prisma.ticket.findUnique({
      where: { id: ticketId },
      select: { id: true, estimatedHours: true, title: true, sprintTeamId: true },
    }),
  ]);

  if (!sprint) return NextResponse.json({ error: "Sprint nie istnieje" }, { status: 404 });
  if (!ticket) return NextResponse.json({ error: "Zadanie nie istnieje" }, { status: 404 });

  // Walidacja 1: Brak estymacji → blokada wrzucenia do sprintu
  if (!ticket.estimatedHours || ticket.estimatedHours <= 0) {
    return NextResponse.json({
      error: "Nie można dodać zadania bez estymacji godzin do sprintu. Oszacuj nakład pracy przed planowaniem.",
      code: "NO_ESTIMATE",
    }, { status: 422 });
  }

  // Walidacja 2: Sprawdzenie pojemności zespołu w tym sprincie
  if (teamId) {
    const capacity = await prisma.teamSprintCapacity.findUnique({
      where: { sprintId_teamId: { sprintId, teamId } },
    });

    if (!capacity) {
      return NextResponse.json({
        error: "Zespół nie jest przypisany do tego sprintu. Najpierw dodaj zespół do sprintu.",
        code: "TEAM_NOT_IN_SPRINT",
      }, { status: 422 });
    }

    // Compute currently used hours for this team in this sprint (excluding this ticket if already assigned)
    const usedResult = await prisma.ticket.aggregate({
      where: {
        sprintId,
        sprintTeamId: teamId,
        id: { not: ticketId }, // exclude current ticket (re-assignment)
      },
      _sum: { estimatedHours: true },
    });

    const currentlyUsed = Number(usedResult._sum.estimatedHours ?? 0);
    const afterAssignment = currentlyUsed + ticket.estimatedHours;

    if (afterAssignment > capacity.totalCapacityHours) {
      return NextResponse.json({
        error: `Pojemność zespołu w tym sprincie została przekroczona. Brak roboczogodzin. (${currentlyUsed.toFixed(1)} + ${ticket.estimatedHours}h = ${afterAssignment.toFixed(1)}h > ${capacity.totalCapacityHours.toFixed(1)}h dostępnych)`,
        code: "CAPACITY_EXCEEDED",
        detail: {
          used: currentlyUsed,
          adding: ticket.estimatedHours,
          total: capacity.totalCapacityHours,
          overflow: afterAssignment - capacity.totalCapacityHours,
        },
      }, { status: 422 });
    }
  }

  // Assign ticket to sprint (and optionally to a team)
  const updated = await prisma.ticket.update({
    where: { id: ticketId },
    data: {
      sprintId,
      ...(teamId && { sprintTeamId: teamId }),
    },
    include: {
      project: { select: { id: true, name: true } },
      assignees: { include: { user: { select: { id: true, fullName: true } } } },
      sprintTeam: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json(updated, { status: 200 });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; ticketId: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  // Fix: RBAC gap — DELETE also requires coordinator role
  if (!["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { ticketId } = await params;

  await prisma.ticket.update({
    where: { id: ticketId },
    data: { sprintId: null, sprintTeamId: null },
  });

  return NextResponse.json({ success: true });
}
