import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditProject } from "@/lib/projectAccess";
import { parseBody, isErrorResponse } from "@/server/middleware/withValidation";
import { projectPhaseUpdateSchema } from "@/server/validators/schemas";
import { audit, getIp } from "@/server/services/audit";
import { ProjectPhaseType } from "@/lib/types";
import type { SystemRole } from "@/lib/types";

const VALID_PHASES = Object.values(ProjectPhaseType) as string[];

type Params = { params: Promise<{ id: string; phase: string }> };

async function guard(id: string, phase: string, userId: string, role: SystemRole) {
  if (!VALID_PHASES.includes(phase)) {
    return { error: NextResponse.json({ error: "Nieprawidłowa faza projektu." }, { status: 422 }) };
  }
  const project = await prisma.project.findUnique({
    where: { id },
    select: { id: true, coordinatorId: true, leadArchitectId: true, currentPhase: true },
  });
  if (!project) return { error: NextResponse.json({ error: "Projekt nie istnieje" }, { status: 404 }) };
  if (!canEditProject(role, userId, project)) {
    return { error: NextResponse.json({ error: "Brak uprawnień do edycji faz tego projektu." }, { status: 403 }) };
  }
  return { project };
}

export async function PATCH(req: Request, { params }: Params) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, phase } = await params;
  const ctx = await guard(id, phase, session.user.id, session.user.systemRole as SystemRole);
  if (ctx.error) return ctx.error;

  const parsed = await parseBody(req, projectPhaseUpdateSchema);
  if (isErrorResponse(parsed)) return parsed;
  const { hoursPlanned, costBudgetPln, setAsCurrent } = parsed.data;

  const existing = await prisma.projectPhaseBudget.findUnique({
    where: { projectId_phase: { projectId: id, phase: phase as never } },
  });
  if (!existing) return NextResponse.json({ error: "Faza nie jest przypisana do tego projektu." }, { status: 404 });

  const data: Record<string, unknown> = {};
  if (hoursPlanned !== undefined) data.hoursPlanned = hoursPlanned;
  if (costBudgetPln !== undefined) data.costBudgetPln = costBudgetPln ?? null;

  const updated = Object.keys(data).length
    ? await prisma.projectPhaseBudget.update({ where: { id: existing.id }, data })
    : existing;

  if (setAsCurrent) {
    await prisma.project.update({ where: { id }, data: { currentPhase: phase as never } });
  }

  return NextResponse.json({ ...updated, costBudgetPln: updated.costBudgetPln ? Number(updated.costBudgetPln) : null });
}

export async function DELETE(req: Request, { params }: Params) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, phase } = await params;
  const ctx = await guard(id, phase, session.user.id, session.user.systemRole as SystemRole);
  if (ctx.error) return ctx.error;

  const existing = await prisma.projectPhaseBudget.findUnique({
    where: { projectId_phase: { projectId: id, phase: phase as never } },
    select: { id: true },
  });
  if (!existing) return NextResponse.json({ error: "Faza nie jest przypisana do tego projektu." }, { status: 404 });

  await prisma.projectPhaseBudget.delete({ where: { id: existing.id } });

  // Usunięcie fazy wiodącej — przełącz wskaźnik na pierwszą z pozostałych.
  if (ctx.project!.currentPhase === phase) {
    const next = await prisma.projectPhaseBudget.findFirst({
      where: { projectId: id },
      orderBy: { createdAt: "asc" },
      select: { phase: true },
    });
    await prisma.project.update({ where: { id }, data: { currentPhase: next?.phase ?? null } });
  }

  await audit({ actorId: session.user.id, action: "UPDATE", entity: "Project", entityId: id, before: { removedPhase: phase }, ip: getIp(req) });

  return NextResponse.json({ success: true });
}
