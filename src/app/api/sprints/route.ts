import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditProject } from "@/lib/projectAccess";
import { parseBody, isErrorResponse } from "@/server/middleware/withValidation";
import { sprintCreateSchema } from "@/server/validators/schemas";
import { audit, getIp } from "@/server/services/audit";
import type { SystemRole } from "@/lib/types";

/** Numer tygodnia ISO-8601 — używany gdy etap nie dostał go jawnie. */
function isoWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}

export async function GET(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const year = parseInt(searchParams.get("year") ?? "2026");
  const projectId = searchParams.get("projectId"); // optional — filter by project

  const sprints = await prisma.sprint.findMany({
    where: {
      year,
      ...(projectId ? { OR: [{ projectId }, { projectId: null }] } : { projectId: null }),
    },
    orderBy: [{ year: "asc" }, { weekNumber: "asc" }],
    select: {
      id: true,
      name: true,
      weekNumber: true,
      year: true,
      startDate: true,
      endDate: true,
      status: true,
      projectId: true,
      _count: { select: { tickets: true } },
    },
  });

  return NextResponse.json(sprints.map((s) => ({
    ...s,
    startDate: s.startDate.toISOString(),
    endDate: s.endDate.toISOString(),
  })));
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;

  const parsed = await parseBody(req, sprintCreateSchema);
  if (isErrorResponse(parsed)) return parsed;
  const { name, projectId, startDate, endDate, weekNumber, year, status } = parsed.data;

  // Cykl firmowy (bez projektu) — te same role, które zarządzają nim w PATCH.
  if (!projectId) {
    if (!["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(role)) {
      return NextResponse.json({ error: "Globalny cykl może utworzyć Zarząd, COO lub Koordynator Projektu." }, { status: 403 });
    }
  } else {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, coordinatorId: true, leadArchitectId: true },
    });
    if (!project) return NextResponse.json({ error: "Projekt nie istnieje" }, { status: 404 });
    if (!canEditProject(role, session.user.id, project)) {
      return NextResponse.json({
        error: "Brak uprawnień do dodawania etapów w tym projekcie. Etapy dodaje Zarząd, COO, Koordynator Projektu lub Architekt Prowadzący.",
      }, { status: 403 });
    }
  }

  const start = new Date(startDate);
  const end = new Date(endDate);

  const sprint = await prisma.sprint.create({
    data: {
      name,
      projectId: projectId || null,
      startDate: start,
      endDate: end,
      year: year ?? start.getFullYear(),
      weekNumber: weekNumber ?? isoWeek(start),
      ...(status ? { status } : {}),
    },
    include: { _count: { select: { tickets: true } } },
  });

  await audit({ actorId: session.user.id, action: "CREATE", entity: "Sprint", entityId: sprint.id, after: { name, projectId: projectId ?? null }, ip: getIp(req) });

  return NextResponse.json({
    ...sprint,
    startDate: sprint.startDate.toISOString(),
    endDate: sprint.endDate.toISOString(),
  }, { status: 201 });
}
