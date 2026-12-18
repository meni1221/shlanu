-- Event reminders: how long before the event to remind the family, and a
-- stamp so the periodic run never sends the same reminder twice.
ALTER TABLE "calendar_events" ADD COLUMN "reminderMinutes" INTEGER DEFAULT 60;
ALTER TABLE "calendar_events" ADD COLUMN "reminderSentAt" TIMESTAMP(3);

CREATE INDEX "calendar_events_reminderSentAt_startsAt_idx" ON "calendar_events"("reminderSentAt", "startsAt");
