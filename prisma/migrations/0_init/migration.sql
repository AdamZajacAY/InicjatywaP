-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "SystemRole" AS ENUM ('BOARD_OWNER', 'COO', 'BD_LEADER', 'PROJECT_COORDINATOR', 'ARCHITECT', 'QUALITY_CONTROLLER');

-- CreateEnum
CREATE TYPE "CompanyType" AS ENUM ('DEVELOPER', 'GENERAL_CONTRACTOR', 'PUBLIC_INSTITUTION', 'SUBCONTRACTOR', 'SUPPLIER');

-- CreateEnum
CREATE TYPE "CompanyStatus" AS ENUM ('PROSPECT', 'ACTIVE');

-- CreateEnum
CREATE TYPE "ClientStatus" AS ENUM ('PROSPEKT', 'AKTYWNY', 'STALY', 'NIEAKTYWNY', 'UTRACONY');

-- CreateEnum
CREATE TYPE "CompanySegment" AS ENUM ('STRATEGICZNY', 'KLUCZOWY', 'STANDARDOWY', 'JEDNORAZOWY');

-- CreateEnum
CREATE TYPE "CompanySubjectType" AS ENUM ('DEVELOPER_PRYWATNY', 'FUNDUSZ_INWESTYCYJNY', 'SAMORZAD', 'ADMINISTRACJA_RZADOWA', 'UCZELNIA', 'PODMIOT_LECZNICZY', 'SPOLKA_SKARBU_PANSTWA', 'KOSCIOL', 'STOWARZYSZENIE', 'INWESTOR_INDYWIDUALNY');

-- CreateEnum
CREATE TYPE "ContactProjectRole" AS ENUM ('INWESTOR', 'WLASCICIEL', 'PELNOMOCNIK_INWESTORA', 'PROJECT_MANAGER_INWESTORA', 'UZYTKOWNIK', 'INSTYTUCJA_FINANSUJACA', 'GENERALNY_WYKONAWCA', 'PODWYKONAWCA', 'INSPEKTOR_NADZORU', 'ORGAN_ADMINISTRACJI', 'ZARZADCA_NIERUCHOMOSCI');

-- CreateEnum
CREATE TYPE "DecisionLevel" AS ENUM ('DECYDENT', 'WPLYW', 'OPINIUJACY', 'WYKONAWCZY', 'INFORMACYJNY');

-- CreateEnum
CREATE TYPE "ContactAttitude" AS ENUM ('PROMOTER', 'NEUTRALNY', 'SCEPTYCZNY', 'BLOKER');

-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('INQUIRY', 'CONTACT_MADE', 'ANALYSIS', 'PRICING', 'OFFER_SENT', 'NEGOTIATION', 'WON', 'LOST', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "ForecastType" AS ENUM ('COMMIT', 'BEST_CASE', 'PIPELINE', 'OMIT');

-- CreateEnum
CREATE TYPE "ProcurementMode" AS ENUM ('BEZPOSREDNIE', 'PRZETARG_NIEOGR', 'PRZETARG_OGRANICZ', 'KONKURS', 'NEGOCJACJE');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('INQUIRY', 'PRICING', 'NEGOTIATION', 'CONTRACTED', 'CONCEPT', 'BUILDING_PERMIT', 'AWAITING_PERMIT', 'EXECUTIVE_DESIGN', 'TENDER', 'CONSTRUCTION', 'ON_HOLD', 'CLOSED_COMPLETED', 'CLOSED_RESIGNED');

-- CreateEnum
CREATE TYPE "RagStatus" AS ENUM ('GREEN', 'AMBER', 'RED');

-- CreateEnum
CREATE TYPE "ProjectPhaseType" AS ENUM ('CONCEPT', 'BUILDING_PERMIT_DESIGN', 'EXECUTIVE_DESIGN', 'AUTHOR_SUPERVISION');

-- CreateEnum
CREATE TYPE "SprintStatus" AS ENUM ('PLANNED', 'ACTIVE', 'INTERNAL_REVIEW', 'CLIENT_REVIEW', 'REVISIONS', 'APPROVED', 'CLOSED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('BACKLOG', 'PLANNED', 'IN_PROGRESS', 'BLOCKED', 'INTERNAL_REVIEW', 'INTERNAL_REVISIONS', 'CLIENT_REVIEW', 'CLIENT_REVISIONS', 'APPROVED', 'ARCHIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AdminDecisionType" AS ENUM ('WZ', 'PNB', 'ZRID', 'OTHER');

-- CreateEnum
CREATE TYPE "AdminDecisionStatus" AS ENUM ('NOT_APPLICABLE', 'PENDING', 'OBTAINED', 'REFUSED', 'APPEAL', 'EXPIRED');

-- CreateEnum
CREATE TYPE "PaymentMilestoneStatus" AS ENUM ('PENDING', 'TO_INVOICE', 'INVOICED', 'PAID', 'OVERDUE');

-- CreateEnum
CREATE TYPE "TicketPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'CRITICAL');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "systemRole" "SystemRole" NOT NULL,
    "hourlyCostRatePln" DECIMAL(10,2),
    "dailyCapacityHours" DOUBLE PRECISION NOT NULL DEFAULT 6.5,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "avatarUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Counter" (
    "scope" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Counter_pkey" PRIMARY KEY ("scope")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "ip" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Company" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "taxId" TEXT,
    "companyType" "CompanyType" NOT NULL,
    "status" "CompanyStatus" NOT NULL DEFAULT 'PROSPECT',
    "clientStatus" "ClientStatus" NOT NULL DEFAULT 'PROSPEKT',
    "segment" "CompanySegment",
    "subjectType" "CompanySubjectType",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "accountManagerId" TEXT,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contact" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "gdprConsent" BOOLEAN NOT NULL DEFAULT false,
    "gdprConsentAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "projectRole" "ContactProjectRole",
    "decisionLevel" "DecisionLevel",
    "attitude" "ContactAttitude",
    "linkedInUrl" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "companyId" TEXT NOT NULL,

    CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "LeadStatus" NOT NULL DEFAULT 'INQUIRY',
    "forecastType" "ForecastType" NOT NULL DEFAULT 'PIPELINE',
    "procurementMode" "ProcurementMode",
    "estimatedValuePln" DECIMAL(12,2),
    "estimatedHoursBudget" INTEGER,
    "winProbabilityPercent" INTEGER,
    "expectedDecisionDate" TIMESTAMP(3),
    "closeReason" TEXT,
    "nextAction" TEXT,
    "nextActionDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "companyId" TEXT NOT NULL,
    "mainContactId" TEXT,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "projectNumber" TEXT,
    "name" TEXT NOT NULL,
    "status" "ProjectStatus" NOT NULL DEFAULT 'CONTRACTED',
    "ragStatus" "RagStatus" NOT NULL DEFAULT 'GREEN',
    "currentPhase" "ProjectPhaseType",
    "progressPct" INTEGER NOT NULL DEFAULT 0,
    "contractValuePln" DECIMAL(12,2),
    "costBudgetPln" DECIMAL(12,2),
    "targetMarginPct" INTEGER,
    "hoursBudgetLimit" INTEGER,
    "startDate" TIMESTAMP(3),
    "deadline" TIMESTAMP(3),
    "cloudDriveLink" TEXT,
    "onHoldReason" TEXT,
    "onHoldResumeDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "coordinatorId" TEXT NOT NULL,
    "leadArchitectId" TEXT,
    "companyId" TEXT,
    "leadId" TEXT,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Team" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "leaderId" TEXT NOT NULL,

    CONSTRAINT "Team_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamMember" (
    "teamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "TeamMember_pkey" PRIMARY KEY ("teamId","userId")
);

-- CreateTable
CREATE TABLE "ProjectTeam" (
    "projectId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,

    CONSTRAINT "ProjectTeam_pkey" PRIMARY KEY ("projectId","teamId")
);

-- CreateTable
CREATE TABLE "Sprint" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "weekNumber" INTEGER,
    "year" INTEGER NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "status" "SprintStatus" NOT NULL DEFAULT 'PLANNED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "projectId" TEXT,

    CONSTRAINT "Sprint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamSprintCapacity" (
    "id" TEXT NOT NULL,
    "totalCapacityHours" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sprintId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,

    CONSTRAINT "TeamSprintCapacity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ticket" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "TicketStatus" NOT NULL DEFAULT 'BACKLOG',
    "priority" "TicketPriority" NOT NULL DEFAULT 'NORMAL',
    "estimatedHours" DOUBLE PRECISION,
    "deadline" TIMESTAMP(3),
    "scheduledDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "projectId" TEXT NOT NULL,
    "sprintId" TEXT,
    "sprintTeamId" TEXT,

    CONSTRAINT "Ticket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TicketAssignee" (
    "ticketId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TicketAssignee_pkey" PRIMARY KEY ("ticketId","userId")
);

-- CreateTable
CREATE TABLE "TicketDependency" (
    "id" TEXT NOT NULL,
    "blockedTicketId" TEXT NOT NULL,
    "blockingTicketId" TEXT NOT NULL,

    CONSTRAINT "TicketDependency_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Note" (
    "id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "attachments" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "authorId" TEXT NOT NULL,
    "relatedLeadId" TEXT,
    "relatedProjectId" TEXT,
    "relatedTicketId" TEXT,

    CONSTRAINT "Note_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdministrativeDecision" (
    "id" TEXT NOT NULL,
    "type" "AdminDecisionType" NOT NULL,
    "status" "AdminDecisionStatus" NOT NULL DEFAULT 'PENDING',
    "number" TEXT,
    "submittedAt" TIMESTAMP(3),
    "issuedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "projectId" TEXT NOT NULL,

    CONSTRAINT "AdministrativeDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimeLog" (
    "id" TEXT NOT NULL,
    "loggedHours" DOUBLE PRECISION NOT NULL,
    "dateLogged" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "ticketId" TEXT,
    "projectId" TEXT NOT NULL,

    CONSTRAINT "TimeLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectPhaseBudget" (
    "id" TEXT NOT NULL,
    "phase" "ProjectPhaseType" NOT NULL,
    "hoursPlanned" INTEGER NOT NULL,
    "costBudgetPln" DECIMAL(12,2),
    "projectId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectPhaseBudget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentMilestone" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "amountPln" DECIMAL(12,2) NOT NULL,
    "dueDays" INTEGER,
    "status" "PaymentMilestoneStatus" NOT NULL DEFAULT 'PENDING',
    "invoiceNumber" TEXT,
    "invoicedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "notes" TEXT,
    "projectId" TEXT NOT NULL,
    "sprintId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentMilestone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PricingScenario" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "targetMarginPct" INTEGER NOT NULL DEFAULT 35,
    "overheadPct" INTEGER NOT NULL DEFAULT 20,
    "totalCostPln" DECIMAL(12,2) NOT NULL,
    "totalPricePln" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,
    "leadId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PricingScenario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PricingPhase" (
    "id" TEXT NOT NULL,
    "phase" "ProjectPhaseType" NOT NULL,
    "phaseCostPln" DECIMAL(12,2) NOT NULL,
    "scenarioId" TEXT NOT NULL,

    CONSTRAINT "PricingPhase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PricingLine" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "roleLabel" TEXT NOT NULL,
    "hoursPlanned" INTEGER NOT NULL,
    "hourlyRatePln" DECIMAL(10,2) NOT NULL,
    "lineCostPln" DECIMAL(12,2) NOT NULL,
    "phaseId" TEXT NOT NULL,

    CONSTRAINT "PricingLine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");

-- CreateIndex
CREATE INDEX "AuditLog_at_idx" ON "AuditLog"("at");

-- CreateIndex
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");

-- CreateIndex
CREATE UNIQUE INDEX "Company_taxId_key" ON "Company"("taxId");

-- CreateIndex
CREATE UNIQUE INDEX "Project_leadId_key" ON "Project"("leadId");

-- CreateIndex
CREATE INDEX "Sprint_year_weekNumber_idx" ON "Sprint"("year", "weekNumber");

-- CreateIndex
CREATE INDEX "Sprint_startDate_endDate_idx" ON "Sprint"("startDate", "endDate");

-- CreateIndex
CREATE INDEX "Sprint_status_idx" ON "Sprint"("status");

-- CreateIndex
CREATE UNIQUE INDEX "TeamSprintCapacity_sprintId_teamId_key" ON "TeamSprintCapacity"("sprintId", "teamId");

-- CreateIndex
CREATE UNIQUE INDEX "TicketDependency_blockedTicketId_blockingTicketId_key" ON "TicketDependency"("blockedTicketId", "blockingTicketId");

-- CreateIndex
CREATE INDEX "Note_relatedLeadId_idx" ON "Note"("relatedLeadId");

-- CreateIndex
CREATE INDEX "Note_relatedProjectId_idx" ON "Note"("relatedProjectId");

-- CreateIndex
CREATE INDEX "Note_relatedTicketId_idx" ON "Note"("relatedTicketId");

-- CreateIndex
CREATE INDEX "AdministrativeDecision_projectId_type_idx" ON "AdministrativeDecision"("projectId", "type");

-- CreateIndex
CREATE INDEX "TimeLog_projectId_dateLogged_idx" ON "TimeLog"("projectId", "dateLogged");

-- CreateIndex
CREATE INDEX "TimeLog_userId_dateLogged_idx" ON "TimeLog"("userId", "dateLogged");

-- CreateIndex
CREATE INDEX "ProjectPhaseBudget_projectId_idx" ON "ProjectPhaseBudget"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectPhaseBudget_projectId_phase_key" ON "ProjectPhaseBudget"("projectId", "phase");

-- CreateIndex
CREATE INDEX "PaymentMilestone_projectId_status_idx" ON "PaymentMilestone"("projectId", "status");

-- CreateIndex
CREATE INDEX "PricingScenario_leadId_idx" ON "PricingScenario"("leadId");

-- CreateIndex
CREATE INDEX "PricingPhase_scenarioId_idx" ON "PricingPhase"("scenarioId");

-- CreateIndex
CREATE UNIQUE INDEX "PricingPhase_scenarioId_phase_key" ON "PricingPhase"("scenarioId", "phase");

-- CreateIndex
CREATE INDEX "PricingLine_phaseId_idx" ON "PricingLine"("phaseId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Company" ADD CONSTRAINT "Company_accountManagerId_fkey" FOREIGN KEY ("accountManagerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_mainContactId_fkey" FOREIGN KEY ("mainContactId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_coordinatorId_fkey" FOREIGN KEY ("coordinatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_leadArchitectId_fkey" FOREIGN KEY ("leadArchitectId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_leaderId_fkey" FOREIGN KEY ("leaderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectTeam" ADD CONSTRAINT "ProjectTeam_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectTeam" ADD CONSTRAINT "ProjectTeam_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sprint" ADD CONSTRAINT "Sprint_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamSprintCapacity" ADD CONSTRAINT "TeamSprintCapacity_sprintId_fkey" FOREIGN KEY ("sprintId") REFERENCES "Sprint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamSprintCapacity" ADD CONSTRAINT "TeamSprintCapacity_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_sprintId_fkey" FOREIGN KEY ("sprintId") REFERENCES "Sprint"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_sprintTeamId_fkey" FOREIGN KEY ("sprintTeamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketAssignee" ADD CONSTRAINT "TicketAssignee_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "Ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketAssignee" ADD CONSTRAINT "TicketAssignee_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketDependency" ADD CONSTRAINT "TicketDependency_blockedTicketId_fkey" FOREIGN KEY ("blockedTicketId") REFERENCES "Ticket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketDependency" ADD CONSTRAINT "TicketDependency_blockingTicketId_fkey" FOREIGN KEY ("blockingTicketId") REFERENCES "Ticket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Note" ADD CONSTRAINT "Note_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Note" ADD CONSTRAINT "Note_relatedLeadId_fkey" FOREIGN KEY ("relatedLeadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Note" ADD CONSTRAINT "Note_relatedProjectId_fkey" FOREIGN KEY ("relatedProjectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Note" ADD CONSTRAINT "Note_relatedTicketId_fkey" FOREIGN KEY ("relatedTicketId") REFERENCES "Ticket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdministrativeDecision" ADD CONSTRAINT "AdministrativeDecision_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeLog" ADD CONSTRAINT "TimeLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeLog" ADD CONSTRAINT "TimeLog_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "Ticket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeLog" ADD CONSTRAINT "TimeLog_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectPhaseBudget" ADD CONSTRAINT "ProjectPhaseBudget_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentMilestone" ADD CONSTRAINT "PaymentMilestone_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentMilestone" ADD CONSTRAINT "PaymentMilestone_sprintId_fkey" FOREIGN KEY ("sprintId") REFERENCES "Sprint"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PricingScenario" ADD CONSTRAINT "PricingScenario_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PricingPhase" ADD CONSTRAINT "PricingPhase_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "PricingScenario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PricingLine" ADD CONSTRAINT "PricingLine_phaseId_fkey" FOREIGN KEY ("phaseId") REFERENCES "PricingPhase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

