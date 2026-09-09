import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import type { SystemRole } from "@/lib/types";
import NewProjectForm from "@/components/NewProjectForm";

export default async function NewProjectPage() {
  const session = await auth();
  const role = session!.user.systemRole as SystemRole;

  if (!["BOARD_OWNER", "COO"].includes(role)) redirect("/projects");

  const [users, companies] = await Promise.all([
    prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, fullName: true, systemRole: true },
      orderBy: { fullName: "asc" },
    }),
    prisma.company.findMany({
      select: { id: true, name: true, companyType: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="p-8 max-w-2xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Nowy projekt</h1>
        <p className="text-sm text-gray-500 mt-1">ID zostanie wygenerowany automatycznie (np. IP-2026-001)</p>
      </div>
      <NewProjectForm users={users} companies={companies} />
    </div>
  );
}
