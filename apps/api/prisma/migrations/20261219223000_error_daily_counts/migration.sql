-- Anonymous error counts: one row per fingerprint per day. The fingerprint
-- is only an error class name plus an allowlisted page or a normalized
-- route; no message, stack, user, family, IP address or cookie is stored.
CREATE TABLE "error_daily_counts" (
    "day" DATE NOT NULL,
    "source" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "error_daily_counts_pkey" PRIMARY KEY ("day", "source", "fingerprint")
);
