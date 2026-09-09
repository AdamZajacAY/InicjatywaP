import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import CommandPalette from "@/components/CommandPalette";
import type { SystemRole } from "@/lib/types";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) redirect("/login");

  return (
    <div style={{ display: "flex", height: "100vh", background: "var(--bg)" }}>
      <Sidebar role={session.user.systemRole as SystemRole} userName={session.user.name} />

      {/* Main content with top bar */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* Top bar — white, subtle shadow, breadcrumb area */}
        <div style={{
          height: "48px",
          background: "var(--surface)",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          padding: "0 24px",
          flexShrink: 0,
          boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
          gap: "12px",
        }}>
          <span style={{ fontSize: "12px", color: "var(--text-3)", letterSpacing: "0.01em" }}>
            inicjatywa projektowa
          </span>
          <span style={{ fontSize: "12px", color: "var(--border-2)" }}>·</span>
          <span style={{ fontSize: "12px", color: "var(--text-2)" }} id="breadcrumb-slot">
            {/* Breadcrumb filled by pages via data attribute */}
          </span>
        </div>

        <main style={{ flex: 1, overflowY: "auto" }}>
          {children}
        </main>
      </div>

      <CommandPalette />
    </div>
  );
}
