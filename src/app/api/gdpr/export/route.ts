/**
 * GDPR Art. 20 — Prawo do przenoszenia danych
 * Eksportuje wszystkie dane osobowe zalogowanego użytkownika.
 * Dostępne dla samego użytkownika lub BOARD_OWNER/COO.
 */
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { SystemRole } from "@/lib/types";

export async function GET(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const requestedUserId  = searchParams.get("userId");
  const role             = session.user.systemRole as SystemRole;

  // Determine whose data to export
  let targetUserId: string;
  if (requestedUserId && ["BOARD_OWNER", "COO"].includes(role)) {
    targetUserId = requestedUserId;
  } else {
    targetUserId = session.user.id; // own data
  }

  const [user, timeLogs, notes, assignments] = await Promise.all([
    prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true, fullName: true, email: true, systemRole: true,
        dailyCapacityHours: true, isActive: true, createdAt: true, updatedAt: true,
        // hourlyCostRatePln intentionally excluded (financial sensitive)
      },
    }),
    prisma.timeLog.findMany({
      where: { userId: targetUserId },
      select: {
        id: true, loggedHours: true, dateLogged: true, description: true, createdAt: true,
        project: { select: { id: true, name: true } },
        ticket:  { select: { id: true, title: true } },
      },
      orderBy: { dateLogged: "desc" },
    }),
    prisma.note.findMany({
      where: { authorId: targetUserId },
      select: {
        id: true, content: true, createdAt: true,
        relatedLeadId: true, relatedProjectId: true, relatedTicketId: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.ticketAssignee.findMany({
      where: { userId: targetUserId },
      select: {
        ticket: { select: { id: true, title: true, status: true, projectId: true } },
        assignedAt: true,
      },
    }),
  ]);

  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const exportPayload = {
    exportedAt: new Date().toISOString(),
    exportedBy: session.user.id,
    gdprNote:   "Eksport danych osobowych zgodnie z RODO Art. 20 (prawo do przenoszenia danych).",
    user,
    timeLogs: timeLogs.map((l) => ({
      ...l,
      dateLogged: l.dateLogged.toISOString(),
      createdAt:  l.createdAt.toISOString(),
    })),
    notes: notes.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() })),
    ticketAssignments: assignments.map((a) => ({
      ...a.ticket,
      assignedAt: a.assignedAt.toISOString(),
    })),
  };

  return new Response(JSON.stringify(exportPayload, null, 2), {
    headers: {
      "Content-Type":        "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="gdpr-export-${targetUserId}-${Date.now()}.json"`,
    },
  });
}
