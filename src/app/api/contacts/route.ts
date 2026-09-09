import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/rbac";
import { validateName, validatePhone, validateEmail, ValidationErrors } from "@/lib/validators";
import type { SystemRole } from "@/lib/types";

export async function GET(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccess(session.user.systemRole as SystemRole, "crm")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const companyId = searchParams.get("companyId");
  const page      = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const take      = 100;
  const skip      = (page - 1) * take;

  const [contacts, total] = await Promise.all([
    prisma.contact.findMany({
      where: { ...(companyId ? { companyId } : {}), deletedAt: null },
      include: { company: { select: { id: true, name: true } } },
      orderBy: { fullName: "asc" },
      take,
      skip,
    }),
    prisma.contact.count({ where: { ...(companyId ? { companyId } : {}), deletedAt: null } }),
  ]);

  return NextResponse.json({ data: contacts, total, page, pages: Math.ceil(total / take) });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccess(session.user.systemRole as SystemRole, "crm")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { fullName, position, phone, email, companyId, gdprConsent } = body;

  if (!fullName || !companyId) {
    return NextResponse.json({ error: "Wymagane: fullName, companyId" }, { status: 400 });
  }

  // Validation: fullName — only Polish letters, spaces, hyphens
  if (!validateName(fullName)) {
    return NextResponse.json({ error: ValidationErrors.name }, { status: 422 });
  }

  // Validation: phone (optional but if provided must match Polish format)
  if (phone && !validatePhone(phone)) {
    return NextResponse.json({ error: ValidationErrors.phone }, { status: 422 });
  }

  // Validation: email (optional but if provided must be valid)
  if (email && !validateEmail(email)) {
    return NextResponse.json({ error: ValidationErrors.email }, { status: 422 });
  }

  const consentGranted = gdprConsent === true;
  const contact = await prisma.contact.create({
    data: {
      fullName:      fullName.trim(),
      position:      position?.trim() || "",
      phone:         phone?.trim() || null,
      email:         email?.trim() || null,
      companyId,
      gdprConsent:   consentGranted,
      gdprConsentAt: consentGranted ? new Date() : null,
    },
    include: { company: { select: { id: true, name: true } } },
  });

  return NextResponse.json(contact, { status: 201 });
}
