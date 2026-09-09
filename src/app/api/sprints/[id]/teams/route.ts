import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { SystemRole } from "@/lib/types";
// SystemRole is used in DELETE handler RBAC check

/** Count working days (Mon–Fri) between two dates inclusive */
function workingDays(start: Date, end: Date): number {
  let count = 0;
  const cur = new Date(start);
  cur.setHours(0, 0, 0, 0);
  const fin = new Date(end);
  fin.setHours(23, 59, 59, 999);
  while (cur <= fin) {
    const d = cur.getDay();
    if (d !== 0 && d !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (!["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: sprintId } = await params;
  const { teamId } = await req.json();

  if (!teamId) return NextResponse.json({ error: "teamId wymagany" }, { status: 400 });

  const [sprint, team] = await Promise.all([
    prisma.sprint.findUnique({ where: { id: sprintId } }),
    prisma.team.findUnique({
      where: { id: teamId },
      include: { members: { select: { userId: true } } },
    }),
  ]);

  if (!sprint) return NextResponse.json({ error: "Sprint nie istnieje" }, { status: 404 });
  if (!team) return NextResponse.json({ error: "Zespół nie istnieje" }, { status: 404 });

  // Calculate capacity: members × 6.5h × working days
  const memberCount = team.members.length;
  const days = workingDays(sprint.startDate, sprint.endDate);
  const totalCapacityHours = memberCount * 6.5 * days;

  const capacity = await prisma.teamSprintCapacity.upsert({
    where: { sprintId_teamId: { sprintId, teamId } },
    create: { sprintId, teamId, totalCapacityHours },
    update: { totalCapacityHours },
    include: { team: { select: { id: true, name: true } } },
  });

  return NextResponse.json({
    ...capacity,
    memberCount,
    workingDays: days,
    message: `Zespół "${team.name}" przypisany do sprintu. Pojemność: ${totalCapacityHours.toFixed(1)}h (${memberCount} os. × 6,5h × ${days} dni roboczych)`,
  }, { status: 201 });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Fix: RBAC gap — DELETE also requires coordinator role
  const role = session.user.systemRole as SystemRole;
  if (!["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: sprintId } = await params;
  const { teamId } = await req.json();

  await prisma.teamSprintCapacity.deleteMany({ where: { sprintId, teamId } });
  return NextResponse.json({ success: true });
}
