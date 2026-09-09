import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/rbac";
import { parseBody, isErrorResponse } from "@/server/middleware/withValidation";
import { ticketUpdateSchema } from "@/server/validators/schemas";
import { TicketStatus } from "@/lib/types";
import type { SystemRole } from "@/lib/types";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  // Fix 4: BD_LEADER cannot access tickets
  if (!canAccess(role, "tickets")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const ticket = await prisma.ticket.findUnique({
    where: { id },
    include: {
      assignees: { include: { user: { select: { id: true, fullName: true, systemRole: true } } } },
      project: { select: { id: true, name: true } },
      sprint: { select: { id: true, name: true } },
      timeLogs: { include: { user: { select: { id: true, fullName: true } } }, orderBy: { dateLogged: "desc" } },
      blockedBy: { include: { blockingTicket: { select: { id: true, title: true, status: true } } } },
      blocks: { include: { blockedTicket: { select: { id: true, title: true, status: true } } } },
      notes: { include: { author: { select: { id: true, fullName: true } } }, orderBy: { createdAt: "desc" } },
    },
  });

  if (!ticket) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Fix 4: ARCHITECT can only read their own tickets; QUALITY_CONTROLLER only VERIFY
  if (role === "ARCHITECT") {
    const isAssigned = ticket.assignees.some((a) => a.user.id === session.user.id);
    if (!isAssigned) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (role === "QUALITY_CONTROLLER" && ticket.status !== "CLIENT_REVIEW") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(ticket);
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (!canAccess(role, "tickets")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const parsed = await parseBody(req, ticketUpdateSchema);
  if (isErrorResponse(parsed)) return parsed;
  const body = parsed.data;

  const ticket = await prisma.ticket.findUnique({
    where: { id },
    include: {
      assignees: { select: { userId: true } },
      project: { select: { coordinatorId: true, leadArchitectId: true } },
    },
  });
  if (!ticket) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isAdmin = ["BOARD_OWNER", "COO"].includes(role);
  const isProjectOwner =
    ticket.project.coordinatorId === session.user.id ||
    ticket.project.leadArchitectId === session.user.id;

  // QUALITY_CONTROLLER can only act on VERIFY tickets
  if (role === "QUALITY_CONTROLLER" && ticket.status !== "CLIENT_REVIEW") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // ARCHITECT can only update their own tickets — chyba że prowadzi ten projekt
  if (role === "ARCHITECT" && !isProjectOwner) {
    const isAssigned = ticket.assignees.some((a) => a.userId === session.user.id);
    if (!isAssigned) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Reguła B dotyczy PRZEJŚCIA do stanu Zatwierdzone, nie samego faktu wysłania
  // aktualnego statusu. Wcześniej ponowny zapis już zatwierdzonego zadania (np.
  // poprawka literówki w tytule) był odrzucany komunikatem o zamykaniu zadania.
  const statusChanged = body.status !== undefined && body.status !== ticket.status;

  if (statusChanged && body.status === "APPROVED" && !isAdmin && !isProjectOwner) {
    return NextResponse.json({
      error: "Tylko Koordynator Projektu może zamknąć zadanie jako Wykonane.",
    }, { status: 403 });
  }

  // ARCHITECT — może zmieniać status w zakresie roboczym (nie zatwierdza, nie archiwizuje)
  const ARCHITECT_ALLOWED_STATUSES = ["BACKLOG", "PLANNED", "IN_PROGRESS", "INTERNAL_REVIEW", "INTERNAL_REVISIONS", "BLOCKED"];
  if (role === "ARCHITECT" && !isProjectOwner && statusChanged && !ARCHITECT_ALLOWED_STATUSES.includes(body.status!)) {
    return NextResponse.json({
      error: "Tylko Koordynator Projektu może zatwierdzić lub zarchiwizować zadanie.",
    }, { status: 403 });
  }

  // Architekt-wykonawca zmienia wyłącznie status; architekt prowadzący projekt
  // ma pełną edycję swojego zadania.
  const statusOnly = role === "ARCHITECT" && !isProjectOwner;

  const data: Record<string, unknown> = {};
  if (body.status !== undefined) data.status = body.status as TicketStatus;
  if (!statusOnly) {
    if (body.title !== undefined)          data.title = body.title;
    if (body.description !== undefined)    data.description = body.description;
    if (body.priority !== undefined)       data.priority = body.priority;
    if (body.sprintId !== undefined)       data.sprintId = body.sprintId || null;
    if (body.deadline !== undefined)       data.deadline = body.deadline ? new Date(body.deadline) : null;
    if (body.estimatedHours !== undefined) data.estimatedHours = body.estimatedHours ?? null;
    if (body.scheduledDate !== undefined)  data.scheduledDate = body.scheduledDate ? new Date(body.scheduledDate) : null;
  }

  // Capacity check when scheduledDate or estimatedHours changes with assignees
  if (body.scheduledDate && body.estimatedHours) {
    const assigneeIds = ticket.assignees.map((a) => a.userId);
    if (assigneeIds.length > 0) {
      for (const uid of assigneeIds) {
        const user = await prisma.user.findUnique({ where: { id: uid }, select: { fullName: true, dailyCapacityHours: true } });
        if (!user) continue;

        const dayStart = new Date(body.scheduledDate); dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(body.scheduledDate); dayEnd.setHours(23, 59, 59, 999);

        const existing = await prisma.ticket.aggregate({
          where: {
            id: { not: id },
            scheduledDate: { gte: dayStart, lte: dayEnd },
            assignees: { some: { userId: uid } },
            status: { notIn: [TicketStatus.APPROVED, TicketStatus.CANCELLED] },
          },
          _sum: { estimatedHours: true },
        });

        const total = Number(existing._sum.estimatedHours ?? 0) + Number(body.estimatedHours);
        if (total > user.dailyCapacityHours) {
          return NextResponse.json({
            error: `Pracownik ${user.fullName} przekroczył limit ${user.dailyCapacityHours}h w tym dniu (zaplanowano ${total.toFixed(1)}h). Zmień datę lub przydziel zadanie innej osobie.`,
            code: "CAPACITY_EXCEEDED",
            userId: uid,
          }, { status: 422 });
        }
      }
    }
  }

  const updated = await prisma.ticket.update({ where: { id }, data });

  // Przypisania i zależności — wcześniej edycje z panelu bocznego były po cichu
  // gubione, bo PATCH w ogóle ich nie obsługiwał.
  if (!statusOnly && body.assigneeIds !== undefined) {
    const next = [...new Set(body.assigneeIds)];
    const users = await prisma.user.findMany({ where: { id: { in: next } }, select: { id: true } });
    if (users.length !== next.length) {
      return NextResponse.json({ error: "Któryś ze wskazanych użytkowników nie istnieje." }, { status: 422 });
    }
    await prisma.$transaction([
      prisma.ticketAssignee.deleteMany({ where: { ticketId: id, userId: { notIn: next.length ? next : ["__none__"] } } }),
      ...next.map((userId) =>
        prisma.ticketAssignee.upsert({
          where: { ticketId_userId: { ticketId: id, userId } },
          update: {},
          create: { ticketId: id, userId },
        })
      ),
    ]);
  }

  if (!statusOnly && body.blockedByIds !== undefined) {
    const next = [...new Set(body.blockedByIds)].filter((bid) => bid !== id);
    const existingTickets = await prisma.ticket.findMany({ where: { id: { in: next } }, select: { id: true } });
    if (existingTickets.length !== next.length) {
      return NextResponse.json({ error: "Któreś ze wskazanych zadań blokujących nie istnieje." }, { status: 422 });
    }
    await prisma.$transaction([
      prisma.ticketDependency.deleteMany({
        where: { blockedTicketId: id, blockingTicketId: { notIn: next.length ? next : ["__none__"] } },
      }),
      ...next.map((blockingTicketId) =>
        prisma.ticketDependency.upsert({
          where: { blockedTicketId_blockingTicketId: { blockedTicketId: id, blockingTicketId } },
          update: {},
          create: { blockedTicketId: id, blockingTicketId },
        })
      ),
    ]);
  }

  return NextResponse.json(updated);
}
