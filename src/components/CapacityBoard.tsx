"use client";

import { useRouter } from "next/navigation";

const DAY_PL = ["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Niedz"];

type DayData = {
  date: string;
  hours: number;
  capacity: number;
  status: "available" | "optimal" | "overloaded";
  tickets: { id: string; title: string; estimatedHours: number; projectName: string }[];
};

type UserRow = {
  id: string;
  fullName: string;
  systemRole: string;
  dailyCapacityHours: number;
  days: DayData[];
};

function CapacityBar({ day }: { day: DayData }) {
  const pct = Math.min(100, (day.hours / day.capacity) * 100);

  const barColor =
    day.status === "overloaded" ? "var(--s-blocked-fg)" :
    day.status === "optimal"    ? "var(--s-verify-fg)" :
                                  "var(--s-done-fg)";

  const bgColor =
    day.status === "overloaded" ? "var(--s-blocked)" :
    day.status === "optimal"    ? "var(--s-verify)" :
                                  "var(--s-done)";

  return (
    <div className="group relative">
      <div
        className="rounded-md p-2 transition-all cursor-default"
        style={{ background: bgColor, border: "1px solid var(--border)", minHeight: "56px" }}
      >
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-medium" style={{ color: barColor }}>
            {day.hours.toFixed(1)} h
          </span>
          {day.status === "overloaded" && (
            <span className="text-xs" style={{ color: barColor }}>!</span>
          )}
        </div>
        {/* Progress bar */}
        <div className="w-full rounded-full h-1" style={{ background: "var(--border)" }}>
          <div
            className="h-1 rounded-full transition-all"
            style={{ width: `${pct}%`, background: barColor }}
          />
        </div>
        <p className="text-xs mt-1" style={{ color: barColor, opacity: 0.7 }}>
          {day.capacity} h max
        </p>
      </div>

      {/* Tooltip */}
      {day.tickets.length > 0 && (
        <div
          className="absolute left-0 top-full mt-1 z-10 w-56 rounded-lg p-3 shadow-lg hidden group-hover:block"
          style={{ background: "var(--surface)", border: "1px solid var(--border-2)" }}
        >
          {day.tickets.map((t) => (
            <div key={t.id} className="py-1.5" style={{ borderBottom: "1px solid var(--border)" }}>
              <p className="text-xs font-medium" style={{ color: "var(--text-1)" }}>{t.title}</p>
              <p className="text-xs" style={{ color: "var(--text-3)" }}>
                {t.projectName} · {t.estimatedHours.toFixed(1)} h
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CapacityBoard({
  grid, weekDays, currentWeek,
}: {
  grid: UserRow[];
  weekDays: string[];
  currentWeek: string;
}) {
  const router = useRouter();

  function prevWeek() {
    const d = new Date(currentWeek);
    d.setDate(d.getDate() - 7);
    router.push(`/capacity?week=${d.toISOString().split("T")[0]}`);
  }

  function nextWeek() {
    const d = new Date(currentWeek);
    d.setDate(d.getDate() + 7);
    router.push(`/capacity?week=${d.toISOString().split("T")[0]}`);
  }

  function today() {
    router.push("/capacity");
  }

  const weekLabel = (() => {
    const start = new Date(currentWeek);
    const end = new Date(currentWeek);
    end.setDate(start.getDate() + 6);
    return `${start.toLocaleDateString("pl-PL", { day: "numeric", month: "long" })} – ${end.toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" })}`;
  })();

  const todayStr = new Date().toISOString().split("T")[0];

  return (
    <div>
      {/* Week navigation */}
      <div className="flex items-center gap-3 mb-5">
        <button onClick={prevWeek} className="ip-btn-ghost px-3 py-1.5 text-xs">← Poprzedni</button>
        <button onClick={today} className="ip-btn-ghost px-3 py-1.5 text-xs">Dziś</button>
        <button onClick={nextWeek} className="ip-btn-ghost px-3 py-1.5 text-xs">Następny →</button>
        <span className="text-sm ml-2" style={{ color: "var(--text-2)" }}>{weekLabel}</span>
      </div>

      {grid.length === 0 && (
        <div className="ip-surface p-10 text-center">
          <p className="text-sm" style={{ color: "var(--text-3)" }}>Brak pracowników do wyświetlenia.</p>
        </div>
      )}

      {/* Grid */}
      <div className="ip-surface overflow-hidden">
        {/* Header row */}
        <div
          className="grid"
          style={{
            gridTemplateColumns: "180px repeat(7, 1fr)",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <div className="px-4 py-3">
            <p className="ip-label">Pracownik</p>
          </div>
          {weekDays.map((date, i) => {
            const isToday = date === todayStr;
            const isWeekend = i >= 5;
            return (
              <div
                key={date}
                className="px-2 py-3 text-center"
                style={{
                  background: isToday ? "var(--s-inprog)" : isWeekend ? "var(--surface-2)" : undefined,
                  borderLeft: "1px solid var(--border)",
                }}
              >
                <p className="text-xs font-medium" style={{ color: isToday ? "var(--s-inprog-fg)" : "var(--text-2)" }}>
                  {DAY_PL[i]}
                </p>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>
                  {new Date(date).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}
                </p>
              </div>
            );
          })}
        </div>

        {/* User rows */}
        {grid.map((user, ui) => (
          <div
            key={user.id}
            className="grid"
            style={{
              gridTemplateColumns: "180px repeat(7, 1fr)",
              borderBottom: ui < grid.length - 1 ? "1px solid var(--border)" : undefined,
            }}
          >
            {/* Name cell */}
            <div className="px-4 py-3 flex flex-col justify-center">
              <p className="text-sm font-medium" style={{ color: "var(--text-1)" }}>{user.fullName}</p>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>
                {user.dailyCapacityHours}h/dzień
              </p>
            </div>

            {/* Day cells */}
            {user.days.map((day, di) => {
              const isWeekend = di >= 5;
              return (
                <div
                  key={day.date}
                  className="px-2 py-2"
                  style={{
                    borderLeft: "1px solid var(--border)",
                    background: isWeekend ? "var(--surface-2)" : undefined,
                  }}
                >
                  {!isWeekend ? (
                    <CapacityBar day={day} />
                  ) : (
                    <div className="h-14 flex items-center justify-center">
                      <span className="text-xs" style={{ color: "var(--text-3)", opacity: 0.4 }}>—</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-5 mt-4">
        {[
          { label: "Dostępny (< 5h)",    bg: "--s-done",    fg: "--s-done-fg" },
          { label: "Optymalny (5–6,5h)", bg: "--s-verify",  fg: "--s-verify-fg" },
          { label: "Przeciążony (> 6,5h)",bg: "--s-blocked", fg: "--s-blocked-fg" },
        ].map((l) => (
          <div key={l.label} className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm" style={{ background: `var(${l.bg})`, border: "1px solid var(--border)" }} />
            <span className="text-xs" style={{ color: "var(--text-3)" }}>{l.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
