import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TicketStatus } from "@/lib/types";
import type { SystemRole } from "@/lib/types";

const CAPACITY_MANAGERS: SystemRole[] = ["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"];

export type CapacityResult = {
  userId: string;
  fullName: string;
  date: string;
  scheduledHours: number;
  dailyCapacity: number;
  status: "available" | "optimal" | "overloaded";
  tasks: { id: string; title: string; estimatedHours: number }[];
};

export async function GET(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");

  // Fix 1: RBAC — managers see any user; others only their own data
  const isManager = CAPACITY_MANAGERS.includes(role);
  if (!isManager && userId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const date = searchParams.get("date");   // ISO date string e.g. "2026-06-01"
  const weekStart = searchParams.get("weekStart"); // for week view

  if (!userId) return NextResponse.json({ error: "userId wymagany" }, { status: 400 });

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, fullName: true, dailyCapacityHours: true },
  });
  if (!user) return NextResponse.json({ error: "Użytkownik nie istnieje" }, { status: 404 });

  // Single-day query
  if (date) {
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setHours(23, 59, 59, 999);

    const tasks = await prisma.ticket.findMany({
      where: {
        scheduledDate: { gte: dayStart, lte: dayEnd },
        assignees: { some: { userId } },
        status: { notIn: [TicketStatus.APPROVED, TicketStatus.CANCELLED] },
      },
      select: { id: true, title: true, estimatedHours: true },
    });

    const scheduledHours = tasks.reduce((s, t) => s + (t.estimatedHours ?? 0), 0);
    const capacity = user.dailyCapacityHours;

    const result: CapacityResult = {
      userId,
      fullName: user.fullName,
      date,
      scheduledHours,
      dailyCapacity: capacity,
      status: scheduledHours < 5 ? "available" : scheduledHours <= capacity ? "optimal" : "overloaded",
      tasks: tasks.map((t) => ({ id: t.id, title: t.title, estimatedHours: t.estimatedHours ?? 0 })),
    };

    return NextResponse.json(result);
  }

  // Week view (weekStart = Monday ISO date)
  if (weekStart) {
    const monday = new Date(weekStart);
    monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    const tickets = await prisma.ticket.findMany({
      where: {
        scheduledDate: { gte: monday, lte: sunday },
        assignees: { some: { userId } },
        status: { notIn: [TicketStatus.APPROVED, TicketStatus.CANCELLED] },
      },
      select: { id: true, title: true, estimatedHours: true, scheduledDate: true },
    });

    const days: CapacityResult[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dateStr = d.toISOString().split("T")[0];

      const dayTasks = tickets.filter((t) => {
        if (!t.scheduledDate) return false;
        return new Date(t.scheduledDate).toISOString().split("T")[0] === dateStr;
      });

      const scheduledHours = dayTasks.reduce((s, t) => s + (t.estimatedHours ?? 0), 0);
      const capacity = user.dailyCapacityHours;

      days.push({
        userId,
        fullName: user.fullName,
        date: dateStr,
        scheduledHours,
        dailyCapacity: capacity,
        status: scheduledHours < 5 ? "available" : scheduledHours <= capacity ? "optimal" : "overloaded",
        tasks: dayTasks.map((t) => ({ id: t.id, title: t.title, estimatedHours: t.estimatedHours ?? 0 })),
      });
    }

    return NextResponse.json(days);
  }

  return NextResponse.json({ error: "Podaj date lub weekStart" }, { status: 400 });
}
