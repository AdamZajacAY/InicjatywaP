import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/rbac";
import type { SystemRole } from "@/lib/types";

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: { content?: string; relatedLeadId?: string; relatedProjectId?: string; relatedTicketId?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const { content, relatedLeadId, relatedProjectId, relatedTicketId } = body;

  if (!content?.trim()) {
    return NextResponse.json({ error: "Treść notatki jest wymagana" }, { status: 400 });
  }
  if (!relatedLeadId && !relatedProjectId && !relatedTicketId) {
    return NextResponse.json({ error: "Notatka musi być powiązana z leadem, projektem lub zadaniem" }, { status: 400 });
  }

  const role = session.user.systemRole as SystemRole;

  // RBAC: check access based on what the note is attached to
  if (relatedLeadId && !canAccess(role, "crm")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (relatedProjectId && !canAccess(role, "projects") && !canAccess(role, "tickets")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (relatedTicketId && !canAccess(role, "tickets")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Existence checks — prevent dangling references
  if (relatedLeadId) {
    const lead = await prisma.lead.findUnique({ where: { id: relatedLeadId }, select: { id: true } });
    if (!lead) return NextResponse.json({ error: "Lead nie istnieje" }, { status: 404 });
  }
  if (relatedProjectId) {
    const project = await prisma.project.findUnique({ where: { id: relatedProjectId }, select: { id: true } });
    if (!project) return NextResponse.json({ error: "Projekt nie istnieje" }, { status: 404 });
  }
  if (relatedTicketId) {
    const ticket = await prisma.ticket.findUnique({ where: { id: relatedTicketId }, select: { id: true } });
    if (!ticket) return NextResponse.json({ error: "Zadanie nie istnieje" }, { status: 404 });
  }

  const note = await prisma.note.create({
    data: {
      content: content.trim(),
      authorId: session.user.id,
      relatedLeadId: relatedLeadId || null,
      relatedProjectId: relatedProjectId || null,
      relatedTicketId: relatedTicketId || null,
      attachments: [],
    },
    include: { author: { select: { id: true, fullName: true } } },
  });

  return NextResponse.json(note, { status: 201 });
}
