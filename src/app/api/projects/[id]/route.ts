import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canViewProject, canEditProject, canDeleteProject } from "@/lib/projectAccess";
import { parseBody, isErrorResponse } from "@/server/middleware/withValidation";
import { projectUpdateSchema } from "@/server/validators/schemas";
import { audit, getIp } from "@/server/services/audit";
import type { SystemRole } from "@/lib/types";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  const { id } = await params;

  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      coordinator: { select: { id: true, fullName: true } },
      leadArchitect: { select: { id: true, fullName: true } },
      company: { select: { id: true, name: true } },
      lead: { select: { id: true, title: true } },
      sprints: { orderBy: { startDate: "asc" }, include: { _count: { select: { tickets: true } } } },
      phaseBudgets: { orderBy: { createdAt: "asc" } },
      tickets: {
        include: {
          assignees: { include: { user: { select: { id: true, fullName: true } } } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isAssignedToTicket = project.tickets.some((t) => t.assignees.some((a) => a.user.id === session.user.id));
  const hasTicketAwaitingReview = project.tickets.some((t) => t.status === "CLIENT_REVIEW");
  if (!canViewProject(role, session.user.id, project, { isAssignedToTicket, hasTicketAwaitingReview })) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ ...project, canEdit: canEditProject(role, session.user.id, project) });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  const { id } = await params;

  const existing = await prisma.project.findUnique({
    where: { id },
    select: { id: true, coordinatorId: true, leadArchitectId: true, name: true, status: true, currentPhase: true },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Edytować może Zarząd/COO, Koordynator tego projektu ORAZ Architekt Prowadzący —
  // wcześniej architekt prowadzący nie miał żadnych praw do własnego projektu.
  if (!canEditProject(role, session.user.id, existing)) {
    return NextResponse.json({
      error: "Brak uprawnień do edycji tego projektu. Edytować może Zarząd, COO, Koordynator Projektu lub Architekt Prowadzący.",
    }, { status: 403 });
  }

  const parsed = await parseBody(req, projectUpdateSchema);
  if (isErrorResponse(parsed)) return parsed;
  const body = parsed.data;

  // Zmiana właścicieli projektu jest zastrzeżona dla Zarządu/COO i Koordynatora —
  // Architekt Prowadzący nie może przepisać projektu na siebie ani na kogoś innego.
  const canReassign = ["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(role);
  if (!canReassign && (body.coordinatorId !== undefined || body.leadArchitectId !== undefined)) {
    return NextResponse.json({
      error: "Zmiana Koordynatora lub Architekta Prowadzącego wymaga uprawnień Koordynatora Projektu.",
    }, { status: 403 });
  }

  if (body.coordinatorId) {
    const coordinator = await prisma.user.findUnique({
      where: { id: body.coordinatorId },
      select: { id: true, systemRole: true, fullName: true },
    });
    if (!coordinator) return NextResponse.json({ error: "Wskazany koordynator nie istnieje." }, { status: 404 });
    if (!["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(coordinator.systemRole)) {
      return NextResponse.json({
        error: `${coordinator.fullName} nie ma roli Koordynatora Projektu. Zmień rolę użytkownika w panelu Administracja.`,
      }, { status: 422 });
    }
  }

  // `undefined` = pole nieprzysłane (bez zmian); `null`/"" = jawne wyczyszczenie.
  const has = (k: keyof typeof body) => body[k] !== undefined;
  const data: Record<string, unknown> = {};
  if (has("name"))             data.name = body.name;
  if (has("status"))           data.status = body.status;
  if (has("ragStatus"))        data.ragStatus = body.ragStatus;
  if (has("currentPhase"))     data.currentPhase = body.currentPhase || null;
  if (has("coordinatorId"))    data.coordinatorId = body.coordinatorId;
  if (has("leadArchitectId"))  data.leadArchitectId = body.leadArchitectId || null;
  if (has("companyId"))        data.companyId = body.companyId || null;
  if (has("progressPct"))      data.progressPct = body.progressPct;
  if (has("contractValuePln")) data.contractValuePln = body.contractValuePln ?? null;
  if (has("costBudgetPln"))    data.costBudgetPln = body.costBudgetPln ?? null;
  if (has("targetMarginPct"))  data.targetMarginPct = body.targetMarginPct ?? null;
  if (has("hoursBudgetLimit")) data.hoursBudgetLimit = body.hoursBudgetLimit ?? null;
  if (has("startDate"))        data.startDate = body.startDate ? new Date(body.startDate) : null;
  if (has("deadline"))         data.deadline = body.deadline ? new Date(body.deadline) : null;
  if (has("cloudDriveLink"))   data.cloudDriveLink = body.cloudDriveLink || null;
  if (has("onHoldReason"))     data.onHoldReason = body.onHoldReason || null;
  if (has("onHoldResumeDate")) data.onHoldResumeDate = body.onHoldResumeDate ? new Date(body.onHoldResumeDate) : null;

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Brak pól do aktualizacji." }, { status: 422 });
  }

  // Ustawienie wiodącej fazy dopisuje ją też do listy faz projektu, żeby karta
  // projektu i budżet fazowy nie rozjeżdżały się z polem `currentPhase`.
  if (data.currentPhase) {
    await prisma.projectPhaseBudget.upsert({
      where: { projectId_phase: { projectId: id, phase: data.currentPhase as never } },
      update: {},
      create: { projectId: id, phase: data.currentPhase as never, hoursPlanned: 0 },
    });
  }

  const project = await prisma.project.update({ where: { id }, data });

  await audit({
    actorId: session.user.id, action: "UPDATE", entity: "Project", entityId: id,
    before: { name: existing.name, status: existing.status, currentPhase: existing.currentPhase },
    after: data, ip: getIp(req),
  });

  return NextResponse.json(project);
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (!canDeleteProject(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const existing = await prisma.project.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Ticket, TimeLog, Note i TicketDependency nie kaskadują z Project — bez ręcznego
  // sprzątania usunięcie projektu z jakimkolwiek zadaniem kończyło się błędem
  // klucza obcego (P2003) i nieobsłużonym 500.
  try {
    await prisma.$transaction([
      prisma.timeLog.deleteMany({ where: { OR: [{ projectId: id }, { ticket: { projectId: id } }] } }),
      prisma.note.deleteMany({ where: { OR: [{ relatedProjectId: id }, { relatedTicket: { projectId: id } }] } }),
      prisma.ticketDependency.deleteMany({
        where: { OR: [{ blockedTicket: { projectId: id } }, { blockingTicket: { projectId: id } }] },
      }),
      prisma.ticket.deleteMany({ where: { projectId: id } }),
      prisma.project.delete({ where: { id } }),
    ]);
  } catch (e) {
    console.error("[DELETE /api/projects/%s]", id, e);
    return NextResponse.json({
      error: "Nie udało się usunąć projektu — pozostały powiązane rekordy (faktury, decyzje administracyjne). Usuń je najpierw.",
    }, { status: 409 });
  }

  await audit({ actorId: session.user.id, action: "DELETE", entity: "Project", entityId: id, before: existing, ip: getIp(req) });

  return NextResponse.json({ success: true });
}
