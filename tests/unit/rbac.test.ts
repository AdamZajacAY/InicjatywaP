import { describe, it, expect } from "vitest";
import { canAccess, hasRole } from "@/lib/rbac";
import type { SystemRole } from "@/lib/types";

describe("canAccess", () => {
  it("BOARD_OWNER can access all modules", () => {
    const modules = ["crm", "finances", "projects", "tickets", "calendar", "dashboard"] as const;
    for (const m of modules) {
      expect(canAccess("BOARD_OWNER" as SystemRole, m)).toBe(true);
    }
  });

  it("BD_LEADER can access crm only", () => {
    expect(canAccess("BD_LEADER" as SystemRole, "crm")).toBe(true);
    expect(canAccess("BD_LEADER" as SystemRole, "finances")).toBe(false);
    expect(canAccess("BD_LEADER" as SystemRole, "projects")).toBe(false);
  });

  it("ARCHITECT cannot access finances", () => {
    expect(canAccess("ARCHITECT" as SystemRole, "finances")).toBe(false);
  });

  it("QUALITY_CONTROLLER can access tickets", () => {
    expect(canAccess("QUALITY_CONTROLLER" as SystemRole, "tickets")).toBe(true);
  });

  it("QUALITY_CONTROLLER cannot access crm", () => {
    expect(canAccess("QUALITY_CONTROLLER" as SystemRole, "crm")).toBe(false);
  });

  it("PROJECT_COORDINATOR can access projects", () => {
    expect(canAccess("PROJECT_COORDINATOR" as SystemRole, "projects")).toBe(true);
  });
});

describe("hasRole", () => {
  it("BOARD_OWNER has all roles", () => {
    expect(hasRole("BOARD_OWNER" as SystemRole, "COO" as SystemRole)).toBe(true);
    expect(hasRole("BOARD_OWNER" as SystemRole, "ARCHITECT" as SystemRole)).toBe(true);
  });

  it("ARCHITECT does not have PROJECT_COORDINATOR", () => {
    expect(hasRole("ARCHITECT" as SystemRole, "PROJECT_COORDINATOR" as SystemRole)).toBe(false);
  });
});
