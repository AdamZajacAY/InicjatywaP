import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdmin, resolveTeamUserIds } from "@/lib/admin";
import type { SystemRole } from "@/lib/types";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.systemRole as SystemRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const { name, userIds, leaderId } = body;

  if (userIds !== undefined && (!Array.isArray(userIds) || userIds.length === 0)) {
    return NextResponse.json({ error: "Zespół musi mieć co najmniej jednego członka." }, { status: 400 });
  }

  // Validate leaderId role if changing
  if (leaderId) {
    const leader = await prisma.user.findUnique({ where: { id: leaderId }, select: { systemRole: true, fullName: true } });
    if (!leader) return NextResponse.json({ error: "Lider nie istnieje." }, { status: 404 });
    if (!["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(leader.systemRole)) {
      return NextResponse.json({
        error: `${leader.fullName} nie ma roli Koordynatora. Zmień rolę w panelu Pracownicy.`,
      }, { status: 422 });
    }
  }

  // Fix 2 (teams): validate userIds before atomic deleteMany+create
  if (userIds) {
    const existingUsers = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true },
    });
    const existingIds = new Set(existingUsers.map((u) => u.id));
    const invalid = (userIds as string[]).filter((uid) => !existingIds.has(uid));
    if (invalid.length > 0) {
      return NextResponse.json({
        error: `Nieprawidłowe ID pracowników: ${invalid.join(", ")}.`,
      }, { status: 400 });
    }
  }

  let team;
  try {
    team = await prisma.team.update({
      where: { id },
      data: {
        ...(name && { name: name.trim() }),
        ...(leaderId && { leaderId }),
        ...(userIds && {
          members: {
            deleteMany: {},
            create: userIds.map((userId: string) => ({ userId })),
          },
        }),
      },
      include: {
        members: { include: { user: { select: { id: true, fullName: true, systemRole: true } } } },
        _count: { select: { projects: true } },
      },
    });
  } catch (err: unknown) {
    const code = (err as { code?: string }).code;
    if (code === "P2025") return NextResponse.json({ error: "Zespół nie istnieje." }, { status: 404 });
    throw err;
  }

  return NextResponse.json(team);
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.systemRole as SystemRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  // Jeśli body zawiera projectId → odpinamy projekt od zespołu (nie usuwamy zespołu)
  let body: { projectId?: string } = {};
  try { body = await req.json(); } catch { /* brak body = usuń cały zespół */ }

  if (body.projectId) {
    await prisma.projectTeam.deleteMany({
      where: { teamId: id, projectId: body.projectId },
    });
    return NextResponse.json({ success: true, action: "unassigned" });
  }

  // Brak projectId → usuń cały zespół (z blokadą gdy są przypisania)
  const [projectCount, memberCount] = await Promise.all([
    prisma.projectTeam.count({ where: { teamId: id } }),
    prisma.teamMember.count({ where: { teamId: id } }),
  ]);

  if (projectCount > 0) {
    return NextResponse.json({
      error: `Ten zespół jest przypisany do ${projectCount} projekt${projectCount === 1 ? "u" : "ów"} i ma ${memberCount} członk${memberCount === 1 ? "a" : "ów"}. Najpierw usuń przypisanie z projektów.`,
    }, { status: 409 });
  }

  await prisma.team.delete({ where: { id } });
  return NextResponse.json({ success: true, action: "deleted" });
}

/** POST /api/admin/teams/[id]/assign-to-project — assigns team to a project */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.systemRole as SystemRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: teamId } = await params;
  const { projectId } = await req.json();

  if (!projectId) return NextResponse.json({ error: "projectId wymagany" }, { status: 400 });

  // Link team to project
  await prisma.projectTeam.upsert({
    where: { projectId_teamId: { projectId, teamId } },
    create: { projectId, teamId },
    update: {},
  });

  // Auto-assign all team members to project tickets assignee pool
  const userIds = await resolveTeamUserIds([teamId]);
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, name: true },
  });

  return NextResponse.json({ success: true, assignedUsers: userIds.length, project });
}
