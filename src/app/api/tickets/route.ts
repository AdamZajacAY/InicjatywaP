import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { nextTicketId } from "@/server/services/counter";
import { audit, getIp } from "@/server/services/audit";
import { parseBody, isErrorResponse } from "@/server/middleware/withValidation";
import { ticketCreateSchema } from "@/server/validators/schemas";
import { TicketStatus } from "@/lib/types";
import type { SystemRole } from "@/lib/types";

export async function GET(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  const sprintId = searchParams.get("sprintId");
  const role = session.user.systemRole as SystemRole;

  const where: Record<string, unknown> = {};
  if (projectId) where.projectId = projectId;
  if (sprintId) where.sprintId = sprintId;
  if (role === "ARCHITECT") where.assignees = { some: { userId: session.user.id } };
  if (role === "QUALITY_CONTROLLER") where.status = "CLIENT_REVIEW";

  const tickets = await prisma.ticket.findMany({
    where,
    include: {
      assignees: { include: { user: { select: { id: true, fullName: true } } } },
      project: { select: { id: true, name: true } },
      sprint: { select: { id: true, name: true } },
      _count: { select: { timeLogs: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(tickets);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;

  const parsed = await parseBody(req, ticketCreateSchema);
  if (isErrorResponse(parsed)) return parsed;
  const { title, description, projectId, sprintId, status, priority, estimatedHours, deadline, assigneeIds } = parsed.data;

  const project = await prisma.project.findUnique({ where: { id: projectId }, select: { id: true, coordinatorId: true } });
  if (!project) return NextResponse.json({ error: "Projekt nie istnieje" }, { status: 404 });

  // Reguła A: Tylko Koordynator tego projektu lub Zarząd/COO może tworzyć zadania
  const isProjectCoordinator = project.coordinatorId === session.user.id;
  const isAdmin = ["BOARD_OWNER", "COO"].includes(role);
  if (!isAdmin && !isProjectCoordinator) {
    return NextResponse.json({
      error: "Tylko Koordynator Projektu może tworzyć nowe zadania.",
    }, { status: 403 });
  }

  const id = await nextTicketId(project.id);

  const ticket = await prisma.ticket.create({
    data: {
      id,
      title,
      description,
      projectId,
      sprintId: sprintId || null,
      status: (status ?? "BACKLOG") as TicketStatus,
      priority: priority ?? "NORMAL",
      estimatedHours: estimatedHours ?? null,
      deadline: deadline ? new Date(deadline) : null,
      assignees: assigneeIds?.length
        ? { create: (assigneeIds as string[]).map((userId) => ({ userId })) }
        : undefined,
    },
    include: {
      assignees: { include: { user: { select: { id: true, fullName: true } } } },
    },
  });

  await audit({ actorId: session.user.id, action: "CREATE", entity: "Ticket", entityId: ticket.id, after: { id: ticket.id, title, projectId }, ip: getIp(req) });

  return NextResponse.json(ticket, { status: 201 });
}
