import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import type { SystemRole } from "@/lib/types";
import AnalyticsDashboard from "@/components/AnalyticsDashboard";
import { computeKpi } from "@/server/services/kpiService";

// Pobieramy dane server-side żeby COO/Zarząd miały najświeższy widok
export const revalidate = 0;

export default async function AnalyticsPage() {
  const session = await auth();
  if (!session || !isAdmin(session.user.systemRole as SystemRole)) redirect("/dashboard");

  // Bezpośrednie wywołanie serwisu DB — bez HTTP fetch, bez problemu z sesją
  const data = await computeKpi();

  return (
    <div style={{ padding: "32px", maxWidth: "1100px" }}>
      <div style={{ marginBottom: "28px" }}>
        <p className="ip-label" style={{ marginBottom: "4px" }}>Zarząd · COO</p>
        <h1 style={{ fontSize: "20px", fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text-1)", marginBottom: "4px" }}>
          Raport KPI — P1
        </h1>
        <p style={{ fontSize: "12px", color: "var(--text-3)" }}>
          Sprzedaż · Projekt · Finanse · Progi alarmowe zgodne z frameworkiem COO/CFO
          {` · wygenerowano ${new Date(data.generatedAt).toLocaleString("pl-PL")}`}
        </p>
      </div>
      <AnalyticsDashboard data={data} />
    </div>
  );
}
