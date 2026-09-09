import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/rbac";
import { validateNip, normalizeNip, ValidationErrors } from "@/lib/validators";
import type { SystemRole } from "@/lib/types";

export async function GET(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccess(session.user.systemRole as SystemRole, "crm")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const take = 100;
  const skip = (page - 1) * take;

  const [companies, total] = await Promise.all([
    prisma.company.findMany({
      include: {
        accountManager: { select: { id: true, fullName: true } },
        _count: { select: { leads: true, contacts: true, projects: true } },
      },
      orderBy: { name: "asc" },
      take,
      skip,
    }),
    prisma.company.count(),
  ]);

  return NextResponse.json({ data: companies, total, page, pages: Math.ceil(total / take) });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccess(session.user.systemRole as SystemRole, "crm")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const { name, companyType, taxId, accountManagerId } = body;

  if (!name?.trim() || !companyType) {
    return NextResponse.json({ error: "Wymagane: name, companyType" }, { status: 400 });
  }

  // NIP validation: strip spaces/dashes, verify 10-digit checksum
  let normalizedNip: string | null = null;
  if (taxId) {
    normalizedNip = normalizeNip(taxId);
    if (!normalizedNip || !validateNip(taxId)) {
      return NextResponse.json({ error: ValidationErrors.nip }, { status: 422 });
    }
  }

  const company = await prisma.company.create({
    data: {
      name: name.trim(),
      companyType,
      taxId: normalizedNip,
      accountManagerId: accountManagerId || null,
    },
  });

  return NextResponse.json(company, { status: 201 });
}
