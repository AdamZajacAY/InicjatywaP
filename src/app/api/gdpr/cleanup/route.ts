/**
 * GDPR Art. 5 — Ograniczenie przechowywania danych (storage limitation)
 * Usuwa:
 *   - AuditLogi starsze niż 2 lata (730 dni)
 *   - Wygasłe sesje
 * Wywoływane przez cron (Supabase Edge Function / Vercel Cron / external scheduler).
 * Zabezpieczone CRON_SECRET — nie wymaga sesji użytkownika.
 */
import { NextResponse } from "next/server";
import { runRetentionCleanup } from "@/server/services/audit";

export async function POST(req: Request) {
  const cronSecret = req.headers.get("x-cron-secret");
  if (!process.env.CRON_SECRET || cronSecret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await runRetentionCleanup(730); // 2 lata

  return NextResponse.json({
    success: true,
    deleted: result,
    ranAt: new Date().toISOString(),
  });
}

// Allow GET for health check (no cleanup, just status)
export async function GET(req: Request) {
  const cronSecret = req.headers.get("x-cron-secret");
  if (!process.env.CRON_SECRET || cronSecret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ status: "ok", endpoint: "gdpr/cleanup" });
}
