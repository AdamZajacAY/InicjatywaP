type Variant = "default" | "good" | "warn" | "bad" | "neutral";

const COLORS: Record<Variant, string> = {
  default: "var(--text-1)",
  good:    "var(--s-done-fg)",
  warn:    "var(--s-verify-fg)",
  bad:     "var(--s-blocked-fg)",
  neutral: "var(--text-3)",
};

interface KpiCardProps {
  label: string;
  value: string;
  sub?: string;
  variant?: Variant;
  description?: string;
  icon?: string;
}

export default function KpiCard({ label, value, sub, variant = "default", description, icon }: KpiCardProps) {
  return (
    <div className="ip-surface" style={{ padding: "16px 20px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
        <span className="ip-label">{label}</span>
        {icon && <span style={{ fontSize: "16px", opacity: 0.35 }}>{icon}</span>}
      </div>
      <p style={{ fontSize: "24px", fontWeight: 600, letterSpacing: "-0.03em", color: COLORS[variant], lineHeight: 1 }}>
        {value}
      </p>
      {sub && <p style={{ fontSize: "11px", color: "var(--text-3)", marginTop: "5px" }}>{sub}</p>}
      {description && (
        <p style={{ fontSize: "11px", color: "var(--text-3)", marginTop: "8px", lineHeight: 1.5, opacity: 0.9 }}>
          {description}
        </p>
      )}
    </div>
  );
}

export function KpiBar({ label, pct, variant = "default", sub }: {
  label: string; pct: number; variant?: Variant; sub?: string;
}) {
  const color = COLORS[variant];
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "5px" }}>
        <span style={{ color: "var(--text-2)" }}>{label}</span>
        <span style={{ color, fontWeight: 500 }}>{pct.toFixed(1)}%{sub ? ` · ${sub}` : ""}</span>
      </div>
      <div style={{ height: "3px", borderRadius: "99px", background: "var(--border)" }}>
        <div style={{
          height: "3px",
          borderRadius: "99px",
          width: `${Math.min(pct, 100)}%`,
          background: color,
          transition: "width 0.4s ease",
        }} />
      </div>
    </div>
  );
}
