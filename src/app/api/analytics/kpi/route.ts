/**
 * GET /api/analytics/kpi
 * REST endpoint — deleguje do kpiService.
 * Używany przez zewnętrzne narzędzia / future integrations.
 * Dostęp: BOARD_OWNER, COO
 */
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { computeKpi } from "@/server/services/kpiService";
import type { SystemRole } from "@/lib/types";

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user.systemRole as SystemRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const data = await computeKpi();
  return NextResponse.json(data);
}
