// Enum VALUE exports — use in Prisma where clauses (notIn/in filters)
// Prisma 7 TypeScript-first requires enum objects at runtime, not plain strings.
export {
  SystemRole,
  CompanyType,
  CompanyStatus,
  ClientStatus,
  CompanySegment,
  CompanySubjectType,
  ContactProjectRole,
  DecisionLevel,
  ContactAttitude,
  LeadStatus,
  ForecastType,
  ProcurementMode,
  ProjectStatus,
  RagStatus,
  ProjectPhaseType,
  SprintStatus,
  TicketStatus,
  TicketPriority,
  AdminDecisionType,
  AdminDecisionStatus,
} from "../../generated/prisma/enums";

// Model types
export type {
  User,
  Session,
  Company,
  Contact,
  Lead,
  Project,
  Sprint,
  Ticket,
  TicketAssignee,
  TicketDependency,
  Note,
  TimeLog,
} from "../../generated/prisma/client";
