-- Person budgets, expense attribution and two-way Google Calendar sync.

-- AlterTable
ALTER TABLE "calendar_events" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'SHLANU';

-- AlterTable
ALTER TABLE "budgets" ADD COLUMN "memberUserId" TEXT;

-- AlterTable
ALTER TABLE "expenses" ADD COLUMN "spentByUserId" TEXT;

-- CreateIndex
CREATE INDEX "budgets_memberUserId_idx" ON "budgets"("memberUserId");

-- CreateIndex
CREATE INDEX "expenses_spentByUserId_idx" ON "expenses"("spentByUserId");

-- AddForeignKey
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_memberUserId_fkey" FOREIGN KEY ("memberUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_spentByUserId_fkey" FOREIGN KEY ("spentByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "google_calendar_connections" (
    "id" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "connectedByUserId" TEXT,
    "accountEmail" TEXT,
    "calendarId" TEXT NOT NULL DEFAULT 'primary',
    "accessTokenEncrypted" TEXT NOT NULL,
    "refreshTokenEncrypted" TEXT,
    "tokenExpiresAt" TIMESTAMP(3) NOT NULL,
    "syncToken" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "google_calendar_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "google_calendar_event_links" (
    "id" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "googleEventId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "google_calendar_event_links_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "google_calendar_connections_familyId_key" ON "google_calendar_connections"("familyId");

-- CreateIndex
CREATE UNIQUE INDEX "google_calendar_event_links_connectionId_googleEventId_key" ON "google_calendar_event_links"("connectionId", "googleEventId");

-- CreateIndex
CREATE UNIQUE INDEX "google_calendar_event_links_connectionId_eventId_key" ON "google_calendar_event_links"("connectionId", "eventId");

-- CreateIndex
CREATE INDEX "google_calendar_event_links_eventId_idx" ON "google_calendar_event_links"("eventId");

-- AddForeignKey
ALTER TABLE "google_calendar_connections" ADD CONSTRAINT "google_calendar_connections_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "google_calendar_connections" ADD CONSTRAINT "google_calendar_connections_connectedByUserId_fkey" FOREIGN KEY ("connectedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "google_calendar_event_links" ADD CONSTRAINT "google_calendar_event_links_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "google_calendar_connections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "google_calendar_event_links" ADD CONSTRAINT "google_calendar_event_links_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "calendar_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
