import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import TicketDetailClient from "@/components/TicketDetailClient";
import type { SystemRole } from "@/lib/types";

export default async function TicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const role = session!.user.systemRole as SystemRole;

  const ticket = await prisma.ticket.findUnique({
    where: { id },
    include: {
      project: { select: { id: true, name: true } },
      sprint: { select: { name: true, startDate: true, endDate: true } },
      assignees: { include: { user: { select: { id: true, fullName: true } } } },
      timeLogs: {
        include: { user: { select: { fullName: true } } },
        orderBy: { dateLogged: "desc" },
        take: 20,
      },
      blockedBy: { include: { blockingTicket: { select: { id: true, title: true, status: true } } } },
      blocks: { include: { blockedTicket: { select: { id: true, title: true, status: true } } } },
      notes: {
        include: { author: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!ticket) notFound();

  const canEdit = ["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(role)
    || (role === "ARCHITECT" && ticket.assignees.some((a) => a.user.id === session!.user.id));

  const serialized = {
    ...ticket,
    estimatedHours: ticket.estimatedHours ?? null,
    deadline: ticket.deadline?.toISOString() ?? null,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    sprint: ticket.sprint ? {
      name: ticket.sprint.name,
      startDate: ticket.sprint.startDate.toISOString(),
      endDate: ticket.sprint.endDate.toISOString(),
    } : null,
    timeLogs: ticket.timeLogs.map((l) => ({
      ...l,
      dateLogged: l.dateLogged.toISOString(),
      createdAt: l.createdAt.toISOString(),
    })),
    notes: ticket.notes.map((n) => ({
      ...n,
      createdAt: n.createdAt.toISOString(),
    })),
  };

  return <TicketDetailClient ticket={serialized} canEdit={canEdit} currentUserId={session!.user.id} />;
}
