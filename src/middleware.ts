import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const { auth } = NextAuth(authConfig);

// Zgrubny filtr na poziomie trasy. Dostęp do konkretnego projektu rozstrzyga
// `projectAccess` po stronie strony/API — tutaj chodzi tylko o to, by rola,
// która ma cokolwiek do zobaczenia w module, nie była odbijana na /dashboard.
// ARCHITECT i QUALITY_CONTROLLER muszą wejść na /projects: architekt prowadzący
// odpowiada za swój projekt, a wcześniej nie mógł otworzyć nawet jego karty.
const MODULE_ROUTES: Record<string, string[]> = {
  "/crm":      ["BOARD_OWNER", "COO", "BD_LEADER"],
  "/finances": ["BOARD_OWNER", "COO"],
  "/projects": ["BOARD_OWNER", "COO", "PROJECT_COORDINATOR", "ARCHITECT", "QUALITY_CONTROLLER"],
};

export default auth((req: NextRequest & { auth: { user?: { systemRole?: string } } | null }) => {
  const { nextUrl } = req;
  const session = req.auth;

  if (!session) return NextResponse.next();

  const role = session.user?.systemRole;
  for (const [prefix, allowed] of Object.entries(MODULE_ROUTES)) {
    if (nextUrl.pathname.startsWith(prefix) && role && !allowed.includes(role)) {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|login).*)"],
};
