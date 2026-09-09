import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { checkRateLimit, AUTH_RATE_LIMITS } from "@/lib/rateLimit";
import { anonymizeIp } from "@/server/services/audit";
import type { SystemRole } from "@/lib/types";

// ── Runtime guard: fail fast if AUTH_SECRET is weak ──────────────────────────
const secret = process.env.AUTH_SECRET;
if (!secret || secret.length < 32) {
  throw new Error(
    "[auth] AUTH_SECRET is missing or too short (minimum 32 characters). " +
    "Generate with: openssl rand -base64 32"
  );
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true, // patrz komentarz w auth.config.ts
  pages: { signIn: "/login" },
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      credentials: {
        email:    { label: "Email",    type: "email" },
        password: { label: "Password", type: "password" },
      },
      // NextAuth v5: authorize receives (credentials, request)
      async authorize(credentials, request) {
        if (!credentials?.email || !credentials?.password) return null;

        const email = (credentials.email as string).toLowerCase().trim();

        // ── Rate limit by IP (reads directly from server-side request) ────────
        const rawIp =
          request?.headers?.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          request?.headers?.get("x-real-ip") ??
          "unknown";
        const ip = anonymizeIp(rawIp); // anonymize before using as cache key

        const ipLimit = checkRateLimit(`auth:ip:${ip}`, AUTH_RATE_LIMITS.perIp);
        if (!ipLimit.allowed) return null;

        // ── Rate limit by email (targeted account attack) ─────────────────────
        const emailLimit = checkRateLimit(`auth:email:${email}`, AUTH_RATE_LIMITS.perEmail);
        if (!emailLimit.allowed) return null;

        const user = await prisma.user.findUnique({
          where: { email, deletedAt: null }, // GDPR: anonymized accounts cannot log in
        });
        if (!user || !user.isActive) return null;

        const valid = await bcrypt.compare(credentials.password as string, user.passwordHash);
        if (!valid) return null;

        return {
          id:         user.id,
          email:      user.email,
          name:       user.fullName,
          systemRole: user.systemRole,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) token.systemRole = (user as { systemRole: SystemRole }).systemRole;
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id         = token.sub;
        session.user.systemRole = token.systemRole as SystemRole;
      }
      return session;
    },
  },
});
