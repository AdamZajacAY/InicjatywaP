import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/admin";
import type { SystemRole } from "@/lib/types";

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.systemRole as SystemRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const teams = await prisma.team.findMany({
    include: {
      members: { include: { user: { select: { id: true, fullName: true, systemRole: true } } } },
      _count: { select: { projects: true } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json(teams);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.systemRole as SystemRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { name, userIds, leaderId } = body;

  if (!name?.trim()) return NextResponse.json({ error: "Nazwa zespołu jest wymagana." }, { status: 400 });
  if (!leaderId) return NextResponse.json({ error: "Lider Zespołu jest wymagany." }, { status: 400 });
  if (!Array.isArray(userIds) || userIds.length === 0) {
    return NextResponse.json({ error: "Zespół musi mieć co najmniej jednego członka." }, { status: 400 });
  }

  // Validate leader has PROJECT_COORDINATOR role or higher
  const leader = await prisma.user.findUnique({ where: { id: leaderId }, select: { id: true, systemRole: true, fullName: true } });
  if (!leader) return NextResponse.json({ error: "Lider nie istnieje." }, { status: 404 });
  if (!["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(leader.systemRole)) {
    return NextResponse.json({
      error: `${leader.fullName} nie ma roli Koordynatora Projektu. Lider zespołu musi mieć rolę PROJECT_COORDINATOR lub wyższą.`,
    }, { status: 422 });
  }

  // Fix 2: validate all userIds exist before creating FK relations
  const existingUsers = await prisma.user.findMany({
    where: { id: { in: userIds }, deletedAt: null },
    select: { id: true },
  });
  const existingIds = new Set(existingUsers.map((u) => u.id));
  const invalid = (userIds as string[]).filter((id) => !existingIds.has(id));
  if (invalid.length > 0) {
    return NextResponse.json({
      error: `Nieprawidłowe ID pracowników: ${invalid.join(", ")}. Sprawdź listę i spróbuj ponownie.`,
    }, { status: 400 });
  }

  const team = await prisma.team.create({
    data: {
      name: name.trim(),
      leaderId,
      members: { create: userIds.map((userId: string) => ({ userId })) },
    },
    include: {
      members: { include: { user: { select: { id: true, fullName: true, systemRole: true } } } },
    },
  });

  return NextResponse.json(team, { status: 201 });
}
