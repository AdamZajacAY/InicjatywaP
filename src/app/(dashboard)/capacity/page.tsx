import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TicketStatus } from "@/lib/types";
import CapacityBoard from "@/components/CapacityBoard";

function getMondayOfWeek(offset = 0): Date {
  const now = new Date();
  const day = now.getDay(); // 0=Sun, 1=Mon …
  const diff = (day === 0 ? -6 : 1 - day) + offset * 7;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diff);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

export default async function CapacityPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  await auth();
  const sp = await searchParams;

  const monday = sp.week ? new Date(sp.week) : getMondayOfWeek();
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  // Pobierz wszystkich aktywnych pracowników (architekci + PM)
  const users = await prisma.user.findMany({
    where: {
      isActive: true,
      systemRole: { in: ["ARCHITECT", "PROJECT_COORDINATOR", "COO", "BOARD_OWNER"] },
    },
    select: { id: true, fullName: true, systemRole: true, dailyCapacityHours: true },
    orderBy: { fullName: "asc" },
  });

  // Pobierz tickety z scheduledDate w tym tygodniu
  const tickets = await prisma.ticket.findMany({
    where: {
      scheduledDate: { gte: monday, lte: sunday },
      status: { notIn: [TicketStatus.APPROVED, TicketStatus.CANCELLED] },
    },
    include: {
      assignees: { select: { userId: true } },
      project: { select: { id: true, name: true } },
    },
    orderBy: { scheduledDate: "asc" },
  });

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d.toISOString().split("T")[0];
  });

  // Fix 5: Build Map<date, Map<userId, tickets[]>> once — O(n) instead of O(n × users × days)
  const ticketMap = new Map<string, Map<string, typeof tickets>>();
  for (const ticket of tickets) {
    if (!ticket.scheduledDate) continue;
    const date = new Date(ticket.scheduledDate).toISOString().split("T")[0];
    for (const { userId } of ticket.assignees) {
      if (!ticketMap.has(date)) ticketMap.set(date, new Map());
      const byUser = ticketMap.get(date)!;
      if (!byUser.has(userId)) byUser.set(userId, []);
      byUser.get(userId)!.push(ticket);
    }
  }

  const grid = users.map((user) => ({
    ...user,
    days: weekDays.map((date) => {
      const dayTickets = ticketMap.get(date)?.get(user.id) ?? [];
      const hours = dayTickets.reduce((s, t) => s + (t.estimatedHours ?? 0), 0);
      const status = (hours < 5 ? "available" : hours <= user.dailyCapacityHours ? "optimal" : "overloaded") as "available" | "optimal" | "overloaded";
      return {
        date,
        hours,
        capacity: user.dailyCapacityHours,
        status,
        tickets: dayTickets.map((t) => ({
          id: t.id,
          title: t.title,
          estimatedHours: t.estimatedHours ?? 0,
          projectName: t.project.name,
        })),
      };
    }),
  }));

  const weekStr = monday.toISOString().split("T")[0];

  return (
    <div className="p-8">
      <div className="mb-6">
        <p className="ip-label mb-1">Zespół</p>
        <h1 className="text-2xl font-medium" style={{ color: "var(--text-1)" }}>Dostępność Dzienna</h1>
        <p className="text-sm mt-1" style={{ color: "var(--text-3)" }}>
          Limit dzienny: 6,5 h efektywnej pracy · poniżej 5h — dostępny · 5–6,5h — optymalny · powyżej 6,5h — przeciążony
        </p>
      </div>
      <CapacityBoard grid={grid} weekDays={weekDays} currentWeek={weekStr} />
    </div>
  );
}
