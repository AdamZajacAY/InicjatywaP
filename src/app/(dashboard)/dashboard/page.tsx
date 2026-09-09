import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { LeadStatus, TicketStatus, ProjectStatus } from "@/lib/types";
import type { SystemRole } from "@/lib/types";
import { LEAD_STATUS_LABEL } from "@/constants/dictionary";
import KpiCard, { KpiBar } from "@/components/KpiCard";
import { isAdmin } from "@/lib/admin";

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmt(n: number) { return n.toLocaleString("pl-PL"); }
function fmtPLN(n: number) { return `${fmt(Math.round(n))} PLN`; }
function fmtPct(n: number | null) { return n != null ? `${n.toFixed(1)}%` : "—"; }

function marginVariant(pct: number | null) {
  if (pct == null) return "neutral" as const;
  if (pct > 30) return "good" as const;
  if (pct > 10) return "warn" as const;
  return "bad" as const;
}

function utilizationVariant(pct: number) {
  if (pct < 60) return "warn" as const;   // ławka
  if (pct <= 90) return "good" as const;
  return "bad" as const;                   // na granicy przepustowości
}

// ── Command Center ─────────────────────────────────────────────────────────────

export default async function DashboardPage() {
  const session = await auth();
  const role = session!.user.systemRole as SystemRole;
  const userId = session!.user.id;
  const isFinance = isAdmin(role);

  if (isFinance) {
    // ── Week bounds ────────────────────────────────────────────────────────
    const now = new Date();
    const day = now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() - (day === 0 ? 6 : day - 1));
    monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    // ── Parallel DB queries ────────────────────────────────────────────────
    const [activeProjects, allTimeLogs, weekLogs, ticketCounts, activeStaff, rateUsers, openLeads] = await Promise.all([
      prisma.project.findMany({
        where: { status: ProjectStatus.CONCEPT },
        include: {
          coordinator: { select: { fullName: true } },
          _count: { select: { tickets: true } },
          timeLogs: { select: { loggedHours: true, userId: true } },
        },
        orderBy: { deadline: "asc" },
      }),
      prisma.timeLog.findMany({
        where: { project: { status: ProjectStatus.CONCEPT } },
        select: { loggedHours: true, userId: true, projectId: true },
      }),
      prisma.timeLog.aggregate({
        where: { dateLogged: { gte: monday, lte: sunday } },
        _sum: { loggedHours: true },
      }),
      prisma.ticket.groupBy({
        by: ["status"],
        where: { status: { in: [TicketStatus.BLOCKED, TicketStatus.CLIENT_REVIEW] } },
        _count: true,
      }),
      prisma.user.count({
        where: { isActive: true, systemRole: { in: ["ARCHITECT", "PROJECT_COORDINATOR", "COO", "BOARD_OWNER"] } },
      }),
      prisma.user.findMany({
        where: { hourlyCostRatePln: { not: null } },
        select: { id: true, hourlyCostRatePln: true },
      }),
      prisma.lead.findMany({
        where: { status: { notIn: [LeadStatus.WON, LeadStatus.LOST] } },
        include: { company: { select: { name: true } } },
        orderBy: { updatedAt: "desc" },
        take: 5,
      }),
    ]);

    // ── Calculations ───────────────────────────────────────────────────────
    const rates = new Map(rateUsers.map((u) => [u.id, Number(u.hourlyCostRatePln)]));

    const wip = activeProjects.reduce((s, p) => s + Number(p.contractValuePln ?? 0), 0);

    const realLaborCost = allTimeLogs.reduce((s, l) => s + l.loggedHours * (rates.get(l.userId) ?? 0), 0);
    const portfolioMarginPct = wip > 0 ? ((wip - realLaborCost) / wip) * 100 : null;

    const burnAlerts = activeProjects
      .filter((p) => p.hoursBudgetLimit && p.hoursBudgetLimit > 0)
      .map((p) => {
        const logged = p.timeLogs.reduce((s, l) => s + l.loggedHours, 0);
        return { ...p, logged, pct: (logged / p.hoursBudgetLimit!) * 100 };
      })
      .filter((p) => p.pct >= 80)
      .sort((a, b) => b.pct - a.pct);

    const weekLogged = Number(weekLogs._sum.loggedHours ?? 0);
    const maxCapacity = activeStaff * 6.5 * 5;
    const utilizationPct = maxCapacity > 0 ? (weekLogged / maxCapacity) * 100 : 0;

    const blocked = ticketCounts.find((t) => t.status === TicketStatus.BLOCKED)?._count ?? 0;
    const verify  = ticketCounts.find((t) => t.status === TicketStatus.CLIENT_REVIEW)?._count ?? 0;

    const delayed = activeProjects.filter((p) => p.deadline && new Date(p.deadline) < now);
    const scheduleVariancePct = activeProjects.length > 0 ? (delayed.length / activeProjects.length) * 100 : 0;

    const pipelineValue = openLeads.reduce((s, l) => s + Number(l.estimatedValuePln ?? 0), 0);

    return (
      <div className="p-8 space-y-8 max-w-6xl">
        {/* Header */}
        <div>
          <p className="ip-label mb-1">Command Center</p>
          <h1 className="text-2xl font-medium" style={{ color: "var(--text-1)" }}>
            {now.toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </h1>
        </div>

        {/* ── Finansowe KPI ──────────────────────────────────────────────── */}
        <section>
          <p className="ip-label mb-3">Wskaźniki Finansowe</p>
          <div className="grid grid-cols-3 gap-4">
            <KpiCard
              label="Wartość Zakontraktowana (WIP)"
              value={fmtPLN(wip)}
              sub={`${activeProjects.length} aktywnych projektów`}
              icon="💼"
              description="Portfel zamówień — bieżące zabezpieczenie finansowe biura."
            />
            <KpiCard
              label="Marżowość Portfela"
              value={fmtPct(portfolioMarginPct)}
              sub={`Koszt pracy: ${fmtPLN(realLaborCost)}`}
              variant={marginVariant(portfolioMarginPct)}
              icon="📊"
              description={portfolioMarginPct != null && portfolioMarginPct < 10
                ? "⚠ Marża poniżej 10% — sprawdź koszty rbh."
                : "Rentowność portfela po odliczeniu kosztów wewnętrznych."}
            />
            <KpiCard
              label="Lejek Szans (wartość)"
              value={fmtPLN(pipelineValue)}
              sub={`${openLeads.length} szans w toku`}
              variant={pipelineValue > 0 ? "good" : "neutral"}
              icon="🎯"
              description="Potencjalny przychód z aktywnych negocjacji."
            />
          </div>
        </section>

        {/* Burn Rate Alerts */}
        {burnAlerts.length > 0 && (
          <section>
            <p className="ip-label mb-3">Zagrożone Budżety ≥ 80% zużycia</p>
            <div className="ip-surface p-5 space-y-4">
              {burnAlerts.map((p) => (
                <Link key={p.id} href={`/projects/${p.id}`} className="block group">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs" style={{ color: "var(--text-3)" }}>{p.id}</span>
                      <span className="text-sm font-medium group-hover:underline" style={{ color: "var(--text-1)" }}>{p.name}</span>
                    </div>
                    <span className="text-sm font-semibold" style={{ color: p.pct >= 100 ? "var(--s-blocked-fg)" : "var(--s-verify-fg)" }}>
                      {p.pct.toFixed(0)}%
                    </span>
                  </div>
                  <KpiBar
                    label={`${p.logged.toFixed(1)} h / ${p.hoursBudgetLimit} h`}
                    pct={p.pct}
                    variant={p.pct >= 100 ? "bad" : "warn"}
                  />
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ── Operacyjne KPI ─────────────────────────────────────────────── */}
        <section>
          <p className="ip-label mb-3">Wskaźniki Operacyjne</p>
          <div className="grid grid-cols-3 gap-4">
            {/* Utylizacja */}
            <div className="ip-surface p-5">
              <p className="ip-label mb-3">Utylizacja Zespołu</p>
              <p className="text-3xl font-light" style={{ color: "var(--text-1)" }}>
                {utilizationPct.toFixed(1)}%
              </p>
              <p className="text-xs mt-1 mb-3" style={{ color: "var(--text-3)" }}>
                {weekLogged.toFixed(1)} h / {maxCapacity} h ({activeStaff} os. × 6,5h × 5 dni)
              </p>
              <KpiBar
                label={monday.toLocaleDateString("pl-PL", { day: "numeric", month: "short" }) + " – " + sunday.toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}
                pct={Math.min(utilizationPct, 100)}
                variant={utilizationVariant(utilizationPct)}
              />
              {utilizationPct < 50 && <p className="text-xs mt-2" style={{ color: "var(--s-verify-fg)" }}>⚠ Niskie obciążenie — możliwa ławka.</p>}
              {utilizationPct > 95 && <p className="text-xs mt-2" style={{ color: "var(--s-blocked-fg)" }}>⚠ Granica przepustowości — rozważ rekrutację.</p>}
            </div>

            {/* Wąskie Gardła */}
            <div className="ip-surface p-5">
              <p className="ip-label mb-3">Wąskie Gardła</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-3xl font-light" style={{ color: blocked > 0 ? "var(--s-blocked-fg)" : "var(--text-3)" }}>{blocked}</p>
                  <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>Zablokowane</p>
                </div>
                <div>
                  <p className="text-3xl font-light" style={{ color: verify > 5 ? "var(--s-verify-fg)" : "var(--text-1)" }}>{verify}</p>
                  <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>Do weryfikacji</p>
                </div>
              </div>
              {verify > 10 && (
                <p className="text-xs mt-3 leading-snug" style={{ color: "var(--s-verify-fg)" }}>
                  ⚠ {verify} zadań czeka na weryfikację — Kontroler Jakości może być wąskim gardłem.
                </p>
              )}
              <Link href="/tickets" className="text-xs mt-3 block hover:underline" style={{ color: "var(--text-3)" }}>
                Otwórz Kanban →
              </Link>
            </div>

            {/* Harmonogramy */}
            <div className="ip-surface p-5">
              <p className="ip-label mb-3">Odchylenie Harmonogramów</p>
              <p className="text-3xl font-light" style={{ color: delayed.length > 0 ? "var(--s-blocked-fg)" : "var(--s-done-fg)" }}>
                {fmtPct(scheduleVariancePct)}
              </p>
              <p className="text-xs mt-1 mb-3" style={{ color: "var(--text-3)" }}>
                {delayed.length} z {activeProjects.length} projektów po deadline
              </p>
              {delayed.slice(0, 3).map((p) => (
                <Link key={p.id} href={`/projects/${p.id}`}
                  className="flex items-center justify-between py-1 hover:underline">
                  <span className="text-xs truncate" style={{ color: "var(--text-2)" }}>{p.name}</span>
                  <span className="text-xs shrink-0 ml-2 font-medium" style={{ color: "var(--s-blocked-fg)" }}>
                    +{Math.round((now.getTime() - new Date(p.deadline!).getTime()) / 86_400_000)} dni
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Aktywne projekty + pipeline */}
        <div className="grid grid-cols-2 gap-5">
          <div className="ip-surface p-5">
            <div className="flex justify-between items-center mb-4">
              <p className="ip-label">Aktywne Projekty</p>
              <Link href="/projects" className="ip-link-muted text-xs">Wszystkie →</Link>
            </div>
            <div className="divide-y" style={{ borderColor: "var(--border)" }}>
              {activeProjects.slice(0, 6).map((p) => (
                <Link key={p.id} href={`/projects/${p.id}`} className="flex items-center justify-between py-2.5 hover:opacity-70 transition-opacity">
                  <div className="min-w-0">
                    <p className="text-xs font-mono" style={{ color: "var(--text-3)" }}>{p.id}</p>
                    <p className="text-sm font-medium truncate" style={{ color: "var(--text-1)" }}>{p.name}</p>
                    <p className="text-xs" style={{ color: "var(--text-3)" }}>{p.coordinator.fullName}</p>
                  </div>
                  <p className="text-xs shrink-0 ml-3" style={{ color: "var(--text-3)" }}>{p._count.tickets} zadań</p>
                </Link>
              ))}
            </div>
          </div>

          <div className="ip-surface p-5">
            <div className="flex justify-between items-center mb-4">
              <p className="ip-label">Lejek Szans</p>
              <Link href="/crm" className="ip-link-muted text-xs">CRM →</Link>
            </div>
            <div className="divide-y" style={{ borderColor: "var(--border)" }}>
              {openLeads.map((lead) => (
                <div key={lead.id} className="flex items-start justify-between py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-mono" style={{ color: "var(--text-3)" }}>{lead.id}</p>
                    <p className="text-sm font-medium truncate" style={{ color: "var(--text-1)" }}>{lead.title}</p>
                    <p className="text-xs" style={{ color: "var(--text-3)" }}>
                      {lead.company.name} · {LEAD_STATUS_LABEL[lead.status]}
                    </p>
                  </div>
                  {lead.estimatedValuePln && (
                    <p className="text-xs shrink-0 ml-3 font-medium" style={{ color: "var(--text-2)" }}>
                      {Number(lead.estimatedValuePln).toLocaleString("pl-PL")} PLN
                    </p>
                  )}
                </div>
              ))}
              {openLeads.length === 0 && <p className="text-sm py-4" style={{ color: "var(--text-3)" }}>Brak aktywnych szans.</p>}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── My Day (pozostałe role) ────────────────────────────────────────────────
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);

  const [myTickets, todayLogs] = await Promise.all([
    prisma.ticket.findMany({
      where: { assignees: { some: { userId } }, status: { notIn: [TicketStatus.APPROVED, TicketStatus.CANCELLED] } },
      include: { project: { select: { id: true, name: true } } },
      orderBy: [{ deadline: "asc" }, { priority: "desc" }],
      take: 10,
    }),
    prisma.timeLog.findMany({
      where: { userId, dateLogged: { gte: today, lt: tomorrow } },
    }),
  ]);

  const todayHours = todayLogs.reduce((s, l) => s + l.loggedHours, 0);
  const overdue = myTickets.filter((t) => t.deadline && new Date(t.deadline) < new Date()).length;

  return (
    <div className="p-8 max-w-3xl space-y-8">
      <div>
        <p className="ip-label mb-1">Dzień dobry</p>
        <h1 className="text-2xl font-medium" style={{ color: "var(--text-1)" }}>
          {session!.user.name.split(" ")[0]}
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--text-3)" }}>
          {today.toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long" })}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <KpiCard label="Moje zadania"  value={String(myTickets.length)} sub="aktywnych" icon="📋" />
        <KpiCard label="Dziś"          value={`${todayHours.toFixed(1)} h`} sub="zaraportowanych" variant={todayHours >= 6 ? "good" : "neutral"} />
        <KpiCard label="Po terminie"   value={String(overdue)} variant={overdue > 0 ? "bad" : "neutral"} icon="⏰" />
      </div>

      <div className="ip-surface p-5">
        <div className="flex justify-between items-center mb-4">
          <p className="ip-label">Moje zadania</p>
          <Link href="/tickets" className="ip-link-muted text-xs">Kanban →</Link>
        </div>
        <div className="divide-y" style={{ borderColor: "var(--border)" }}>
          {myTickets.map((t) => {
            const isOverdue = t.deadline && new Date(t.deadline) < new Date();
            return (
              <Link key={t.id} href={`/tickets/${t.id}`}
                className="flex items-center gap-4 py-2.5 hover:opacity-70 transition-opacity">
                <span className="text-xs font-mono w-28 shrink-0" style={{ color: "var(--text-3)" }}>{t.id}</span>
                <span className="flex-1 text-sm truncate" style={{ color: "var(--text-1)" }}>{t.title}</span>
                <span className="text-xs shrink-0" style={{ color: "var(--text-3)" }}>{t.project.id}</span>
                {isOverdue && <span className="text-xs shrink-0 font-medium" style={{ color: "var(--s-blocked-fg)" }}>termin!</span>}
              </Link>
            );
          })}
          {myTickets.length === 0 && <p className="py-4 text-sm" style={{ color: "var(--text-3)" }}>Brak aktywnych zadań.</p>}
        </div>
      </div>

      <Link href="/finances"
        className="flex items-center justify-between ip-surface p-4 hover:opacity-80 transition-opacity">
        <div>
          <p className="text-sm font-medium" style={{ color: "var(--text-1)" }}>Zaloguj godziny</p>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>Dziś: {todayHours.toFixed(1)} h</p>
        </div>
        <span style={{ color: "var(--text-3)" }}>→</span>
      </Link>
    </div>
  );
}
