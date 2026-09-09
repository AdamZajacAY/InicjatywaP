import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProjectStatus } from "@/lib/types";
import GanttChart from "@/components/GanttChart";

export default async function GanttPage() {
  await auth();

  const projects = await prisma.project.findMany({
    where: {
      status: { notIn: [ProjectStatus.CLOSED_COMPLETED] },
      startDate: { not: null },
    },
    include: {
      coordinator: { select: { fullName: true } },
      tickets: {
        where: { deadline: { not: null } },
        select: { id: true, title: true, status: true, deadline: true, estimatedHours: true },
        orderBy: { deadline: "asc" },
      },
    },
    orderBy: { startDate: "asc" },
  });

  // Serialize dates for client component
  const serialized = projects.map((p) => ({
    id: p.id,
    name: p.name,
    status: p.status,
    startDate: p.startDate!.toISOString(),
    deadline: p.deadline?.toISOString() ?? null,
    coordinator: p.coordinator.fullName,
    tickets: p.tickets.map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      deadline: t.deadline!.toISOString(),
    })),
  }));

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100">Harmonogram Gantta</h1>
        <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">
          Portfolio aktywnych projektów · {serialized.length} projektów z datami
        </p>
      </div>

      {serialized.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl p-12 text-center text-gray-400 dark:text-slate-500">
          Brak projektów z ustawionymi datami. Dodaj datę rozpoczęcia w szczegółach projektu.
        </div>
      ) : (
        <GanttChart projects={serialized} />
      )}
    </div>
  );
}
