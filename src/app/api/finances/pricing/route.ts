import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import type { SystemRole } from "@/lib/types";
import { ProjectPhaseType } from "@/lib/types";

// Pricing: BOARD_OWNER and COO only
const PRICING_ROLES: SystemRole[] = ["BOARD_OWNER", "COO"];

const lineSchema = z.object({
  userId:        z.string().cuid().optional().nullable(),
  roleLabel:     z.string().min(1).max(100),
  hoursPlanned:  z.number().int().positive(),
  hourlyRatePln: z.number().positive().optional(), // only when userId is null
});

const phaseSchema = z.object({
  phase: z.enum(["CONCEPT", "BUILDING_PERMIT_DESIGN", "EXECUTIVE_DESIGN", "AUTHOR_SUPERVISION"]),
  lines: z.array(lineSchema).min(1).max(30),
});

const pricingCreateSchema = z.object({
  leadId:          z.string().min(1),
  name:            z.string().min(1).max(200),
  targetMarginPct: z.number().int().min(1).max(99),
  overheadPct:     z.number().int().min(0).max(100),
  phases:          z.array(phaseSchema).min(1).max(4),
  notes:           z.string().max(2000).optional().nullable(),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (!PRICING_ROLES.includes(role)) {
    return NextResponse.json({ error: "Forbidden — tylko Zarząd może tworzyć wyceny" }, { status: 403 });
  }

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const parsed = pricingCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Błąd walidacji" }, { status: 400 });
  }

  const { leadId, name, targetMarginPct, overheadPct, phases, notes } = parsed.data;

  const lead = await prisma.lead.findUnique({ where: { id: leadId }, select: { id: true } });
  if (!lead) return NextResponse.json({ error: "Lead nie istnieje" }, { status: 404 });

  // ── Server-side rate resolution (CRITICAL — never expose to client) ──────────
  let totalCostPln = 0;
  let totalHours = 0;

  type ResolvedLine = {
    userId: string | null; roleLabel: string; hoursPlanned: number;
    hourlyRatePln: number; lineCostPln: number;
  };
  type ResolvedPhase = { phase: string; phaseCostPln: number; lines: ResolvedLine[] };

  const resolvedPhases: ResolvedPhase[] = [];

  for (const ph of phases) {
    const resolvedLines: ResolvedLine[] = [];
    let phaseCost = 0;

    for (const line of ph.lines) {
      let rate = 0;
      let roleLabel = line.roleLabel;

      if (line.userId) {
        // Fetch rate server-side — never send to client
        const user = await prisma.user.findUnique({
          where: { id: line.userId },
          select: { hourlyCostRatePln: true, fullName: true, systemRole: true },
        });
        if (!user) return NextResponse.json({ error: `Pracownik ${line.userId} nie istnieje` }, { status: 404 });
        rate = Number(user.hourlyCostRatePln ?? 0);
        // Enrich label with actual name if generic
        if (!roleLabel) roleLabel = user.fullName;
      } else {
        // Manual rate (no user assigned)
        rate = line.hourlyRatePln ?? 0;
      }

      const lineCost = line.hoursPlanned * rate;
      phaseCost += lineCost;
      totalHours += line.hoursPlanned;

      resolvedLines.push({
        userId:        line.userId ?? null,
        roleLabel,
        hoursPlanned:  line.hoursPlanned,
        hourlyRatePln: rate,   // stored as snapshot, never returned to client
        lineCostPln:   lineCost,
      });
    }

    totalCostPln += phaseCost;
    resolvedPhases.push({ phase: ph.phase, phaseCostPln: phaseCost, lines: resolvedLines });
  }

  const totalCostWithOverhead = totalCostPln * (1 + overheadPct / 100);
  const totalPricePln = targetMarginPct < 100
    ? totalCostWithOverhead / (1 - targetMarginPct / 100)
    : totalCostWithOverhead;

  // ── Persist ──────────────────────────────────────────────────────────────────
  const scenario = await prisma.pricingScenario.create({
    data: {
      leadId, name, targetMarginPct, overheadPct, notes,
      totalCostPln,
      totalPricePln,
      phases: {
        create: resolvedPhases.map((ph) => ({
          phase:       ph.phase as ProjectPhaseType,
          phaseCostPln: ph.phaseCostPln,
          lines: {
            create: ph.lines.map((l) => ({
              userId:        l.userId,
              roleLabel:     l.roleLabel,
              hoursPlanned:  l.hoursPlanned,
              hourlyRatePln: l.hourlyRatePln,
              lineCostPln:   l.lineCostPln,
            })),
          },
        })),
      },
    },
    include: {
      phases: { include: { lines: true }, orderBy: { phase: "asc" } },
    },
  });

  // ── Update Lead with scenario totals ─────────────────────────────────────────
  await prisma.lead.update({
    where: { id: leadId },
    data: {
      estimatedValuePln:    totalPricePln,
      estimatedHoursBudget: totalHours,
    },
  });

  // Return without hourlyRatePln in lines
  return NextResponse.json(serializeScenario(scenario), { status: 201 });
}

// ── Serializer — strips sensitive rate data ───────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function serializeScenario(s: any) {
  return {
    id: s.id, name: s.name, isActive: s.isActive,
    targetMarginPct: s.targetMarginPct, overheadPct: s.overheadPct,
    totalCostPln:  Number(s.totalCostPln),
    totalPricePln: Number(s.totalPricePln),
    notes: s.notes, leadId: s.leadId,
    createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt,
    phases: (s.phases ?? []).map((ph: any) => ({
      id: ph.id, phase: ph.phase,
      phaseCostPln: Number(ph.phaseCostPln),
      lines: (ph.lines ?? []).map((l: any) => ({
        id: l.id, userId: l.userId, roleLabel: l.roleLabel,
        hoursPlanned: l.hoursPlanned,
        lineCostPln:  Number(l.lineCostPln),
        // hourlyRatePln intentionally omitted — never expose to client
      })),
    })),
  };
}
