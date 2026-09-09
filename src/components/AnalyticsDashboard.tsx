"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type AlarmLevel = "ok" | "warn" | "critical";

type KpiData = {
  generatedAt: string;
  alerts: { area: string; kpi: string; level: AlarmLevel; message: string; action: string; owner: string }[];
  sprzedaz: {
    winRate: { value: number | null; alarm: AlarmLevel; unit: string };
    salesCycle: { value: number | null; alarm: AlarmLevel; unit: string };
    pipelineValue: { value: number; weighted: number; unit: string };
    pipelineCoverage: { value: number | null; alarm: AlarmLevel; unit: string };
    nrr: { value: number | null; alarm: AlarmLevel; unit: string };
    leadCounts: { won: number; lost: number; active: number; total: number };
  };
  projekt: {
    sprintVelocity: { value: number | null; capacity: number | null; alarm: AlarmLevel; unit: string };
    onTimeRate: { value: number | null; alarm: AlarmLevel; unit: string };
    avgBurnPct: { value: number | null; alarm: AlarmLevel; unit: string; burnAlerts: { id: string; name: string; pct: number }[] };
    avgScopeCreep: { value: number | null; alarm: AlarmLevel; unit: string; byProject: { id: string; name: string; creep: number }[] };
    rejectionRate: { value: number | null; alarm: AlarmLevel; unit: string; blockedCount: number; doneCount: number };
    teamUtilization: { value: number | null; alarm: AlarmLevel; unit: string; weekLogged: number; maxCapacity: number };
  };
  finanse: {
    grossMargin: { value: number | null; alarm: AlarmLevel; unit: string; laborCost: number; contractValue: number };
    revenueGrowth: { value: number | null; alarm: AlarmLevel; unit: string };
    rule40: { value: number | null; alarm: AlarmLevel };
    activeProjectsCount: number;
  };
};

// ── Alarm indicators ──────────────────────────────────────────────────────────

const ALARM_COLOR: Record<AlarmLevel, string> = {
  ok:       "var(--s-done-fg)",
  warn:     "var(--s-verify-fg)",
  critical: "var(--s-blocked-fg)",
};

const ALARM_BG: Record<AlarmLevel, string> = {
  ok:       "var(--s-done)",
  warn:     "var(--s-verify)",
  critical: "var(--s-blocked)",
};

const ALARM_DOT: Record<AlarmLevel, string> = { ok: "●", warn: "◐", critical: "○" };

function AlarmPill({ level }: { level: AlarmLevel }) {
  return (
    <span style={{
      fontSize: "10px",
      fontWeight: 600,
      letterSpacing: "0.05em",
      textTransform: "uppercase",
      padding: "2px 6px",
      borderRadius: "3px",
      background: ALARM_BG[level],
      color: ALARM_COLOR[level],
    }}>
      {level === "ok" ? "OK" : level === "warn" ? "Uwaga" : "Alarm"}
    </span>
  );
}

// ── KPI row in table ──────────────────────────────────────────────────────────

function KpiRow({ area, kpi, value, unit, alarm, benchmark, owner, sub }: {
  area: string; kpi: string; value: string; unit?: string;
  alarm: AlarmLevel; benchmark?: string; owner?: string; sub?: string;
}) {
  return (
    <tr>
      <td style={{ padding: "11px 14px", fontSize: "11px", color: "var(--text-3)", letterSpacing: "0.02em" }}>{area}</td>
      <td style={{ padding: "11px 14px", fontSize: "13px", fontWeight: 500, color: "var(--text-1)" }}>
        {kpi}
        {sub && <span style={{ fontSize: "11px", color: "var(--text-3)", fontWeight: 400, marginLeft: "6px" }}>{sub}</span>}
      </td>
      <td style={{ padding: "11px 14px", fontSize: "20px", fontWeight: 600, letterSpacing: "-0.02em", color: alarm === "ok" ? "var(--text-1)" : ALARM_COLOR[alarm], fontFamily: "monospace" }}>
        {value}{unit ? <span style={{ fontSize: "13px", fontWeight: 400, marginLeft: "2px" }}>{unit}</span> : null}
      </td>
      <td style={{ padding: "11px 14px" }}><AlarmPill level={alarm} /></td>
      <td style={{ padding: "11px 14px", fontSize: "11px", color: "var(--text-3)" }}>{benchmark ?? "—"}</td>
      <td style={{ padding: "11px 14px", fontSize: "11px", color: "var(--text-2)" }}>{owner ?? "—"}</td>
    </tr>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function AnalyticsDashboard({ data }: { data: KpiData }) {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 1500);
  }

  if (!data) {
    return (
      <div className="ip-surface" style={{ padding: "48px", textAlign: "center" }}>
        <p style={{ color: "var(--text-3)", fontSize: "14px" }}>
          Brak danych KPI.
        </p>
      </div>
    );
  }

  const { alerts, sprzedaz, projekt, finanse } = data;
  const criticalAlerts = alerts.filter((a) => a.level === "critical");
  const warnAlerts     = alerts.filter((a) => a.level === "warn");

  function fmtPct(v: number | null) { return v != null ? `${v.toFixed(1)}` : "—"; }
  function fmtPLN(v: number) { return v > 0 ? `${Math.round(v / 1000)}k` : "0"; }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>

      {/* ── Alerts Panel ─────────────────────────────────────────────────── */}
      {alerts.length > 0 && (
        <div className="ip-surface" style={{ overflow: "hidden" }}>
          <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid var(--border)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <p className="ip-label">Action Items P1</p>
              {criticalAlerts.length > 0 && (
                <span style={{ fontSize: "10px", fontWeight: 600, padding: "2px 6px", borderRadius: "3px", background: "var(--s-blocked)", color: "var(--s-blocked-fg)" }}>
                  {criticalAlerts.length} ALARM
                </span>
              )}
              {warnAlerts.length > 0 && (
                <span style={{ fontSize: "10px", fontWeight: 600, padding: "2px 6px", borderRadius: "3px", background: "var(--s-verify)", color: "var(--s-verify-fg)" }}>
                  {warnAlerts.length} UWAGA
                </span>
              )}
            </div>
            <button onClick={refresh} className="ip-btn-ghost" style={{ fontSize: "11px", padding: "4px 10px" }}>
              {refreshing ? "…" : "↺ Odśwież"}
            </button>
          </div>

          <table className="ip-table" style={{ fontSize: "12px" }}>
            <thead>
              <tr>
                <th style={{ width: "80px" }}>Obszar</th>
                <th style={{ width: "120px" }}>KPI</th>
                <th>Problem</th>
                <th>Rekomendowane działanie</th>
                <th style={{ width: "150px" }}>Właściciel</th>
              </tr>
            </thead>
            <tbody>
              {[...criticalAlerts, ...warnAlerts].map((a, i) => (
                <tr key={i}>
                  <td style={{ padding: "10px 14px" }}>
                    <span className="ip-badge" style={{ background: ALARM_BG[a.level], color: ALARM_COLOR[a.level] }}>
                      {a.area}
                    </span>
                  </td>
                  <td style={{ padding: "10px 14px", fontSize: "12px", fontWeight: 500, color: "var(--text-1)" }}>{a.kpi}</td>
                  <td style={{ padding: "10px 14px", fontSize: "12px", color: ALARM_COLOR[a.level] }}>{a.message}</td>
                  <td style={{ padding: "10px 14px", fontSize: "12px", color: "var(--text-2)" }}>{a.action}</td>
                  <td style={{ padding: "10px 14px", fontSize: "11px", color: "var(--text-3)", fontFamily: "monospace" }}>{a.owner}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {alerts.length === 0 && (
        <div className="ip-surface" style={{ padding: "16px 20px", display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ color: "var(--s-done-fg)", fontSize: "16px" }}>✓</span>
          <p style={{ fontSize: "13px", color: "var(--text-2)" }}>Wszystkie wskaźniki P1 w normie — brak aktywnych alertów.</p>
        </div>
      )}

      {/* ── OBSZAR 1: SPRZEDAŻ ───────────────────────────────────────────── */}
      <section>
        <p className="ip-label" style={{ marginBottom: "8px" }}>Obszar 1 — Sprzedaż (perspektywa COO)</p>
        <div className="ip-surface" style={{ overflow: "hidden" }}>
          <table className="ip-table">
            <thead>
              <tr>
                <th style={{ width: "80px" }}>Obszar</th>
                <th>KPI</th>
                <th style={{ width: "120px" }}>Wartość</th>
                <th style={{ width: "90px" }}>Status</th>
                <th style={{ width: "160px" }}>Próg alarmowy</th>
                <th style={{ width: "150px" }}>Właściciel P1</th>
              </tr>
            </thead>
            <tbody>
              <KpiRow area="Sprzedaż" kpi="Win Rate"
                value={fmtPct(sprzedaz.winRate.value)} unit="%" alarm={sprzedaz.winRate.alarm}
                sub={`${sprzedaz.leadCounts.won} wygranych / ${sprzedaz.leadCounts.won + sprzedaz.leadCounts.lost} zamkniętych`}
                benchmark="< 25% → analiza" owner="BD_LEADER" />
              <KpiRow area="Sprzedaż" kpi="Sales Cycle"
                value={fmtPct(sprzedaz.salesCycle.value)} unit=" dni" alarm={sprzedaz.salesCycle.alarm}
                benchmark="> 90 dni → przegląd" owner="BD_LEADER" />
              <KpiRow area="Sprzedaż" kpi="Weighted Pipeline"
                value={`${fmtPLN(sprzedaz.pipelineValue.weighted)}`} unit=" PLN"
                alarm={sprzedaz.pipelineCoverage.alarm}
                sub={`(brutto: ${fmtPLN(sprzedaz.pipelineValue.value)} PLN · ${sprzedaz.leadCounts.active} szans)`}
                benchmark="coverage < 1.5x → ryzyko" owner="BD_LEADER / COO" />
              <KpiRow area="Sprzedaż" kpi="NRR (Retencja firm)"
                value={fmtPct(sprzedaz.nrr.value)} unit="%" alarm={sprzedaz.nrr.alarm}
                benchmark="< 30% → analiza" owner="BD_LEADER / BOARD_OWNER" />
            </tbody>
          </table>
        </div>
      </section>

      {/* ── OBSZAR 2: PROJEKT ────────────────────────────────────────────── */}
      <section>
        <p className="ip-label" style={{ marginBottom: "8px" }}>Obszar 2 — Produkt & Projekt (perspektywa COO)</p>
        <div className="ip-surface" style={{ overflow: "hidden" }}>
          <table className="ip-table">
            <thead>
              <tr>
                <th style={{ width: "80px" }}>Obszar</th>
                <th>KPI</th>
                <th style={{ width: "120px" }}>Wartość</th>
                <th style={{ width: "90px" }}>Status</th>
                <th style={{ width: "160px" }}>Próg alarmowy</th>
                <th style={{ width: "150px" }}>Właściciel P1</th>
              </tr>
            </thead>
            <tbody>
              <KpiRow area="Projekt" kpi="Sprint Velocity"
                value={projekt.sprintVelocity.value != null ? fmtPct(projekt.sprintVelocity.value) : "—"} unit={projekt.sprintVelocity.value != null ? "%" : ""}
                alarm={projekt.sprintVelocity.alarm}
                sub={projekt.sprintVelocity.capacity ? `pojemność sprintu: ${projekt.sprintVelocity.capacity.toFixed(0)}h` : "brak aktywnego sprintu"}
                benchmark="< 60% capacity → audyt" owner="COO" />
              <KpiRow area="Projekt" kpi="On-time Delivery"
                value={fmtPct(projekt.onTimeRate.value)} unit="%" alarm={projekt.onTimeRate.alarm}
                benchmark="< 70% → audyt planowania" owner="COO" />
              <KpiRow area="Projekt" kpi="Budget Burn (avg)"
                value={fmtPct(projekt.avgBurnPct.value)} unit="%" alarm={projekt.avgBurnPct.alarm}
                sub={projekt.avgBurnPct.burnAlerts.length > 0 ? `${projekt.avgBurnPct.burnAlerts.length} projektów > 80%` : undefined}
                benchmark="> 85% → eskalacja" owner="PROJECT_COORDINATOR" />
              <KpiRow area="Projekt" kpi="Scope Creep Index"
                value={fmtPct(projekt.avgScopeCreep.value)} unit="%" alarm={projekt.avgScopeCreep.alarm}
                benchmark="> 20% → renegocjacja" owner="PROJECT_COORDINATOR" />
              <KpiRow area="Projekt" kpi="Rejection Rate"
                value={fmtPct(projekt.rejectionRate.value)} unit="%" alarm={projekt.rejectionRate.alarm}
                sub={`${projekt.rejectionRate.blockedCount} BLOCKED / ${projekt.rejectionRate.doneCount} DONE ten miesiąc`}
                benchmark="> 15% → jakość kodu/pracy" owner="QUALITY_CONTROLLER" />
              <KpiRow area="Projekt" kpi="Team Utilization"
                value={fmtPct(projekt.teamUtilization.value)} unit="%" alarm={projekt.teamUtilization.alarm}
                sub={`${projekt.teamUtilization.weekLogged.toFixed(0)}h / ${projekt.teamUtilization.maxCapacity}h ten tydzień`}
                benchmark="70–90% = optimum; > 90% = ryzyko" owner="COO" />
            </tbody>
          </table>
        </div>

        {/* Burn alerts detail */}
        {projekt.avgBurnPct.burnAlerts.length > 0 && (
          <div style={{ marginTop: "12px" }}>
            <p className="ip-label" style={{ marginBottom: "6px" }}>Projekty z Burn Rate ≥ 80%</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {projekt.avgBurnPct.burnAlerts.map((p) => (
                <a key={p.id} href={`/projects/${p.id}`} style={{ textDecoration: "none" }}>
                  <div className="ip-surface" style={{ padding: "8px 12px", display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontFamily: "monospace", fontSize: "11px", color: "var(--text-3)" }}>{p.id}</span>
                    <span style={{ fontSize: "12px", fontWeight: 500, color: "var(--text-1)" }}>{p.name}</span>
                    <span style={{ fontSize: "13px", fontWeight: 700, color: p.pct >= 100 ? "var(--s-blocked-fg)" : "var(--s-verify-fg)" }}>
                      {p.pct.toFixed(0)}%
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ── OBSZAR 3: FINANSE ────────────────────────────────────────────── */}
      <section>
        <p className="ip-label" style={{ marginBottom: "8px" }}>Obszar 3 — Finanse (perspektywa CFO)</p>
        <div className="ip-surface" style={{ overflow: "hidden" }}>
          <table className="ip-table">
            <thead>
              <tr>
                <th style={{ width: "80px" }}>Obszar</th>
                <th>KPI</th>
                <th style={{ width: "120px" }}>Wartość</th>
                <th style={{ width: "90px" }}>Status</th>
                <th style={{ width: "160px" }}>Próg alarmowy</th>
                <th style={{ width: "150px" }}>Właściciel P1</th>
              </tr>
            </thead>
            <tbody>
              <KpiRow area="Finanse" kpi="Gross Margin (portfel)"
                value={fmtPct(finanse.grossMargin.value)} unit="%" alarm={finanse.grossMargin.alarm}
                sub={`kontrakt: ${fmtPLN(finanse.grossMargin.contractValue)} PLN · koszt pracy: ${fmtPLN(finanse.grossMargin.laborCost)} PLN`}
                benchmark="< 30% → analiza" owner="BOARD_OWNER / CFO" />
              <KpiRow area="Finanse" kpi="Revenue Growth MoM"
                value={finanse.revenueGrowth.value != null ? fmtPct(finanse.revenueGrowth.value) : "—"} unit={finanse.revenueGrowth.value != null ? "%" : ""}
                alarm={finanse.revenueGrowth.alarm}
                benchmark="< 5% MoM → ryzyko stagnacji" owner="BOARD_OWNER" />
              <KpiRow area="Finanse" kpi="Rule of 40"
                value={finanse.rule40.value != null ? finanse.rule40.value.toFixed(0) : "—"} alarm={finanse.rule40.alarm}
                sub="wzrost(%) + marża EBITDA(%)"
                benchmark="< 40 → presja inwestorów" owner="BOARD_OWNER / CFO" />
              <KpiRow area="Finanse" kpi="WIP (Contracted)"
                value={`${fmtPLN(finanse.grossMargin.contractValue)}`} unit=" PLN" alarm="ok"
                sub={`${finanse.activeProjectsCount} aktywnych projektów`}
                benchmark="Portfel zamówień" owner="COO" />
            </tbody>
          </table>
        </div>
      </section>

      {/* ── Metodologia ──────────────────────────────────────────────────── */}
      <div className="ip-surface" style={{ padding: "16px 20px" }}>
        <p className="ip-label" style={{ marginBottom: "8px" }}>Metodologia · Definicje</p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px", fontSize: "11px", color: "var(--text-3)", lineHeight: 1.6 }}>
          <div>
            <p style={{ fontWeight: 600, color: "var(--text-2)", marginBottom: "4px" }}>Sprzedaż</p>
            <p>Win Rate = Wygrane / (Wygrane + Odmowy)</p>
            <p>Pipeline Coverage = Ważony Pipeline / Wartość aktywnych kontraktów</p>
            <p>NRR = % firm z więcej niż 1 projektem</p>
          </div>
          <div>
            <p style={{ fontWeight: 600, color: "var(--text-2)", marginBottom: "4px" }}>Projekt</p>
            <p>Velocity = godziny zalogowane / pojemność sprintu × 100%</p>
            <p>Scope Creep = % ticketów dodanych po 30 dniach od startu projektu</p>
            <p>Rejection Rate = BLOCKED / (DONE + BLOCKED) ten miesiąc</p>
            <p>Utilization: optimum 70–90%; &gt;90% = ryzyko wypalenia</p>
          </div>
          <div>
            <p style={{ fontWeight: 600, color: "var(--text-2)", marginBottom: "4px" }}>Finanse</p>
            <p>Gross Margin = (Kontrakt − Koszty pracy) / Kontrakt</p>
            <p>Rule of 40 = Wzrost MoM (%) + Marża (%)</p>
            <p>Koszty pracy = Σ (godziny × stawka godzinowa)</p>
          </div>
        </div>
      </div>
    </div>
  );
}
