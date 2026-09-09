import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import type { SystemRole } from "@/lib/types";

const createSchema = z.object({
  projectId: z.string().min(1),
  name:      z.string().min(1).max(200),
  amountPln: z.number().positive(),
  dueDays:   z.number().int().positive().optional().nullable(),
  sprintId:  z.string().cuid().optional().nullable(),
  notes:     z.string().max(2000).optional().nullable(),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (!["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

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
