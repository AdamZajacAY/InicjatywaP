import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/rbac";
import { nextId } from "@/server/services/counter";
import type { SystemRole, LeadStatus } from "@/lib/types";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccess(session.user.systemRole as SystemRole, "crm")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();
  const newStatus = body.status as LeadStatus | undefined;
  const isClosing = newStatus === "LOST";
  const isSigned = newStatus === "WON";

  // Fix 2: Validate mainContactId belongs to the lead's company before update
  if (body.mainContactId !== undefined && body.mainContactId !== null) {
    const existingLead = await prisma.lead.findUnique({ where: { id }, select: { companyId: true } });
    if (existingLead) {
      const contact = await prisma.contact.findUnique({ where: { id: body.mainContactId }, select: { companyId: true } });
      if (!contact || contact.companyId !== existingLead.companyId) {
        return NextResponse.json({ error: "Kontakt musi należeć do firmy powiązanej z tym leadem." }, { status: 422 });
      }
    }
  }

  const lead = await prisma.lead.update({
    where: { id },
    data: {
      ...(newStatus && { status: newStatus }),
      ...(body.title && { title: body.title }),
      ...(body.estimatedValuePln !== undefined && { estimatedValuePln: body.estimatedValuePln }),
      ...(body.estimatedHoursBudget !== undefined && { estimatedHoursBudget: body.estimatedHoursBudget }),
      ...(body.winProbabilityPercent !== undefined && { winProbabilityPercent: body.winProbabilityPercent }),
      ...(body.mainContactId !== undefined && { mainContactId: body.mainContactId }),
      ...((isClosing || isSigned) && { expectedDecisionDate: new Date() }),
    },
    include: {
      company: { select: { id: true, name: true } },
      mainContact: { select: { id: true, fullName: true } },
      project: { select: { id: true } },
    },
  });

  // ── Automation: CONTRACT_SIGNED ─────────────────────────────────────────────
  let createdProject = null;
  if (isSigned) {
    // 1. Upgrade company status: PROSPECT → ACTIVE
    await prisma.company.update({
      where: { id: lead.companyId },
      data: { status: "ACTIVE" },
    });

    // 2. Create project if one doesn't exist yet for this lead
    if (!lead.project) {
      const year = new Date().getFullYear();
      const projectId = await nextId("project", year, "IP"); // atomiczny Counter
      createdProject = await prisma.project.create({
        data: {
          id: projectId,
          name: lead.title,
          coordinatorId: session.user.id,
          companyId: lead.companyId,
          leadId: lead.id,
          contractValuePln: lead.estimatedValuePln,
          hoursBudgetLimit: lead.estimatedHoursBudget ?? null,
          status: "CONTRACTED",
        },
      });
    }
  }

  return NextResponse.json({ lead, createdProject });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (!["BOARD_OWNER", "COO"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  await prisma.lead.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
