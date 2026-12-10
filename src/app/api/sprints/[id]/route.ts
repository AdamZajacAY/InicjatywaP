import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditProject } from "@/lib/projectAccess";
import { parseBody, isErrorResponse } from "@/server/middleware/withValidation";
import { sprintUpdateSchema } from "@/server/validators/schemas";
import { audit, getIp } from "@/server/services/audit";
import { SprintStatus } from "@/lib/types";
import type { SystemRole } from "@/lib/types";
import { isoWeek } from "@/lib/isoWeek";

/**
 * Dozwolone przejścia dla pełnego, 8-statusowego cyklu etapu.
 * Wcześniej mapa obejmowała tylko PLANNED/ACTIVE/CLOSED, więc etap, który trafił
 * do INTERNAL_REVIEW, APPROVED itd. był zamrożony na zawsze (ALLOWED[status] ===
 * undefined ⇒ każdy PATCH kończył się 422).
 */
const ALLOWED_SPRINT_TRANSITIONS: Record<string, string[]> = {
  PLANNED:         ["ACTIVE", "SUSPENDED", "CLOSED"],
  ACTIVE:          ["INTERNAL_REVIEW", "SUSPENDED", "CLOSED"],
  INTERNAL_REVIEW: ["CLIENT_REVIEW", "REVISIONS", "ACTIVE", "SUSPENDED"],
  CLIENT_REVIEW:   ["APPROVED", "REVISIONS", "SUSPENDED"],
  REVISIONS:       ["INTERNAL_REVIEW", "CLIENT_REVIEW", "ACTIVE", "SUSPENDED"],
  APPROVED:        ["CLOSED", "REVISIONS"],
  SUSPENDED:       ["PLANNED", "ACTIVE", "CLOSED"],
  CLOSED:          [],
};

/** Kto zarządza cyklami firmowymi (bez projektu) — jak dotychczas. */
const GLOBAL_SPRINT_MANAGERS = ["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"];

/**
 * Etap przypisany do projektu prowadzi ten, kto może edytować ten projekt —
 * dzięki temu Architekt Prowadzący zarządza etapami swojego projektu.
 * Cykl firmowy pozostaje w rękach Zarządu / COO / Koordynatorów.
 */
async function canManageSprint(sprintId: string, userId: string, role: SystemRole) {
  const sprint = await prisma.sprint.findUnique({
    where: { id: sprintId },
    select: {
      id: true, name: true, status: true, startDate: true, endDate: true, projectId: true,
      project: { select: { id: true, coordinatorId: true, leadArchitectId: true } },
    },
  });
  if (!sprint) return { sprint: null, allowed: false };
  if (!sprint.project) return { sprint, allowed: GLOBAL_SPRINT_MANAGERS.includes(role) };
  return { sprint, allowed: canEditProject(role, userId, sprint.project) };
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const sprint = await prisma.sprint.findUnique({
    where: { id },
    include: {
      teamCapacities: {
        include: {
          team: {
            include: {
              members: { include: { user: { select: { id: true, fullName: true } } } },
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
  });

  if (!sprint) return NextResponse.json({ error: "Sprint nie istnieje" }, { status: 404 });

  // Compute usedCapacityHours per team dynamically
  const teamUsedMap = new Map<string, number>();
  for (const ticket of sprint.tickets) {
    if (ticket.sprintTeamId && ticket.estimatedHours) {
      teamUsedMap.set(
        ticket.sprintTeamId,
        (teamUsedMap.get(ticket.sprintTeamId) ?? 0) + ticket.estimatedHours
      );
    }
  }

  const teamCapacities = sprint.teamCapacities.map((tc) => ({
    ...tc,
    usedCapacityHours: teamUsedMap.get(tc.teamId) ?? 0,
    pct: tc.totalCapacityHours > 0 ? ((teamUsedMap.get(tc.teamId) ?? 0) / tc.totalCapacityHours) * 100 : 0,
  }));

  return NextResponse.json({
    ...sprint,
    startDate: sprint.startDate.toISOString(),
    endDate: sprint.endDate.toISOString(),
    teamCapacities,
    tickets: sprint.tickets.map((t) => ({
      ...t,
      deadline: t.deadline?.toISOString() ?? null,
      loggedHours: t.timeLogs.reduce((s, l) => s + l.loggedHours, 0),
    })),
  });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  const { id } = await params;

  const { sprint: current, allowed } = await canManageSprint(id, session.user.id, role);
  if (!current) return NextResponse.json({ error: "Sprint nie istnieje" }, { status: 404 });
  if (!allowed) {
    return NextResponse.json({
      error: "Brak uprawnień do edycji tego etapu. Etap prowadzi Koordynator Projektu lub Architekt Prowadzący.",
    }, { status: 403 });
  }

  const parsed = await parseBody(req, sprintUpdateSchema);
  if (isErrorResponse(parsed)) return parsed;
  const { status, name, startDate, endDate } = parsed.data;

  // Walidacja przejścia — tylko gdy status faktycznie się zmienia.
  if (status && status !== current.status) {
    if (!ALLOWED_SPRINT_TRANSITIONS[current.status]?.includes(status)) {
      return NextResponse.json({
        error: `Niedozwolona zmiana statusu etapu: ${current.status} → ${status}.`,
      }, { status: 422 });
    }
  }

  // Schemat sprawdza kolejność dat tylko, gdy przyszły obie — tu porównujemy
  // z zapisaną datą, żeby zmiana jednej nie dała końca przed początkiem.
  const nextStart = startDate !== undefined ? new Date(startDate) : current.startDate;
  const nextEnd = endDate !== undefined ? new Date(endDate) : current.endDate;
  if (nextEnd < nextStart) {
    return NextResponse.json({
      error: "Data zakończenia nie może być wcześniejsza niż data rozpoczęcia.",
    }, { status: 422 });
  }

  const data: Record<string, unknown> = {};
  if (status && status !== current.status) data.status = status as SprintStatus;
  if (name !== undefined) data.name = name.trim();
  if (startDate !== undefined) {
    data.startDate = nextStart;
    // Etap projektu ma rok i tydzień wyliczone z daty startu (patrz POST) —
    // po przesunięciu startu muszą pójść za nim, bo po nich sortujemy i filtrujemy.
    // Cykl firmowy ma tydzień nadany jawnie, więc go nie ruszamy.
    if (current.projectId) {
      data.year = nextStart.getFullYear();
      data.weekNumber = isoWeek(nextStart);
    }
  }
  if (endDate !== undefined) data.endDate = nextEnd;

  if (Object.keys(data).length === 0) {
    const unchanged = await prisma.sprint.findUnique({ where: { id } });
    return NextResponse.json(unchanged);
  }

  const sprint = await prisma.sprint.update({ where: { id }, data });

  await audit({
    actorId: session.user.id, action: "UPDATE", entity: "Sprint", entityId: id,
    before: { status: current.status, name: current.name, startDate: current.startDate, endDate: current.endDate },
    after: data, ip: getIp(req),
  });

  return NextResponse.json(sprint);
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  const { id } = await params;

  const { sprint, allowed } = await canManageSprint(id, session.user.id, role);
  if (!sprint) return NextResponse.json({ error: "Sprint nie istnieje" }, { status: 404 });
  if (!allowed) {
    return NextResponse.json({ error: "Brak uprawnień do usunięcia tego etapu." }, { status: 403 });
  }

  // Etap firmowy usuwa wyłącznie Zarząd/COO — dotyczy wielu projektów naraz.
  if (!sprint.projectId && !["BOARD_OWNER", "COO"].includes(role)) {
    return NextResponse.json({ error: "Globalny cykl może usunąć wyłącznie Zarząd lub COO." }, { status: 403 });
  }

  // ?withTickets=1 — usuń etap razem z jego zadaniami. Domyślnie zadania nie
  // giną, tylko wracają do puli nieprzypisanych.
  const withTickets = new URL(req.url).searchParams.get("withTickets") === "1";

  // Cykl firmowy zbiera zadania wielu projektów — nie kasujemy ich hurtem.
  if (withTickets && !sprint.projectId) {
    return NextResponse.json({
      error: "Zadania można usunąć razem z etapem tylko w etapie projektu, nie w cyklu firmowym.",
    }, { status: 422 });
  }

  const { deletedTickets, detachedTickets } = await prisma.$transaction(async (tx) => {
    let deleted = 0;
    if (withTickets && sprint.projectId) {
      // Tylko zadania tego projektu; ewentualne zadania z innych projektów
      // podpięte do etapu wracają niżej do puli.
      const ids = (await tx.ticket.findMany({
        where: { sprintId: id, projectId: sprint.projectId },
        select: { id: true },
      })).map((t) => t.id);

      if (ids.length > 0) {
        await tx.ticketDependency.deleteMany({
          where: { OR: [{ blockedTicketId: { in: ids } }, { blockingTicketId: { in: ids } }] },
        });
        // Zalogowane godziny zostają w projekcie (budżet, KPI) — tracą tylko
        // powiązanie z usuwanym zadaniem.
        await tx.timeLog.updateMany({ where: { ticketId: { in: ids } }, data: { ticketId: null } });
        // Komentarze do zadania nie mają sensu bez zadania.
        await tx.note.deleteMany({ where: { relatedTicketId: { in: ids } } });
        await tx.ticketAssignee.deleteMany({ where: { ticketId: { in: ids } } });
        ({ count: deleted } = await tx.ticket.deleteMany({ where: { id: { in: ids } } }));
      }
    }

    const { count: detached } = await tx.ticket.updateMany({ where: { sprintId: id }, data: { sprintId: null } });
    await tx.paymentMilestone.updateMany({ where: { sprintId: id }, data: { sprintId: null } });
    await tx.teamSprintCapacity.deleteMany({ where: { sprintId: id } });
    await tx.sprint.delete({ where: { id } });

    return { deletedTickets: deleted, detachedTickets: detached };
  });

  await audit({
    actorId: session.user.id, action: "DELETE", entity: "Sprint", entityId: id,
    before: { projectId: sprint.projectId, name: sprint.name },
    after: { deletedTickets, detachedTickets },
    ip: getIp(req),
  });

  return NextResponse.json({ success: true, deletedTickets, detachedTickets });
}
