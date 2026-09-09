"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";

type SearchResult = {
  type: "project" | "ticket" | "lead" | "user";
  id: string;
  label: string;
  sub?: string;
  href: string;
};

const TYPE_ICON: Record<SearchResult["type"], string> = {
  project: "📁",
  ticket:  "✓",
  lead:    "🎯",
  user:    "👤",
};

const TYPE_LABEL: Record<SearchResult["type"], string> = {
  project: "Projekt",
  ticket:  "Zadanie",
  lead:    "Szansa",
  user:    "Pracownik",
};

export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selected, setSelected] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Keyboard shortcut ⌘K / Ctrl+K
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery("");
      setResults([]);
      setSelected(0);
    }
  }, [open]);

  const search = useCallback(async (q: string) => {
    if (q.length < 2) { setResults([]); return; }
    setLoading(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      if (res.ok) setResults(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  function handleInput(e: React.ChangeEvent<HTMLInputElement>) {
    const q = e.target.value;
    setQuery(q);
    setSelected(0);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => void search(q), 250);
  }

  function navigate(href: string) {
    setOpen(false);
    router.push(href);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setSelected((s) => Math.min(s + 1, results.length - 1)); }
    if (e.key === "ArrowUp")   { e.preventDefault(); setSelected((s) => Math.max(s - 1, 0)); }
    if (e.key === "Enter" && results[selected]) navigate(results[selected].href);
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]"
      style={{ background: "rgba(0,0,0,0.5)" }}
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg rounded-xl overflow-hidden shadow-2xl"
        style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Szybkie wyszukiwanie"
      >
        {/* Input */}
        <div className="flex items-center gap-3 px-4 py-3" style={{ borderBottom: "1px solid var(--border)" }}>
          <span style={{ color: "var(--text-3)", fontSize: "1rem" }}>⌘</span>
          <input
            ref={inputRef}
            value={query}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            placeholder="Szukaj projektów, zadań, szans, pracowników…"
            className="flex-1 outline-none text-sm bg-transparent"
            style={{ color: "var(--text-1)" }}
            aria-autocomplete="list"
            aria-controls="cmd-results"
            role="combobox"
            aria-expanded={results.length > 0}
          />
          {loading && <span className="text-xs" style={{ color: "var(--text-3)" }}>…</span>}
          <kbd className="text-xs px-1.5 py-0.5 rounded" style={{ background: "var(--surface-2)", color: "var(--text-3)" }}>Esc</kbd>
        </div>

        {/* Results */}
        <div id="cmd-results" role="listbox" className="max-h-80 overflow-y-auto">
          {results.length === 0 && query.length >= 2 && !loading && (
            <p className="px-4 py-6 text-sm text-center" style={{ color: "var(--text-3)" }}>
              Brak wyników dla „{query}"
            </p>
          )}
          {results.length === 0 && query.length < 2 && (
            <div className="px-4 py-5 space-y-1.5">
              {[
                { label: "Przejdź do Projektów", href: "/projects" },
                { label: "Przejdź do Zadań (Kanban)", href: "/tickets" },
                { label: "Otwórz CRM", href: "/crm" },
                { label: "Zaloguj godziny", href: "/finances" },
              ].map((item) => (
                <button key={item.href} onClick={() => navigate(item.href)}
                  className="w-full text-left px-3 py-2 rounded-md text-sm transition-colors hover:opacity-80"
                  style={{ color: "var(--text-2)", background: "var(--surface-2)" }}>
                  {item.label}
                </button>
              ))}
            </div>
          )}
          {results.map((r, i) => (
            <div
              key={r.id}
              role="option"
              aria-selected={i === selected}
              className="flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors"
              style={{ background: i === selected ? "var(--s-inprog)" : "transparent" }}
              onClick={() => navigate(r.href)}
              onMouseEnter={() => setSelected(i)}
            >
              <span className="text-base">{TYPE_ICON[r.type]}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate" style={{ color: i === selected ? "var(--s-inprog-fg)" : "var(--text-1)" }}>
                  {r.label}
                </p>
                {r.sub && <p className="text-xs truncate" style={{ color: i === selected ? "var(--s-inprog-fg)" : "var(--text-3)", opacity: 0.8 }}>{r.sub}</p>}
              </div>
              <span className="text-xs shrink-0" style={{ color: i === selected ? "var(--s-inprog-fg)" : "var(--text-3)" }}>
                {TYPE_LABEL[r.type]}
              </span>
            </div>
          ))}
        </div>

        {/* Footer hint */}
        <div className="px-4 py-2 flex items-center gap-3" style={{ borderTop: "1px solid var(--border)" }}>
          {[["↑↓", "Nawigacja"], ["Enter", "Otwórz"], ["Esc", "Zamknij"]].map(([key, desc]) => (
            <span key={key} className="flex items-center gap-1 text-xs" style={{ color: "var(--text-3)" }}>
              <kbd style={{ background: "var(--surface-2)", padding: "0 4px", borderRadius: "3px" }}>{key}</kbd>
              {desc}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
