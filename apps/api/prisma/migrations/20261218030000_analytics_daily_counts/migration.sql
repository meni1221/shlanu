-- Anonymous usage counts: one row per page per day. No user, family, IP
-- address or cookie is stored, so a count cannot be traced to a person.
CREATE TABLE "analytics_daily_counts" (
    "day" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "analytics_daily_counts_pkey" PRIMARY KEY ("day", "name")
);
