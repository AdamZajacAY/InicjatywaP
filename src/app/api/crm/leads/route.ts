import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/rbac";
import { nextId } from "@/server/services/counter";
import { audit, getIp } from "@/server/services/audit";
import { parseBody, isErrorResponse } from "@/server/middleware/withValidation";
import { leadCreateSchema } from "@/server/validators/schemas";
import type { SystemRole } from "@/lib/types";

export async function GET(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccess(session.user.systemRole as SystemRole, "crm")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const take = 100;
  const skip = (page - 1) * take;

  const [leads, total] = await Promise.all([
    prisma.lead.findMany({
      include: {
        company: { select: { id: true, name: true, companyType: true } },
        mainContact: { select: { id: true, fullName: true, position: true } },
      },
      orderBy: { updatedAt: "desc" },
      take,
      skip,
    }),
    prisma.lead.count(),
  ]);

  return NextResponse.json({ data: leads, total, page, pages: Math.ceil(total / take) });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccess(session.user.systemRole as SystemRole, "crm")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = await parseBody(req, leadCreateSchema);
  if (isErrorResponse(parsed)) return parsed;
  const { title, companyId, mainContactId, estimatedValuePln, estimatedHoursBudget, winProbabilityPercent, expectedDecisionDate } = parsed.data;

  const year = new Date().getFullYear();
  const id = await nextId("lead", year, "LD");

  const lead = await prisma.lead.create({
    data: {
      id,
      title,
      companyId,
      mainContactId: mainContactId || null,
      estimatedValuePln: estimatedValuePln ?? null,
      estimatedHoursBudget: estimatedHoursBudget ?? null,
      winProbabilityPercent: winProbabilityPercent ?? null,
      expectedDecisionDate: expectedDecisionDate ? new Date(expectedDecisionDate) : null,
    },
    include: {
      company: { select: { id: true, name: true } },
      mainContact: { select: { id: true, fullName: true } },
    },
  });

  await audit({ actorId: session.user.id, action: "CREATE", entity: "Lead", entityId: lead.id, after: { id: lead.id, title, companyId }, ip: getIp(req) });

  return NextResponse.json(lead, { status: 201 });
}
