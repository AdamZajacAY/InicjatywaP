import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";

const MONTHS_PL = [
  "Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec",
  "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień",
];

const MONTH_SHORT = [
  "Sty", "Lut", "Mar", "Kwi", "Maj", "Cze",
  "Lip", "Sie", "Wrz", "Paź", "Lis", "Gru",
];

export default async function SprintsPage() {
  await auth();

  const sprints = await prisma.sprint.findMany({
    where: { year: 2026, projectId: null },
    orderBy: { weekNumber: "asc" },
    include: {
      _count: { select: { tickets: true } },
    },
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const currentSprint = sprints.find(
    (s) => new Date(s.startDate) <= today && today <= new Date(s.endDate)
  );

  // Group by month (by startDate month)
  const byMonth = new Map<number, typeof sprints>();
  for (const sprint of sprints) {
    const month = new Date(sprint.startDate).getMonth();
    if (!byMonth.has(month)) byMonth.set(month, []);
    byMonth.get(month)!.push(sprint);
  }

  const totalTickets = sprints.reduce((s, sp) => s + sp._count.tickets, 0);

  return (
    <div className="p-8 max-w-5xl">
      <div className="mb-8">
        <p className="ip-label mb-1">PMO</p>
        <h1 className="text-2xl font-medium" style={{ color: "var(--text-1)" }}>
          Cykle robocze — 2026
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--text-3)" }}>
          {sprints.length} tygodniowych sprintów · {totalTickets} przypisanych zadań · 5 dni roboczych / sprint
        </p>
        {currentSprint && (
          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium"
            style={{ background: "var(--s-inprog)", color: "var(--s-inprog-fg)" }}>
            <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: "var(--s-inprog-fg)" }} />
            Aktualny: {currentSprint.name}
          </div>
        )}
      </div>

      {/* Monthly sections */}
      <div className="space-y-8">
        {Array.from(byMonth.entries()).map(([month, monthSprints]) => (
          <section key={month}>
            <p className="ip-label mb-3">{MONTHS_PL[month]}</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {monthSprints.map((sprint) => {
                const start = new Date(sprint.startDate);
                const end = new Date(sprint.endDate);
                const isCurrent = sprint.id === currentSprint?.id;
                const isPast = end < today;
                const isFuture = start > today;

                return (
                  <Link
                    key={sprint.id}
                    href={`/sprints/${sprint.id}`}
                    className="rounded-xl p-4 transition-all block hover:opacity-80 cursor-pointer"
                    style={{
                      border: "1px solid var(--border)",
                      background: isCurrent
                        ? "var(--s-inprog)"
                        : isPast
                        ? "var(--surface-2)"
                        : "var(--surface)",
                      opacity: isPast && !isCurrent ? 0.6 : 1,
                    }}
                  >
                    {/* Sprint number */}
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className="text-xs font-mono font-bold"
                        style={{ color: isCurrent ? "var(--s-inprog-fg)" : "var(--text-3)" }}
                      >
                        W{String(sprint.weekNumber).padStart(2, "0")}
                      </span>
                      {isCurrent && (
                        <span
                          className="text-xs px-1.5 py-0.5 rounded font-medium"
                          style={{ background: "var(--s-inprog-fg)", color: "var(--s-inprog)" }}
                        >
                          Teraz
                        </span>
                      )}
                      {sprint._count.tickets > 0 && !isCurrent && (
                        <span className="text-xs" style={{ color: "var(--text-3)" }}>
                          {sprint._count.tickets} zadań
                        </span>
                      )}
                    </div>

                    {/* Date range */}
                    <p
                      className="text-sm font-medium leading-tight"
                      style={{ color: isCurrent ? "var(--s-inprog-fg)" : "var(--text-1)" }}
                    >
                      {start.getDate()} {MONTH_SHORT[start.getMonth()]}
                      {" "}–{" "}
                      {end.getDate()} {MONTH_SHORT[end.getMonth()]}
                    </p>

                    {/* Day indicators (Mon-Fri) */}
                    <div className="flex gap-1 mt-2.5">
                      {["Pn", "Wt", "Śr", "Cz", "Pt"].map((day, i) => {
                        const d = new Date(start);
                        d.setDate(start.getDate() + i);
                        const isToday = d.toDateString() === today.toDateString();
                        return (
                          <div
                            key={i}
                            className="flex-1 h-1.5 rounded-full"
                            title={`${day} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`}
                            style={{
                              background: isToday
                                ? "var(--s-inprog-fg)"
                                : isCurrent
                                ? "var(--s-inprog-fg)"
                                : isPast
                                ? "var(--border-2)"
                                : "var(--border)",
                              opacity: isToday ? 1 : isCurrent ? 0.5 : 1,
                            }}
                          />
                        );
                      })}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-5 mt-8 pt-6" style={{ borderTop: "1px solid var(--border)" }}>
        {[
          { label: "Aktualny", bg: "--s-inprog" },
          { label: "Przyszły",  bg: "--surface" },
          { label: "Miniony",   bg: "--surface-2" },
        ].map((l) => (
          <div key={l.label} className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm" style={{ background: `var(${l.bg})`, border: "1px solid var(--border)" }} />
            <span className="text-xs" style={{ color: "var(--text-3)" }}>{l.label}</span>
          </div>
        ))}
        <p className="text-xs ml-auto" style={{ color: "var(--text-3)" }}>
          Każdy sprint = 5 dni roboczych (Pn–Pt)
        </p>
      </div>
    </div>
  );
}
