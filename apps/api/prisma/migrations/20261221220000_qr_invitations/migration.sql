-- QR invitations carry no email address; channel distinguishes them.
ALTER TABLE "family_invitations" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "family_invitations" ADD COLUMN "channel" TEXT NOT NULL DEFAULT 'EMAIL';
