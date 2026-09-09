import type { SystemRole } from "@/lib/types";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      systemRole: SystemRole;
    };
  }

  interface User {
    systemRole: SystemRole;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    systemRole: SystemRole;
  }
}
