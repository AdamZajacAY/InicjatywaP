import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit, getIp } from "@/server/services/audit";
import { parseBody, isErrorResponse } from "@/server/middleware/withValidation";
import { timeLogCreateSchema } from "@/server/validators/schemas";
import type { SystemRole } from "@/lib/types";

// Roles that are NOT allowed to log time
const TIMELOG_BLOCKED: SystemRole[] = ["BD_LEADER", "QUALITY_CONTROLLER"];

export async function GET(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  const requestedUserId = searchParams.get("userId");
  const role = session.user.systemRole as SystemRole;

  const where: Record<string, unknown> = {};
  if (projectId) where.projectId = projectId;

  // Fix 5: ARCHITECT and PROJECT_COORDINATOR always see only their own logs.
  // Other roles (BOARD_OWNER, COO) may optionally filter by userId via query param.
  if (role === "ARCHITECT" || role === "PROJECT_COORDINATOR") {
    where.userId = session.user.id;
  } else if (requestedUserId) {
    where.userId = requestedUserId;
  }

  const logs = await prisma.timeLog.findMany({
    where,
    include: {
      user: { select: { id: true, fullName: true } },
      project: { select: { id: true, name: true } },
      ticket: { select: { id: true, title: true } },
    },
    orderBy: { dateLogged: "desc" },
    take: 100,
  });

  return NextResponse.json(logs);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Fix 3: Block roles that have no business logging time
  const role = session.user.systemRole as SystemRole;
  if (TIMELOG_BLOCKED.includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = await parseBody(req, timeLogCreateSchema);
  if (isErrorResponse(parsed)) return parsed;
  const { projectId, ticketId, loggedHours, description, dateLogged } = parsed.data;
  const hours = Number(loggedHours);

  const [project, existing] = await Promise.all([
    prisma.project.findUnique({ where: { id: projectId }, select: { id: true, hoursBudgetLimit: true } }),
    prisma.timeLog.aggregate({ where: { projectId }, _sum: { loggedHours: true } }),
  ]);

  if (!project) return NextResponse.json({ error: "Projekt nie istnieje" }, { status: 404 });

  const log = await prisma.timeLog.create({
    data: {
      userId: session.user.id,
      projectId,
      ticketId: ticketId || null,
      loggedHours: hours,
      description,
      dateLogged: dateLogged ? new Date(dateLogged) : new Date(),
    },
    include: {
      user: { select: { id: true, fullName: true } },
      project: { select: { id: true, name: true } },
      ticket: { select: { id: true, title: true } },
    },
  });

  let budgetAlert = null;
  if (project.hoursBudgetLimit) {
    const totalLogged = Number(existing._sum.loggedHours ?? 0) + hours;
    const pct = (totalLogged / project.hoursBudgetLimit) * 100;
    if (pct >= 80) budgetAlert = { projectId: project.id, percent: Math.round(pct) };
  }

  await audit({ actorId: session.user.id, action: "CREATE", entity: "TimeLog", entityId: log.id, after: { projectId, ticketId, loggedHours: hours }, ip: getIp(req) });

  // ── Auto RAG update based on hours burn ──────────────────────────────────────
  if (project.hoursBudgetLimit) {
    const totalLogged = Number(existing._sum.loggedHours ?? 0) + hours;
    const burnPct = (totalLogged / project.hoursBudgetLimit) * 100;

    const projectFull = await prisma.project.findUnique({
      where: { id: projectId },
      select: { ragStatus: true },
    });

    if (projectFull) {
      const currentRag = projectFull.ragStatus;
      let newRag: "GREEN" | "AMBER" | "RED" | null = null;

      if (burnPct >= 90 && currentRag !== "RED") {
        newRag = "RED";
      } else if (burnPct >= 75 && currentRag === "GREEN") {
        newRag = "AMBER";
      }

      if (newRag) {
        await prisma.project.update({ where: { id: projectId }, data: { ragStatus: newRag } });
        await audit({
          actorId: session.user.id, action: "UPDATE", entity: "Project", entityId: projectId,
          before: { ragStatus: currentRag }, after: { ragStatus: newRag },
          ip: getIp(req),
        });
      }
    }
  }

  return NextResponse.json({ log, budgetAlert }, { status: 201 });
}
