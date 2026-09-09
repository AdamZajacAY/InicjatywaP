import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { canViewProject, canEditProject } from "@/lib/projectAccess";
import type { SystemRole } from "@/lib/types";
import ProjectDetailClient from "@/components/ProjectDetailClient";

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const role = session!.user.systemRole as SystemRole;

  const [project, users, totalLogged, timeLogsByUser, globalSprints] = await Promise.all([
    prisma.project.findUnique({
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
            // potrzebne, by panel boczny pokazał istniejące zależności zamiast pustej listy
            blockedBy: { select: { blockingTicketId: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        notes: {
          include: { author: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, fullName: true, systemRole: true, hourlyCostRatePln: true },
      orderBy: { fullName: "asc" },
    }),
    prisma.timeLog.aggregate({
      where: { projectId: id },
      _sum: { loggedHours: true },
    }),
    // For profit margin: hours per user × hourly rate (only if user has financial access)
    prisma.timeLog.groupBy({
      by: ["userId"],
      where: { projectId: id },
      _sum: { loggedHours: true },
    }),
    // Global sprints 2026 for ticket assignment
    prisma.sprint.findMany({
      where: { year: 2026, projectId: null },
      orderBy: { weekNumber: "asc" },
      select: { id: true, name: true, weekNumber: true, status: true, startDate: true, endDate: true },
    }),
  ]);

  if (!project) notFound();

  // Dostęp do karty projektu: Zarząd/COO i KJ — wszystkie; Koordynator i Architekt
  // Prowadzący — swoje; pozostali architekci — te, w których mają zadanie.
  const isAssignedToTicket = project.tickets.some((t) => t.assignees.some((a) => a.user.id === session!.user.id));
  const hasTicketAwaitingReview = project.tickets.some((t) => t.status === "CLIENT_REVIEW");
  if (!canViewProject(role, session!.user.id, project, { isAssignedToTicket, hasTicketAwaitingReview })) {
    redirect("/dashboard");
  }

  const loggedHours = Number(totalLogged._sum.loggedHours ?? 0);
  const isFinance = ["BOARD_OWNER", "COO"].includes(role);

  // KPI calculations
  // Fix 7: removed `loggedHours > 0` — fresh projects (0h) should show 0% not null
  const timeVariancePct = project.hoursBudgetLimit && project.hoursBudgetLimit > 0
    ? (loggedHours / project.hoursBudgetLimit) * 100
    : null;

  const today = new Date();
  const deadlineDelta = project.deadline
    ? Math.round((today.getTime() - new Date(project.deadline).getTime()) / (1000 * 60 * 60 * 24))
    : null; // negative = ahead, positive = delayed

  // Profit margin (only for finance roles — uses hourlyCostRatePln)
  let realLaborCost: number | null = null;
  let marginPct: number | null = null;
  if (isFinance && project.contractValuePln) {
    const rateMap = Object.fromEntries(
      users.filter((u) => u.hourlyCostRatePln).map((u) => [u.id, Number(u.hourlyCostRatePln)])
    );
    realLaborCost = timeLogsByUser.reduce((sum, row) => {
      const rate = rateMap[row.userId] ?? 0;
      return sum + Number(row._sum.loggedHours ?? 0) * rate;
    }, 0);
    const budget = Number(project.contractValuePln);
    marginPct = budget > 0 ? ((budget - realLaborCost) / budget) * 100 : null;
  }

  const kpi = { timeVariancePct, deadlineDelta, realLaborCost, marginPct, loggedHours };
  // Edycja zależy od WŁASNOŚCI projektu, nie od samej roli — dotąd każdy koordynator
  // widział pełny interfejs edycji na cudzym projekcie i dostawał ciche 403.
  const canEdit = canEditProject(role, session!.user.id, project);

  const serialized = {
    ...project,
    contractValuePln: project.contractValuePln ? Number(project.contractValuePln) : null,
    tickets: project.tickets.map((t) => ({
      ...t,
      estimatedHours: t.estimatedHours ?? null,
      deadline: t.deadline ? t.deadline.toISOString() : null,
    })),
    phaseBudgets: project.phaseBudgets.map((pb) => ({
      ...pb,
      costBudgetPln: pb.costBudgetPln ? Number(pb.costBudgetPln) : null,
      createdAt: pb.createdAt.toISOString(),
      updatedAt: pb.updatedAt.toISOString(),
    })),
    // Etapy własne projektu — osobno od globalnych cykli, bo tylko te da się
    // dodawać/usuwać z karty projektu.
    projectSprints: project.sprints.map((s) => ({
      id: s.id, name: s.name, status: s.status,
      startDate: s.startDate.toISOString(), endDate: s.endDate.toISOString(),
      ticketCount: s._count.tickets,
    })),
    // Merge project-specific sprints + global 2026 sprints (deduplicated)
    sprints: [
      ...project.sprints.map((s) => ({ ...s, startDate: s.startDate.toISOString(), endDate: s.endDate.toISOString() })),
      ...globalSprints
        .filter((g) => !project.sprints.some((ps) => ps.id === g.id))
        .map((s) => ({ ...s, startDate: s.startDate.toISOString(), endDate: s.endDate.toISOString(), isActive: s.status === "ACTIVE", projectId: null })),
    ],
    notes: project.notes.map((n) => ({
      ...n,
      createdAt: n.createdAt.toISOString(),
    })),
    startDate: project.startDate ? project.startDate.toISOString() : null,
    deadline: project.deadline ? project.deadline.toISOString() : null,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };

  return (
    <ProjectDetailClient
      project={serialized}
      users={users.map((u) => ({ ...u, hourlyCostRatePln: undefined }))} // strip financial data from client
      loggedHours={loggedHours}
      canEdit={canEdit}
      canReassign={canEdit && ["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(role)}
      currentUserId={session!.user.id}
      kpi={kpi}
      isFinance={isFinance}
    />
  );
}
