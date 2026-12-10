import { describe, it, expect } from "vitest";
import {
  leadCreateSchema, ticketCreateSchema, ticketUpdateSchema, timeLogCreateSchema,
  projectCreateSchema, projectUpdateSchema, projectPhaseCreateSchema,
  sprintCreateSchema, sprintUpdateSchema,
} from "@/server/validators/schemas";

describe("leadCreateSchema", () => {
  const valid = { title: "Osiedle Wola — koncepcja", companyId: "claaaaaaaaaaaaaaaaaaaaaaa" };

  it("accepts valid lead", () => {
    expect(leadCreateSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects title shorter than 2 chars", () => {
    expect(leadCreateSchema.safeParse({ ...valid, title: "X" }).success).toBe(false);
  });

  it("rejects negative estimatedValuePln", () => {
    expect(leadCreateSchema.safeParse({ ...valid, estimatedValuePln: -100 }).success).toBe(false);
  });

  it("rejects probability over 100", () => {
    expect(leadCreateSchema.safeParse({ ...valid, winProbabilityPercent: 150 }).success).toBe(false);
  });
});

describe("timeLogCreateSchema", () => {
  const valid = { projectId: "IP-2026-001", loggedHours: 2 };

  it("accepts valid timelog", () => {
    expect(timeLogCreateSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects hours over 24", () => {
    expect(timeLogCreateSchema.safeParse({ ...valid, loggedHours: 25 }).success).toBe(false);
  });

  it("rejects zero hours", () => {
    expect(timeLogCreateSchema.safeParse({ ...valid, loggedHours: 0 }).success).toBe(false);
  });

  it("rejects negative hours", () => {
    expect(timeLogCreateSchema.safeParse({ ...valid, loggedHours: -1 }).success).toBe(false);
  });

  it("accepts quarter-hour increments", () => {
    expect(timeLogCreateSchema.safeParse({ ...valid, loggedHours: 1.75 }).success).toBe(true);
  });

  it("rejects non-quarter increments", () => {
    expect(timeLogCreateSchema.safeParse({ ...valid, loggedHours: 1.1 }).success).toBe(false);
  });
});

describe("projectCreateSchema", () => {
  const valid = { name: "Biurowiec Wola", coordinatorId: "claaaaaaaaaaaaaaaaaaaaaaa" };

  it("accepts valid project", () => {
    expect(projectCreateSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects deadline before startDate", () => {
    const r = projectCreateSchema.safeParse({ ...valid, startDate: "2026-06-01", deadline: "2026-05-01" });
    expect(r.success).toBe(false);
  });

  it("rejects hoursBudgetLimit = 0", () => {
    expect(projectCreateSchema.safeParse({ ...valid, hoursBudgetLimit: 0 }).success).toBe(false);
  });
});

describe("ticketCreateSchema", () => {
  const valid = { title: "Rzuty kondygnacji", projectId: "IP-2026-001" };

  it("accepts minimal ticket", () => {
    expect(ticketCreateSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects negative estimatedHours", () => {
    expect(ticketCreateSchema.safeParse({ ...valid, estimatedHours: -1 }).success).toBe(false);
  });

  it("rejects invalid priority", () => {
    expect(ticketCreateSchema.safeParse({ ...valid, priority: "URGENT" }).success).toBe(false);
  });
});

describe("projectUpdateSchema", () => {
  it("accepts a partial update", () => {
    expect(projectUpdateSchema.safeParse({ name: "Nowa nazwa" }).success).toBe(true);
  });

  it("allows clearing a date with null", () => {
    const parsed = projectUpdateSchema.safeParse({ startDate: null });
    expect(parsed.success).toBe(true);
    expect(parsed.success && "startDate" in parsed.data).toBe(true);
  });

  it("rejects a malformed date instead of passing it to Prisma", () => {
    expect(projectUpdateSchema.safeParse({ startDate: "wczoraj" }).success).toBe(false);
  });

  it("rejects an unknown project status", () => {
    expect(projectUpdateSchema.safeParse({ status: "WARRANTY" }).success).toBe(false);
  });

  it("rejects an unknown phase", () => {
    expect(projectUpdateSchema.safeParse({ currentPhase: "DEMOLITION" }).success).toBe(false);
  });

  it("rejects a deadline earlier than the start date", () => {
    expect(projectUpdateSchema.safeParse({ startDate: "2026-05-10", deadline: "2026-05-01" }).success).toBe(false);
  });
});

describe("projectCreateSchema — currentPhase", () => {
  const valid = { name: "Osiedle Wola", coordinatorId: "claaaaaaaaaaaaaaaaaaaaaaa" };

  it("accepts every phase of the ProjectPhaseType enum", () => {
    for (const phase of ["CONCEPT", "BUILDING_PERMIT_DESIGN", "EXECUTIVE_DESIGN", "AUTHOR_SUPERVISION"]) {
      expect(projectCreateSchema.safeParse({ ...valid, currentPhase: phase }).success).toBe(true);
    }
  });
});

describe("sprintCreateSchema", () => {
  const valid = { name: "Analiza chłonności", projectId: "IP-2026-092", startDate: "2026-03-02", endDate: "2026-03-13" };

  it("accepts a project stage", () => {
    expect(sprintCreateSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects an end date before the start date", () => {
    expect(sprintCreateSchema.safeParse({ ...valid, endDate: "2026-02-01" }).success).toBe(false);
  });

  it("rejects a name shorter than 2 chars", () => {
    expect(sprintCreateSchema.safeParse({ ...valid, name: "X" }).success).toBe(false);
  });
});

describe("sprintUpdateSchema", () => {
  it("accepts every status of the 8-stage cycle", () => {
    for (const status of ["PLANNED", "ACTIVE", "INTERNAL_REVIEW", "CLIENT_REVIEW", "REVISIONS", "APPROVED", "CLOSED", "SUSPENDED"]) {
      expect(sprintUpdateSchema.safeParse({ status }).success).toBe(true);
    }
  });

  it("accepts a rename with new dates", () => {
    const parsed = sprintUpdateSchema.safeParse({ name: "  Etap II a - Architektura ", startDate: "2026-03-02", endDate: "2026-04-30" });
    expect(parsed.success && parsed.data.name).toBe("Etap II a - Architektura");
  });

  it("rejects a name that is blank after trimming", () => {
    expect(sprintUpdateSchema.safeParse({ name: "   " }).success).toBe(false);
  });

  it("rejects an end date before the start date", () => {
    expect(sprintUpdateSchema.safeParse({ startDate: "2026-04-30", endDate: "2026-03-02" }).success).toBe(false);
  });
});

describe("projectPhaseCreateSchema", () => {
  it("defaults hoursPlanned to 0", () => {
    const parsed = projectPhaseCreateSchema.safeParse({ phase: "EXECUTIVE_DESIGN" });
    expect(parsed.success && parsed.data.hoursPlanned).toBe(0);
  });

  it("rejects an unknown phase", () => {
    expect(projectPhaseCreateSchema.safeParse({ phase: "NOT_A_PHASE" }).success).toBe(false);
  });
});

describe("ticketUpdateSchema", () => {
  it("carries assignees and dependencies so slide-over edits are not dropped", () => {
    const parsed = ticketUpdateSchema.safeParse({
      title: "Rzut parteru",
      assigneeIds: ["claaaaaaaaaaaaaaaaaaaaaaa"],
      blockedByIds: ["IP-2026-092-T001"],
    });
    expect(parsed.success && parsed.data.assigneeIds).toEqual(["claaaaaaaaaaaaaaaaaaaaaaa"]);
    expect(parsed.success && parsed.data.blockedByIds).toEqual(["IP-2026-092-T001"]);
  });
});
