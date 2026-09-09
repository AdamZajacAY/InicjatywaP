import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import type { SystemRole } from "@/lib/types";

const MILESTONE_ROLES: SystemRole[] = ["BOARD_OWNER", "COO"];

// Allowed status transitions (from → to)
const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  PENDING:    ["TO_INVOICE", "OVERDUE"],
  TO_INVOICE: ["INVOICED", "PENDING"],
  INVOICED:   ["PAID", "OVERDUE", "TO_INVOICE"],
  PAID:       [], // Terminal — no transitions from PAID
  OVERDUE:    ["INVOICED", "PAID"],
};

const patchSchema = z.object({
  status:        z.enum(["PENDING", "TO_INVOICE", "INVOICED", "PAID", "OVERDUE"]).optional(),
  invoiceNumber: z.string().max(100).optional().nullable(),
  invoicedAt:    z.string().datetime({ offset: true }).optional().nullable(),
  paidAt:        z.string().datetime({ offset: true }).optional().nullable(),
  notes:         z.string().max(2000).optional().nullable(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (!MILESTONE_ROLES.includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Błąd walidacji" }, { status: 400 });
  }

  const existing = await prisma.paymentMilestone.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Guard: validate transition
  if (parsed.data.status && parsed.data.status !== existing.status) {
    const allowed = ALLOWED_TRANSITIONS[existing.status] ?? [];
    if (!allowed.includes(parsed.data.status)) {
      return NextResponse.json({
        error: `Niedozwolone przejście: ${existing.status} → ${parsed.data.status}`,
      }, { status: 422 });
    }
  }

  const data: Record<string, unknown> = {};
  if (parsed.data.status        !== undefined) data.status        = parsed.data.status;
  if (parsed.data.invoiceNumber !== undefined) data.invoiceNumber = parsed.data.invoiceNumber;
  if (parsed.data.invoicedAt    !== undefined) data.invoicedAt    = parsed.data.invoicedAt ? new Date(parsed.data.invoicedAt) : null;
  if (parsed.data.paidAt        !== undefined) data.paidAt        = parsed.data.paidAt    ? new Date(parsed.data.paidAt)    : null;
  if (parsed.data.notes         !== undefined) data.notes         = parsed.data.notes;

  const updated = await prisma.paymentMilestone.update({ where: { id }, data });

  return NextResponse.json({
    ...updated,
    amountPln:  Number(updated.amountPln),
    invoicedAt: updated.invoicedAt?.toISOString() ?? null,
    paidAt:     updated.paidAt?.toISOString()     ?? null,
  });
}

// POST — create new milestone for a project
export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (!["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const createSchema = z.object({
    projectId:  z.string().min(1),
    name:       z.string().min(1).max(200),
    amountPln:  z.number().positive(),
    dueDays:    z.number().int().positive().optional().nullable(),
    sprintId:   z.string().cuid().optional().nullable(),
    notes:      z.string().max(2000).optional().nullable(),
  });

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Błąd walidacji" }, { status: 400 });
  }

  const { projectId, name, amountPln, dueDays, sprintId, notes } = parsed.data;

  if (role === "PROJECT_COORDINATOR") {
    const project = await prisma.project.findUnique({ where: { id: projectId }, select: { coordinatorId: true } });
    if (!project || project.coordinatorId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const milestone = await prisma.paymentMilestone.create({
    data: { projectId, name, amountPln, dueDays: dueDays ?? null, sprintId: sprintId ?? null, notes: notes ?? null },
  });

  return NextResponse.json({
    ...milestone,
    amountPln: Number(milestone.amountPln),
    invoicedAt: null,
    paidAt: null,
  }, { status: 201 });
}
