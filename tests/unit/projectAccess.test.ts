import { describe, it, expect } from "vitest";
import { canViewProject, canEditProject, canDeleteProject, projectScopeWhere } from "@/lib/projectAccess";
import type { SystemRole } from "@/lib/types";

const ME = "user-me";
const OTHER = "user-other";
const r = (x: string) => x as SystemRole;

describe("canEditProject", () => {
  const project = { coordinatorId: OTHER, leadArchitectId: ME };

  it("lead architect can edit a project created by someone else", () => {
    expect(canEditProject(r("ARCHITECT"), ME, project)).toBe(true);
    expect(canEditProject(r("PROJECT_COORDINATOR"), ME, project)).toBe(true);
  });

  it("coordinator can edit their own project", () => {
    expect(canEditProject(r("PROJECT_COORDINATOR"), ME, { coordinatorId: ME, leadArchitectId: null })).toBe(true);
  });

  it("coordinator cannot edit a project they neither coordinate nor lead", () => {
    expect(canEditProject(r("PROJECT_COORDINATOR"), ME, { coordinatorId: OTHER, leadArchitectId: OTHER })).toBe(false);
  });

  it("architect without a role on the project cannot edit it", () => {
    expect(canEditProject(r("ARCHITECT"), ME, { coordinatorId: OTHER, leadArchitectId: OTHER })).toBe(false);
  });

  it("board and COO can edit any project", () => {
    const foreign = { coordinatorId: OTHER, leadArchitectId: OTHER };
    expect(canEditProject(r("BOARD_OWNER"), ME, foreign)).toBe(true);
    expect(canEditProject(r("COO"), ME, foreign)).toBe(true);
  });

  it("quality controller is read-only", () => {
    expect(canEditProject(r("QUALITY_CONTROLLER"), ME, { coordinatorId: ME, leadArchitectId: ME })).toBe(false);
  });
});

describe("canViewProject", () => {
  const foreign = { coordinatorId: OTHER, leadArchitectId: OTHER };

  it("architect assigned to a ticket can open the project card", () => {
    expect(canViewProject(r("ARCHITECT"), ME, foreign, { isAssignedToTicket: true })).toBe(true);
  });

  it("architect with no link to the project cannot", () => {
    expect(canViewProject(r("ARCHITECT"), ME, foreign, { isAssignedToTicket: false })).toBe(false);
  });

  it("lead architect can view without any ticket assignment", () => {
    expect(canViewProject(r("ARCHITECT"), ME, { coordinatorId: OTHER, leadArchitectId: ME })).toBe(true);
  });

  it("BD_LEADER has no access to PMO", () => {
    expect(canViewProject(r("BD_LEADER"), ME, foreign, { isAssignedToTicket: true })).toBe(false);
  });

  it("quality controller sees a project only while it has something to review", () => {
    expect(canViewProject(r("QUALITY_CONTROLLER"), ME, foreign, { hasTicketAwaitingReview: true })).toBe(true);
    expect(canViewProject(r("QUALITY_CONTROLLER"), ME, foreign, { hasTicketAwaitingReview: false })).toBe(false);
    expect(canViewProject(r("QUALITY_CONTROLLER"), ME, foreign)).toBe(false);
  });

  it("board members are not gated by any project context", () => {
    expect(canViewProject(r("BOARD_OWNER"), ME, foreign)).toBe(true);
    expect(canViewProject(r("COO"), ME, foreign)).toBe(true);
  });
});

describe("canDeleteProject", () => {
  it("is restricted to board and COO", () => {
    expect(canDeleteProject(r("BOARD_OWNER"))).toBe(true);
    expect(canDeleteProject(r("COO"))).toBe(true);
    expect(canDeleteProject(r("PROJECT_COORDINATOR"))).toBe(false);
    expect(canDeleteProject(r("ARCHITECT"))).toBe(false);
  });
});

describe("projectScopeWhere", () => {
  it("does not filter for board members", () => {
    expect(projectScopeWhere(r("BOARD_OWNER"), ME)).toEqual({});
  });

  it("matches coordinated OR lead-architected projects for a coordinator", () => {
    expect(projectScopeWhere(r("PROJECT_COORDINATOR"), ME)).toEqual({
      OR: [{ coordinatorId: ME }, { leadArchitectId: ME }],
    });
  });

  it("matches lead-architected OR assigned projects for an architect", () => {
    expect(projectScopeWhere(r("ARCHITECT"), ME)).toEqual({
      OR: [
        { leadArchitectId: ME },
        { tickets: { some: { assignees: { some: { userId: ME } } } } },
      ],
    });
  });

  it("matches nothing for BD_LEADER", () => {
    expect(projectScopeWhere(r("BD_LEADER"), ME)).toEqual({ id: { in: [] } });
  });

  it("limits quality control to projects awaiting client review", () => {
    expect(projectScopeWhere(r("QUALITY_CONTROLLER"), ME)).toEqual({
      tickets: { some: { status: "CLIENT_REVIEW" } },
    });
  });
});
