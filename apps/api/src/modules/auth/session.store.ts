import { createHash } from 'crypto';
import type { PrismaClient } from '@prisma/client';

export interface SessionData {
  userId: string;
  familyId?: string;
  expiresAt: number;
}

let boundClient: PrismaClient | null = null;

/**
 * Hands the store the database client Nest created.
 *
 * The store stays a plain module singleton — `AuthMiddleware` is constructed by
 * hand in `app.setup.ts` and cannot receive an injected provider — so the
 * client is bound once during bootstrap instead of being injected.
 */
export const bindPrismaClient = (client: PrismaClient): void => {
  boundClient = client;
};

const db = (): PrismaClient => {
  if (!boundClient) {
    throw new Error(
      'The database client is not bound yet: call bindPrismaClient() during bootstrap.'
    );
  }
  return boundClient;
};

/**
 * Session storage backed by Postgres.
 *
 * Every method is async because the data outlives the process: this is what
 * stops a restart of the API from signing everybody out. Writes are upserts on
 * the unique `tokenHash`, so a re-login overwrites the row instead of
 * accumulating duplicates.
 */
export class SessionStore {
  async set(tokenHash: string, data: SessionData): Promise<void> {
    const values = {
      tokenHash,
      userId: data.userId,
      familyId: data.familyId ?? null,
      expiresAt: new Date(data.expiresAt),
    };

    await db().session.upsert({
      where: { tokenHash },
      create: values,
      update: values,
    });
  }

  async get(tokenHash: string): Promise<SessionData | undefined> {
    const session = await db().session.findUnique({ where: { tokenHash } });

    if (!session) {
      return undefined;
    }

    return {
      userId: session.userId,
      familyId: session.familyId ?? undefined,
      expiresAt: session.expiresAt.getTime(),
    };
  }

  async delete(tokenHash: string): Promise<void> {
    await db().session.deleteMany({ where: { tokenHash } });
  }

  /**
   * Signs a user out everywhere — after a password reset, a session opened with
   * the old password should not survive it.
   */
  async deleteForUser(userId: string): Promise<void> {
    await db().session.deleteMany({ where: { userId } });
  }

  /**
   * Signs a user out everywhere except one session — a password change
   * keeps the device that made it signed in and cuts off every other
   * session, which may belong to whoever knew the old password. Without a
   * session to keep, this is `deleteForUser`.
   */
  async deleteForUserExcept(userId: string, keepTokenHash?: string): Promise<void> {
    if (!keepTokenHash) {
      await this.deleteForUser(userId);
      return;
    }
    await db().session.deleteMany({
      where: { userId, tokenHash: { not: keepTokenHash } },
    });
  }

  /** Safety net for deployments where the sweep below never runs. */
  async cleanup(): Promise<void> {
    await db().session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  }
}

export const sessionStore = new SessionStore();

export const hashToken = (token: string): string => {
  return createHash('sha256').update(token).digest('hex');
};

// Sweeps leftovers every 5 minutes (does not keep the process alive).
const cleanupTimer = setInterval(() => {
  void sessionStore.cleanup().catch(() => undefined);
}, 300_000);
cleanupTimer.unref?.();
