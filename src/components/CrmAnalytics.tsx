"use client";

import KpiCard, { KpiBar } from "@/components/KpiCard";
import { LEAD_STATUS_LABEL } from "@/constants/dictionary";

type FunnelItem = { status: string; count: number; pct: number };
type CrmData = {
  pipelineValue: number;
  weightedPipeline: number;
  winRate: { pct: number | null; won: number; lost: number; total: number };
  capacityLoad: { hours: number; weeklyCapacity: number; weeksOfWork: number | null; highProbCount: number };
  salesCycle: { avgDays: number | null; closedCount: number };
  funnelDistribution: FunnelItem[];
  summary: { total: number; active: number; won: number; lost: number };
};

function fmt(n: number) { return n.toLocaleString("pl-PL"); }
function fmtPLN(n: number) { return `${fmt(Math.round(n))} PLN`; }

const STAGE_COLOR: Record<string, string> = {
  QUALIFICATION:         "var(--s-todo-fg)",
  BUSINESS_CONSULTATION: "var(--s-inprog-fg)",
  OFFER_PREPARATION:     "var(--s-review-fg)",
  OFFER_SENT:            "var(--s-verify-fg)",
  ACCEPTED:              "var(--s-done-fg)",
  CONTRACT_SIGNED:       "var(--s-done-fg)",
  REJECTED:              "var(--s-blocked-fg)",
};

export default function CrmAnalytics({ data }: { data: CrmData }) {
  const { pipelineValue, weightedPipeline, winRate, capacityLoad, salesCycle, funnelDistribution, summary } = data;

  const loadVariant = capacityLoad.weeksOfWork == null ? "neutral" as const
    : capacityLoad.weeksOfWork > 12 ? "bad" as const
    : capacityLoad.weeksOfWork > 6  ? "warn" as const
    : "good" as const;

  return (
    <div className="space-y-8">

      {/* ── Finansowe KPI ───────────────────────────────────────────────── */}
      <section>
        <p className="ip-label mb-3">Wskaźniki Finansowe Lejka</p>
        <div className="grid grid-cols-3 gap-4">
          <KpiCard
            label="Całkowita Wartość Lejka"
            value={fmtPLN(pipelineValue)}
            sub={`${summary.active} aktywnych szans`}
            variant="default"
            icon="💰"
            description="Potencjalny przychód z prowadzonych negocjacji."
          />
          <KpiCard
            label="Ważona Wartość Lejka"
            value={fmtPLN(weightedPipeline)}
            sub="uwzględnia prawdopodobieństwo"
            variant={weightedPipeline > 0 ? "good" : "neutral"}
            icon="🎯"
            description="Realistyczna prognoza: Σ(wartość × szansa%). Podstawa planowania płynności."
          />
          <KpiCard
            label="Współczynnik Zwycięstw"
            value={winRate.pct != null ? `${winRate.pct.toFixed(1)}%` : "—"}
            sub={`${winRate.won} wygranych / ${winRate.total} zamkniętych`}
            variant={winRate.pct == null ? "neutral" : winRate.pct >= 40 ? "good" : winRate.pct >= 25 ? "warn" : "bad"}
            icon="🏆"
            description="Skuteczność ofertowania. Poniżej 25% — sprawdź politykę cenową."
          />
        </div>
      </section>

      {/* ── Operacyjne KPI ──────────────────────────────────────────────── */}
      <section>
        <p className="ip-label mb-3">Planowanie Zasobów (Capacity Planning)</p>
        <div className="grid grid-cols-2 gap-4">
          {/* Prognozowane obciążenie */}
          <div className="ip-surface p-5">
            <p className="ip-label mb-3">Prognozowane Obciążenie</p>
            <p className="text-3xl font-light" style={{ color: "var(--text-1)" }}>
              {capacityLoad.hours > 0 ? `${capacityLoad.hours} h` : "—"}
            </p>
            <p className="text-xs mt-1 mb-3" style={{ color: "var(--text-3)" }}>
              Szacowane godziny z {capacityLoad.highProbCount} szans wysokiego prawdopodobieństwa
            </p>
            {capacityLoad.weeksOfWork != null && (
              <>
                <KpiBar
                  label={`≈ ${capacityLoad.weeksOfWork.toFixed(1)} tyg. pracy zespołu`}
                  pct={Math.min((capacityLoad.weeksOfWork / 12) * 100, 100)}
                  variant={loadVariant}
                  sub={`${capacityLoad.weeklyCapacity} h/tydzień`}
                />
                {capacityLoad.weeksOfWork > 12 && (
                  <p className="text-xs mt-2 leading-snug" style={{ color: "var(--s-blocked-fg)" }}>
                    ⚠ Wygranie tych kontraktów zajmie zespołowi ponad {capacityLoad.weeksOfWork.toFixed(0)} tygodni.
                    Rozważ rekrutację lub odrzucenie mniej priorytetowych ofert.
                  </p>
                )}
                {capacityLoad.weeksOfWork <= 4 && capacityLoad.hours > 0 && (
                  <p className="text-xs mt-2" style={{ color: "var(--s-done-fg)" }}>
                    ✓ Zespół jest w stanie obsłużyć ten pipeline bez dodatkowych zatrudnień.
                  </p>
                )}
              </>
            )}
          </div>

          {/* Czas cyklu sprzedaży */}
          <KpiCard
            label="Średni Czas Cyklu Sprzedaży"
            value={salesCycle.avgDays != null ? `${salesCycle.avgDays} dni` : "—"}
            sub={`na podstawie ${salesCycle.closedCount} zamkniętych szans`}
            variant={salesCycle.avgDays == null ? "neutral" : salesCycle.avgDays <= 60 ? "good" : salesCycle.avgDays <= 120 ? "warn" : "bad"}
            icon="📅"
            description={salesCycle.avgDays != null
              ? `Średnio ${salesCycle.avgDays} dni od leada do decyzji. Oferty wysłane dziś zmienią się w gotówkę za ~${Math.round(salesCycle.avgDays / 30)} miesiące.`
              : "Brak danych — zamknij pierwsze szanse sprzedaży."}
          />
        </div>
      </section>

      {/* ── Rozkład Lejka ───────────────────────────────────────────────── */}
      <section>
        <p className="ip-label mb-3">Struktura Lejka</p>
        <div className="ip-surface p-5 space-y-4">
          {funnelDistribution.map((item) => (
            <div key={item.status}>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full" style={{ background: STAGE_COLOR[item.status] ?? "var(--text-3)" }} />
                  <span className="text-sm" style={{ color: "var(--text-1)" }}>
                    {LEAD_STATUS_LABEL[item.status] ?? item.status}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs" style={{ color: "var(--text-3)" }}>{item.count} szans</span>
                  <span className="text-sm font-medium w-12 text-right" style={{ color: STAGE_COLOR[item.status] ?? "var(--text-2)" }}>
                    {item.pct.toFixed(0)}%
                  </span>
                </div>
              </div>
              {/* Horizontal bar */}
              <div className="w-full rounded-full h-1.5" style={{ background: "var(--border)" }}>
                <div
                  className="h-1.5 rounded-full"
                  style={{ width: `${item.pct}%`, background: STAGE_COLOR[item.status] ?? "var(--text-3)" }}
                />
              </div>
            </div>
          ))}

          {funnelDistribution.length === 0 && (
            <p className="text-sm text-center py-4" style={{ color: "var(--text-3)" }}>
              Brak szans sprzedaży w systemie.
            </p>
          )}

          {/* Insight */}
          {funnelDistribution.length > 0 && (() => {
            const qualPct = funnelDistribution.find((f) => f.status === "INQUIRY")?.pct ?? 0;
            if (qualPct < 20) return (
              <p className="text-xs pt-3 leading-snug" style={{ color: "var(--s-verify-fg)", borderTop: "1px solid var(--border)" }}>
                ⚠ Tylko {qualPct.toFixed(0)}% szans jest w fazie kwalifikacji. Lejek może wysychać — rozważ intensywniejsze pozyskiwanie nowych leadów.
              </p>
            );
            if (qualPct > 60) return (
              <p className="text-xs pt-3" style={{ color: "var(--s-inprog-fg)", borderTop: "1px solid var(--border)" }}>
                ℹ {qualPct.toFixed(0)}% szans wciąż w kwalifikacji — duży potencjał, ale skupienie na konwersji do oferty może poprawić win rate.
              </p>
            );
            return null;
          })()}
        </div>
      </section>
    </div>
  );
}
