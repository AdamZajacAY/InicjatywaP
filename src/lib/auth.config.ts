import type { NextAuthConfig } from "next-auth";

export const authConfig: NextAuthConfig = {
  // Aplikacja stoi za proxy (Render), które kończy TLS i przekazuje X-Forwarded-*.
  // Bez tego NextAuth v5 odrzuca żądania jako UntrustedHost.
  trustHost: true,
  pages: { signIn: "/login" },
  session: { strategy: "jwt" },
  providers: [],
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isPublic = nextUrl.pathname.startsWith("/login");
      if (isPublic) return true;
      return isLoggedIn;
    },
    jwt({ token, user }) {
      if (user) token.systemRole = (user as { systemRole: string }).systemRole;
      return token;
    },
    session({ session, token }) {
      if (session.user && token.systemRole) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (session.user as any).systemRole = token.systemRole;
      }
      return session;
    },
  },
};
