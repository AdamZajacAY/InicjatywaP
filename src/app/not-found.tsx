import Link from "next/link";

export default function NotFound() {
  return (
    <div style={{
      minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
      background: "var(--bg)", color: "var(--text-1)", padding: "2rem",
    }}>
      <div style={{ textAlign: "center", maxWidth: 400 }}>
        <p style={{ fontSize: "4rem", fontWeight: 700, color: "var(--text-3)", marginBottom: "0.5rem" }}>404</p>
        <h1 style={{ fontSize: "1.25rem", fontWeight: 600, marginBottom: "0.5rem" }}>
          Strona nie istnieje
        </h1>
        <p style={{ color: "var(--text-3)", fontSize: "0.875rem", marginBottom: "1.5rem" }}>
          Szukany zasób nie został znaleziony lub nie masz do niego dostępu.
        </p>
        <Link href="/dashboard"
          style={{
            display: "inline-block", background: "var(--accent)", color: "#fff",
            padding: "0.5rem 1.25rem", borderRadius: "0.5rem",
            textDecoration: "none", fontSize: "0.875rem", fontWeight: 500,
          }}>
          Wróć do dashboardu
        </Link>
      </div>
    </div>
  );
}
