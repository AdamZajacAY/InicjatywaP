"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import type { SystemRole } from "@/lib/types";
import ThemeToggle from "@/components/ThemeToggle";
import { NAV as NAV_DICT, ROLE_LABEL as ROLE_LABEL_DICT } from "@/constants/dictionary";

const NAV = [
  { href: "/dashboard",   label: NAV_DICT.dashboard,  roles: ["BOARD_OWNER","COO","PROJECT_COORDINATOR","QUALITY_CONTROLLER","BD_LEADER","ARCHITECT"] },
  { href: "/projects",    label: NAV_DICT.projects,   roles: ["BOARD_OWNER","COO","PROJECT_COORDINATOR"] },
  { href: "/tickets",     label: NAV_DICT.tickets,    roles: ["BOARD_OWNER","COO","PROJECT_COORDINATOR","QUALITY_CONTROLLER","ARCHITECT"] },
  { href: "/sprints",     label: "Cykle",             roles: ["BOARD_OWNER","COO","PROJECT_COORDINATOR","ARCHITECT","QUALITY_CONTROLLER"] },
  { href: "/crm",         label: "CRM",               roles: ["BOARD_OWNER","COO","BD_LEADER"] },
  { href: "/finances",    label: "Czas & Finanse",    roles: ["BOARD_OWNER","COO","PROJECT_COORDINATOR","ARCHITECT"] },
  { href: "/gantt",       label: "Harmonogram",       roles: ["BOARD_OWNER","COO","PROJECT_COORDINATOR"] },
  { href: "/capacity",    label: "Obciążenie",        roles: ["BOARD_OWNER","COO","PROJECT_COORDINATOR"] },
  { href: "/analytics",  label: "Raport KPI",        roles: ["BOARD_OWNER","COO"] },
];

const ADMIN_NAV = [
  { href: "/admin/users", label: "Pracownicy", roles: ["BOARD_OWNER","COO"] },
  { href: "/admin/teams", label: "Zespoły",    roles: ["BOARD_OWNER","COO"] },
];

const ROLE_LABEL = ROLE_LABEL_DICT as Record<SystemRole, string>;

export default function Sidebar({ role, userName }: { role: SystemRole; userName: string }) {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === "/dashboard") return pathname === href;
    return pathname.startsWith(href);
  }

  return (
    <aside
      style={{
        width: "240px",
        minWidth: "240px",
        background: "var(--sidebar-bg)",
        display: "flex",
        flexDirection: "column",
        borderRight: "1px solid rgba(255,255,255,0.06)",
      }}
    >
      {/* ── Logo ── */}
      <div style={{ padding: "20px 20px 16px" }}>
        <p style={{ fontSize: "11px", letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--sidebar-muted)", fontWeight: 400, marginBottom: "2px" }}>
          inicjatywa
        </p>
        <p style={{ fontSize: "13px", letterSpacing: "0.04em", color: "var(--sidebar-text)", fontWeight: 300 }}>
          projektowa
        </p>
      </div>

      <div style={{ height: "1px", background: "rgba(255,255,255,0.06)", margin: "0 0 8px" }} />

      {/* ── Quick search hint ── */}
      <button
        onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true }))}
        style={{
          margin: "0 10px 8px",
          padding: "6px 10px",
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: "5px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          cursor: "pointer",
          color: "var(--sidebar-muted)",
          fontSize: "12px",
          transition: "background 0.12s",
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.08)")}
        onMouseLeave={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.04)")}
      >
        <span>Szukaj…</span>
        <kbd style={{ fontSize: "10px", opacity: 0.6 }}>⌘K</kbd>
      </button>

      {/* ── Main nav ── */}
      <nav style={{ flex: 1, padding: "0 8px", overflowY: "auto" }}>
        <NavSection items={NAV.filter((i) => i.roles.includes(role))} pathname={pathname} isActive={isActive} />

        {/* Admin section */}
        {["BOARD_OWNER", "COO"].includes(role) && (
          <>
            <div style={{ height: "1px", background: "rgba(255,255,255,0.06)", margin: "8px 4px" }} />
            <p style={{ fontSize: "10px", letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--sidebar-muted)", padding: "8px 8px 4px", opacity: 0.7 }}>
              Admin
            </p>
            <NavSection items={ADMIN_NAV} pathname={pathname} isActive={isActive} />
          </>
        )}
      </nav>

      {/* ── Footer ── */}
      <div style={{ padding: "12px 12px 16px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <div style={{ marginBottom: "10px" }}>
          <p style={{ fontSize: "13px", fontWeight: 500, color: "var(--sidebar-text)", lineHeight: 1.3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {userName}
          </p>
          <p style={{ fontSize: "11px", color: "var(--sidebar-muted)", marginTop: "1px" }}>
            {ROLE_LABEL[role]}
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <ThemeToggle />
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            style={{ fontSize: "11px", color: "var(--sidebar-muted)", background: "none", border: "none", cursor: "pointer", padding: 0, transition: "color 0.12s" }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "var(--sidebar-text)")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "var(--sidebar-muted)")}
          >
            Wyloguj
          </button>
        </div>
      </div>
    </aside>
  );
}

function NavSection({ items, pathname, isActive }: {
  items: typeof NAV;
  pathname: string;
  isActive: (href: string) => boolean;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
      {items.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            style={{
              display: "flex",
              alignItems: "center",
              padding: "6px 10px",
              borderRadius: "5px",
              fontSize: "13px",
              fontWeight: active ? 500 : 400,
              color: active ? "var(--sidebar-active-text)" : "var(--sidebar-muted)",
              background: active ? "rgba(255,255,255,0.08)" : "transparent",
              borderLeft: active ? "2px solid var(--sidebar-active-border)" : "2px solid transparent",
              textDecoration: "none",
              transition: "background 0.1s, color 0.1s",
              letterSpacing: "-0.003em",
            }}
            onMouseEnter={(e) => {
              if (!active) {
                (e.currentTarget as HTMLElement).style.background = "var(--sidebar-hover-bg)";
                (e.currentTarget as HTMLElement).style.color = "var(--sidebar-text)";
              }
            }}
            onMouseLeave={(e) => {
              if (!active) {
                (e.currentTarget as HTMLElement).style.background = "transparent";
                (e.currentTarget as HTMLElement).style.color = "var(--sidebar-muted)";
              }
            }}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
