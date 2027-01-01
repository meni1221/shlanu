CREATE TABLE "caregiver_accesses" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "babyProfileId" TEXT NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "caregiver_accesses_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "caregiver_invitations" (
    "id" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "babyProfileId" TEXT NOT NULL,
    "email" TEXT,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "acceptedByUserId" TEXT,
    "revokedAt" TIMESTAMP(3),
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "caregiver_invitations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "caregiver_accesses_userId_babyProfileId_key" ON "caregiver_accesses"("userId", "babyProfileId");
CREATE INDEX "caregiver_accesses_userId_revokedAt_idx" ON "caregiver_accesses"("userId", "revokedAt");
CREATE INDEX "caregiver_accesses_familyId_idx" ON "caregiver_accesses"("familyId");
CREATE UNIQUE INDEX "caregiver_invitations_tokenHash_key" ON "caregiver_invitations"("tokenHash");
CREATE INDEX "caregiver_invitations_familyId_babyProfileId_idx" ON "caregiver_invitations"("familyId", "babyProfileId");
ALTER TABLE "caregiver_accesses" ADD CONSTRAINT "caregiver_accesses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "caregiver_accesses" ADD CONSTRAINT "caregiver_accesses_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "caregiver_accesses" ADD CONSTRAINT "caregiver_accesses_babyProfileId_fkey" FOREIGN KEY ("babyProfileId") REFERENCES "baby_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "caregiver_invitations" ADD CONSTRAINT "caregiver_invitations_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "caregiver_invitations" ADD CONSTRAINT "caregiver_invitations_babyProfileId_fkey" FOREIGN KEY ("babyProfileId") REFERENCES "baby_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "caregiver_invitations" ADD CONSTRAINT "caregiver_invitations_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
