"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

const STATUS_COLOR: Record<string, string> = {
  PLANNING:  "#94a3b8",
  ACTIVE:    "#3b82f6",
  ON_HOLD:   "#f59e0b",
  COMPLETED: "#22c55e",
  WARRANTY:  "#a855f7",
};

const TICKET_STATUS_COLOR: Record<string, string> = {
  TODO: "#cbd5e1", IN_PROGRESS: "#60a5fa", REVIEW: "#c084fc",
  VERIFY: "#fb923c", BLOCKED: "#f87171", STOPPED: "#94a3b8", DONE: "#4ade80",
};

const MONTHS_PL = ["Sty", "Lut", "Mar", "Kwi", "Maj", "Cze", "Lip", "Sie", "Wrz", "Paź", "Lis", "Gru"];

type GanttTicket = { id: string; title: string; status: string; deadline: string };
type GanttProject = {
  id: string; name: string; status: string; startDate: string;
  deadline: string | null; coordinator: string; tickets: GanttTicket[];
};

const ROW_H = 52;
const LABEL_W = 220;
const HEADER_H = 48;
const TICK_H = 20;
const BAR_H = 24;
const BAR_Y_OFFSET = (ROW_H - BAR_H) / 2;
const DAY_MS = 86_400_000;

export default function GanttChart({ projects }: { projects: GanttProject[] }) {
  const router = useRouter();
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [showTickets, setShowTickets] = useState(true);

  const { rangeStart, rangeEnd, totalDays, months } = useMemo(() => {
    const starts = projects.map((p) => new Date(p.startDate).getTime());
    const ends = projects.flatMap((p) => [
      p.deadline ? new Date(p.deadline).getTime() : null,
      ...p.tickets.map((t) => new Date(t.deadline).getTime()),
    ]).filter(Boolean) as number[];

    const minTs = Math.min(...starts);
    const maxTs = Math.max(...ends, minTs + 30 * DAY_MS);

    // Snap to month boundaries
    const start = new Date(minTs);
    start.setDate(1); start.setHours(0, 0, 0, 0);
    const end = new Date(maxTs);
    end.setMonth(end.getMonth() + 1); end.setDate(1); end.setHours(0, 0, 0, 0);

    const totalDays = (end.getTime() - start.getTime()) / DAY_MS;

    // Build month headers
    const months: { label: string; x: number; width: number }[] = [];
    const cur = new Date(start);
    while (cur < end) {
      const monthStart = cur.getTime();
      cur.setMonth(cur.getMonth() + 1);
      const monthEnd = Math.min(cur.getTime(), end.getTime());
      const x = ((monthStart - start.getTime()) / DAY_MS / totalDays) * 100;
      const width = ((monthEnd - monthStart) / DAY_MS / totalDays) * 100;
      months.push({ label: `${MONTHS_PL[new Date(monthStart).getMonth()]} ${new Date(monthStart).getFullYear()}`, x, width });
    }

    return { rangeStart: start.getTime(), rangeEnd: end.getTime(), totalDays, months };
  }, [projects]);

  function toX(dateStr: string): number {
    return ((new Date(dateStr).getTime() - rangeStart) / DAY_MS / totalDays) * 100;
  }

  function toW(startStr: string, endStr: string): number {
    const w = ((new Date(endStr).getTime() - new Date(startStr).getTime()) / DAY_MS / totalDays) * 100;
    return Math.max(w, 0.3); // minimum visible width
  }

  const todayX = ((Date.now() - rangeStart) / DAY_MS / totalDays) * 100;
  const chartRows = projects;

  // Calculate total SVG height
  const totalH = HEADER_H + chartRows.reduce((sum, p) => {
    const ticketCount = showTickets ? p.tickets.length : 0;
    return sum + ROW_H + ticketCount * TICK_H;
  }, 0);

  let currentY = HEADER_H;

  return (
    <div className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl overflow-hidden">
      {/* Controls */}
      <div className="flex items-center gap-4 px-5 py-3 border-b border-gray-200 dark:border-slate-700">
        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-slate-400 cursor-pointer">
          <input type="checkbox" checked={showTickets} onChange={(e) => setShowTickets(e.target.checked)}
            className="accent-blue-600" />
          Pokaż zadania
        </label>
        <div className="flex items-center gap-3 ml-auto text-xs text-gray-400 dark:text-slate-500">
          {Object.entries(STATUS_COLOR).map(([s, c]) => (
            <span key={s} className="flex items-center gap-1">
              <span className="w-3 h-3 rounded-sm inline-block" style={{ background: c }} />
              {s === "PLANNING" ? "Planowanie" : s === "ACTIVE" ? "Aktywny" : s === "ON_HOLD" ? "Wstrzymany" : s === "COMPLETED" ? "Zakończony" : "Gwarancja"}
            </span>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <div style={{ minWidth: "900px" }}>
          <div className="flex">
            {/* Label column header */}
            <div style={{ width: LABEL_W, minWidth: LABEL_W }}
              className="border-r border-gray-200 dark:border-slate-700 px-4 flex items-end pb-2 shrink-0">
              <span className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Projekt</span>
            </div>

            {/* Timeline header */}
            <div className="flex-1 relative" style={{ height: HEADER_H }}>
              <svg width="100%" height={HEADER_H}>
                {months.map((m, i) => (
                  <g key={i}>
                    <line x1={`${m.x}%`} y1="0" x2={`${m.x}%`} y2={HEADER_H}
                      stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" />
                    <text x={`${m.x + m.width / 2}%`} y={HEADER_H - 8}
                      textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.5">
                      {m.label}
                    </text>
                  </g>
                ))}
                {todayX >= 0 && todayX <= 100 && (
                  <line x1={`${todayX}%`} y1="0" x2={`${todayX}%`} y2={HEADER_H}
                    stroke="#ef4444" strokeWidth="2" />
                )}
              </svg>
            </div>
          </div>

          {/* Rows */}
          {chartRows.map((project) => {
            const rowY = currentY;
            const ticketCount = showTickets ? project.tickets.length : 0;
            currentY += ROW_H + ticketCount * TICK_H;
            const rowH = ROW_H + ticketCount * TICK_H;
            const isHovered = hoverId === project.id;

            return (
              <div key={project.id} className="flex border-t border-gray-100 dark:border-slate-700">
                {/* Label */}
                <div style={{ width: LABEL_W, minWidth: LABEL_W }}
                  className={`border-r border-gray-200 dark:border-slate-700 px-4 py-3 cursor-pointer shrink-0 transition ${isHovered ? "bg-blue-50 dark:bg-slate-700" : ""}`}
                  onClick={() => router.push(`/projects/${project.id}`)}
                  onMouseEnter={() => setHoverId(project.id)}
                  onMouseLeave={() => setHoverId(null)}
                >
                  <p className="text-xs font-mono text-gray-400 dark:text-slate-500">{project.id}</p>
                  <p className="text-sm font-semibold text-gray-900 dark:text-slate-100 truncate leading-tight">{project.name}</p>
                  <p className="text-xs text-gray-400 dark:text-slate-500 truncate">{project.coordinator}</p>
                </div>

                {/* Bar area */}
                <div className="flex-1 relative"
                  onMouseEnter={() => setHoverId(project.id)}
                  onMouseLeave={() => setHoverId(null)}>
                  <svg width="100%" height={rowH}>
                    {/* Month grid lines */}
                    {months.map((m, i) => (
                      <line key={i} x1={`${m.x}%`} y1="0" x2={`${m.x}%`} y2={rowH}
                        stroke="currentColor" strokeOpacity="0.06" strokeWidth="1" />
                    ))}

                    {/* Today line */}
                    {todayX >= 0 && todayX <= 100 && (
                      <line x1={`${todayX}%`} y1="0" x2={`${todayX}%`} y2={rowH}
                        stroke="#ef4444" strokeWidth="1.5" strokeOpacity="0.6" />
                    )}

                    {/* Project bar */}
                    {project.deadline && (
                      <g
                        className="cursor-pointer"
                        onClick={() => router.push(`/projects/${project.id}`)}
                      >
                        <rect
                          x={`${toX(project.startDate)}%`}
                          y={BAR_Y_OFFSET}
                          width={`${toW(project.startDate, project.deadline)}%`}
                          height={BAR_H}
                          rx="6"
                          fill={STATUS_COLOR[project.status] ?? "#3b82f6"}
                          opacity={isHovered ? 1 : 0.85}
                        />
                        <text
                          x={`${toX(project.startDate) + 0.5}%`}
                          y={BAR_Y_OFFSET + BAR_H / 2 + 4}
                          fontSize="11"
                          fill="white"
                          fontWeight="500"
                        >
                          {project.name.length > 30 ? project.name.slice(0, 30) + "…" : project.name}
                        </text>
                      </g>
                    )}

                    {/* Ticket markers */}
                    {showTickets && project.tickets.map((ticket, ti) => {
                      const tx = toX(ticket.deadline);
                      const ty = ROW_H + ti * TICK_H;
                      if (tx < 0 || tx > 100) return null;
                      return (
                        <g key={ticket.id}>
                          <circle
                            cx={`${tx}%`} cy={ty + TICK_H / 2}
                            r="5"
                            fill={TICKET_STATUS_COLOR[ticket.status] ?? "#94a3b8"}
                            opacity="0.9"
                          />
                          <text
                            x={`${tx + 0.5}%`} y={ty + TICK_H / 2 + 4}
                            fontSize="10" fill="currentColor" opacity="0.55"
                          >
                            {ticket.title.length > 35 ? ticket.title.slice(0, 35) + "…" : ticket.title}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            );
          })}

          {/* Today label at bottom */}
          {todayX >= 0 && todayX <= 100 && (
            <div className="flex border-t border-gray-100 dark:border-slate-700">
              <div style={{ width: LABEL_W }} className="shrink-0" />
              <div className="flex-1 relative h-6">
                <div className="absolute text-xs text-red-500 font-medium" style={{ left: `${todayX}%`, transform: "translateX(-50%)" }}>
                  Dziś
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
