import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { projectScopeWhere } from "@/lib/projectAccess";
import { nextId } from "@/server/services/counter";
import { audit, getIp } from "@/server/services/audit";
import { parseBody, isErrorResponse } from "@/server/middleware/withValidation";
import { projectCreateSchema } from "@/server/validators/schemas";
import type { SystemRole } from "@/lib/types";

export async function GET(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;

  const VALID_STATUSES = new Set([
    "INQUIRY","PRICING","NEGOTIATION","CONTRACTED","CONCEPT",
    "BUILDING_PERMIT","AWAITING_PERMIT","EXECUTIVE_DESIGN","TENDER",
    "CONSTRUCTION","ON_HOLD","CLOSED_COMPLETED","CLOSED_RESIGNED",
  ]);

  const { searchParams } = new URL(req.url);
  const page      = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const rawStatus = searchParams.get("status");
  const status    = rawStatus && VALID_STATUSES.has(rawStatus) ? rawStatus : undefined;
  const take      = 200;
  const skip      = (page - 1) * take;

  // Zakres widoczności (Architekt Prowadzący widzi swoje projekty, BD_LEADER żadnych)
  const where = {
    ...projectScopeWhere(role, session.user.id),
    ...(status ? { status: status as never } : {}),
  };

  const [projects, total] = await Promise.all([
    prisma.project.findMany({
      where,
      include: {
        coordinator: { select: { id: true, fullName: true } },
        leadArchitect: { select: { id: true, fullName: true } },
        company: { select: { id: true, name: true } },
        phaseBudgets: { select: { phase: true } },
        _count: { select: { tickets: true, sprints: true } },
      },
      orderBy: { createdAt: "desc" },
      take,
      skip,
    }),
    prisma.project.count({ where }),
  ]);

  return NextResponse.json({ data: projects, total, page, pages: Math.ceil(total / take) });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (!["BOARD_OWNER", "COO"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = await parseBody(req, projectCreateSchema);
  if (isErrorResponse(parsed)) return parsed;
  const { name, coordinatorId, leadArchitectId, companyId, leadId, currentPhase, contractValuePln, hoursBudgetLimit, startDate, deadline, cloudDriveLink } = parsed.data;

  // Reguła C: coordinatorId musi wskazywać na użytkownika z rolą PROJECT_COORDINATOR lub wyższą
  const coordinator = await prisma.user.findUnique({ where: { id: coordinatorId }, select: { id: true, systemRole: true, fullName: true } });
  if (!coordinator) {
    return NextResponse.json({ error: "Wskazany koordynator nie istnieje." }, { status: 404 });
  }
  if (!["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(coordinator.systemRole)) {
    return NextResponse.json({
      error: `${coordinator.fullName} nie ma roli Koordynatora Projektu. Zmień rolę użytkownika w panelu Administracja przed przypisaniem do projektu.`,
    }, { status: 422 });
  }

  if (leadArchitectId) {
    const leadArchitect = await prisma.user.findUnique({ where: { id: leadArchitectId }, select: { id: true } });
    if (!leadArchitect) {
      return NextResponse.json({ error: "Wskazany architekt prowadzący nie istnieje." }, { status: 404 });
    }
  }

  const year = new Date().getFullYear();
  const id = await nextId("project", year, "IP"); // atomiczny Counter — brak race condition

  const project = await prisma.project.create({
    data: {
      id,
      name,
      coordinatorId,
      leadArchitectId: leadArchitectId || null,
      companyId: companyId || null,
      leadId: leadId || null,
      // Fix: currentPhase był walidowany, ale nigdy nie zapisywany — faza wybrana
      // przy zakładaniu projektu przepadała.
      currentPhase: currentPhase || null,
      contractValuePln: contractValuePln ?? null,
      hoursBudgetLimit: hoursBudgetLimit ?? null,
      startDate: startDate ? new Date(startDate) : null,
      deadline: deadline ? new Date(deadline) : null,
      cloudDriveLink: cloudDriveLink || null,
    },
    include: {
      coordinator: { select: { id: true, fullName: true } },
      leadArchitect: { select: { id: true, fullName: true } },
      company: { select: { id: true, name: true } },
    },
  });

  // Faza wybrana przy zakładaniu projektu staje się od razu pierwszą pozycją na
  // liście faz — dzięki temu projekt wielofazowy da się rozbudować bez duplikowania.
  if (currentPhase) {
    await prisma.projectPhaseBudget.create({
      data: { projectId: project.id, phase: currentPhase, hoursPlanned: hoursBudgetLimit ?? 0 },
    });
  }

  await audit({ actorId: session.user.id, action: "CREATE", entity: "Project", entityId: project.id, after: { id: project.id, name, coordinatorId, leadArchitectId: leadArchitectId ?? null, currentPhase: currentPhase ?? null }, ip: getIp(req) });

  return NextResponse.json(project, { status: 201 });
}
