"use client";

import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
  }

  return (
    <button
      onClick={toggle}
      style={{
        fontSize: "11px",
        color: "var(--sidebar-muted)",
        background: "none",
        border: "none",
        cursor: "pointer",
        padding: 0,
        display: "flex",
        alignItems: "center",
        gap: "5px",
        transition: "color 0.12s",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.color = "var(--sidebar-text)")}
      onMouseLeave={(e) => (e.currentTarget.style.color = "var(--sidebar-muted)")}
      title={dark ? "Tryb jasny" : "Tryb ciemny"}
    >
      {dark ? "○" : "◑"}
    </button>
  );
}
