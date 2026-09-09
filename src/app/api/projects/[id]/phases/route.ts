import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canViewProject, canEditProject } from "@/lib/projectAccess";
import { parseBody, isErrorResponse } from "@/server/middleware/withValidation";
import { projectPhaseCreateSchema } from "@/server/validators/schemas";
import { audit, getIp } from "@/server/services/audit";
import type { SystemRole } from "@/lib/types";

/** Wspólny lookup projektu + kontrola dostępu. */
async function loadProject(id: string, userId: string, role: SystemRole) {
  const project = await prisma.project.findUnique({
    where: { id },
    select: { id: true, coordinatorId: true, leadArchitectId: true, currentPhase: true },
  });
  if (!project) return { error: NextResponse.json({ error: "Projekt nie istnieje" }, { status: 404 }) };

  const [assignedCount, reviewCount] = await Promise.all([
    prisma.ticket.count({ where: { projectId: id, assignees: { some: { userId } } } }),
    prisma.ticket.count({ where: { projectId: id, status: "CLIENT_REVIEW" } }),
  ]);

  const ctx = { isAssignedToTicket: assignedCount > 0, hasTicketAwaitingReview: reviewCount > 0 };
  if (!canViewProject(role, userId, project, ctx)) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { project, canEdit: canEditProject(role, userId, project) };
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const ctx = await loadProject(id, session.user.id, session.user.systemRole as SystemRole);
  if (ctx.error) return ctx.error;

  const phases = await prisma.projectPhaseBudget.findMany({
    where: { projectId: id },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({
    data: phases.map((p) => ({ ...p, costBudgetPln: p.costBudgetPln ? Number(p.costBudgetPln) : null })),
    currentPhase: ctx.project!.currentPhase,
    canEdit: ctx.canEdit,
  });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const ctx = await loadProject(id, session.user.id, session.user.systemRole as SystemRole);
  if (ctx.error) return ctx.error;
  if (!ctx.canEdit) {
    return NextResponse.json({ error: "Brak uprawnień do edycji faz tego projektu." }, { status: 403 });
  }

  const parsed = await parseBody(req, projectPhaseCreateSchema);
  if (isErrorResponse(parsed)) return parsed;
  const { phase, hoursPlanned, costBudgetPln, setAsCurrent } = parsed.data;

  const duplicate = await prisma.projectPhaseBudget.findUnique({
    where: { projectId_phase: { projectId: id, phase } },
    select: { id: true },
  });
  if (duplicate) {
    return NextResponse.json({ error: "Ta faza jest już przypisana do projektu." }, { status: 409 });
  }

  const created = await prisma.projectPhaseBudget.create({
    data: { projectId: id, phase, hoursPlanned, costBudgetPln: costBudgetPln ?? null },
  });

  // Pierwsza faza projektu automatycznie staje się wiodąca.
  const isFirst = (await prisma.projectPhaseBudget.count({ where: { projectId: id } })) === 1;
  if (setAsCurrent || isFirst) {
    await prisma.project.update({ where: { id }, data: { currentPhase: phase } });
  }

  await audit({ actorId: session.user.id, action: "UPDATE", entity: "Project", entityId: id, after: { addedPhase: phase }, ip: getIp(req) });

  return NextResponse.json(
    { ...created, costBudgetPln: created.costBudgetPln ? Number(created.costBudgetPln) : null },
    { status: 201 },
  );
}
