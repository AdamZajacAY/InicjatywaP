import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/rbac";
import { projectScopeWhere } from "@/lib/projectAccess";
import { checkRateLimit } from "@/lib/rateLimit";
import type { SystemRole } from "@/lib/types";

export async function GET(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Rate limit: 30 search requests per minute per user
  const searchLimit = checkRateLimit(`search:${session.user.id}`, { limit: 30, windowMs: 60_000 });
  if (!searchLimit.allowed) {
    return NextResponse.json({ error: "Zbyt wiele zapytań. Poczekaj chwilę." }, { status: 429 });
  }

  const role = session.user.systemRole as SystemRole;
  const { searchParams } = new URL(req.url);
  const raw = searchParams.get("q")?.trim() ?? "";

  // Validate + sanitize: reject empty, too short, too long, or suspicious patterns
  if (raw.length < 2 || raw.length > 100) return NextResponse.json([]);
  // Strip potential injection chars (Prisma uses parameterized queries, but defense in depth)
  const q = raw.replace(/[<>"';\\]/g, "");

  const results: { type: string; id: string; label: string; sub?: string; href: string }[] = [];

  // Projects
  if (canAccess(role, "projects")) {
    const projects = await prisma.project.findMany({
      // AND z zakresem roli — architekt/koordynator wyszukuje tylko swoje projekty
      where: {
        AND: [
          projectScopeWhere(role, session.user.id),
          { OR: [{ id: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }] },
        ],
      },
      select: { id: true, name: true, status: true },
      take: 5,
    });
    results.push(...projects.map((p) => ({ type: "project", id: p.id, label: p.name, sub: p.id, href: `/projects/${p.id}` })));
  }

  // Tickets
  if (canAccess(role, "tickets")) {
    const where = role === "ARCHITECT"
      ? { assignees: { some: { userId: session.user.id } }, OR: [{ id: { contains: q, mode: "insensitive" as const } }, { title: { contains: q, mode: "insensitive" as const } }] }
      : { OR: [{ id: { contains: q, mode: "insensitive" as const } }, { title: { contains: q, mode: "insensitive" as const } }] };
    const tickets = await prisma.ticket.findMany({
      where,
      select: { id: true, title: true, project: { select: { name: true } } },
      take: 5,
    });
    results.push(...tickets.map((t) => ({ type: "ticket", id: t.id, label: t.title, sub: `${t.id} · ${t.project.name}`, href: `/tickets/${t.id}` })));
  }

  // Leads (CRM)
  if (canAccess(role, "crm")) {
    const leads = await prisma.lead.findMany({
      where: { OR: [{ id: { contains: q, mode: "insensitive" } }, { title: { contains: q, mode: "insensitive" } }] },
      select: { id: true, title: true, company: { select: { name: true } } },
      take: 4,
    });
    results.push(...leads.map((l) => ({ type: "lead", id: l.id, label: l.title, sub: l.company.name, href: `/crm` })));
  }

  // Users (admin only)
  if (["BOARD_OWNER", "COO"].includes(role)) {
    const users = await prisma.user.findMany({
      where: { deletedAt: null, OR: [{ fullName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] },
      select: { id: true, fullName: true, systemRole: true, email: true },
      take: 3,
    });
    results.push(...users.map((u) => ({ type: "user", id: u.id, label: u.fullName, sub: u.email, href: `/admin/users` })));
  }

  return NextResponse.json(results.slice(0, 12));
}
