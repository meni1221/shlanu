import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';
import { AGENT_SCOPES, AgentScope, isAgentScope } from './agent.constants';

export interface TokenPrincipal {
  userId: string;
  familyId: string;
  scopes: AgentScope[];
  tokenId: string;
}

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

/**
 * Personal API tokens for agent access.
 *
 * A token is bound to one user and one family, carries explicit scopes, and
 * only its SHA-256 hash is stored. The plaintext is returned once, at
 * creation. Revocation and expiry are checked on every use.
 */
@Injectable()
export class ApiTokensService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, familyId: string, name: string, scopes: unknown, expiresInDays?: number) {
    const cleanName = typeof name === 'string' ? name.trim().slice(0, 80) : '';
    if (!cleanName) throw new BadRequestException('יש לתת שם לטוקן');
    const requested = Array.isArray(scopes) ? scopes.filter(isAgentScope) : [];
    if (!requested.length) {
      throw new BadRequestException(`יש לבחור לפחות scope אחד: ${AGENT_SCOPES.join(', ')}`);
    }
    const days = expiresInDays && expiresInDays > 0 ? Math.min(expiresInDays, 365) : null;
    const token = `shlanu_${randomBytes(32).toString('hex')}`;
    const row = await this.prisma.apiToken.create({
      data: {
        userId,
        familyId,
        name: cleanName,
        tokenHash: hashToken(token),
        prefix: token.slice(0, 14),
        scopes: requested,
        expiresAt: days ? new Date(Date.now() + days * 24 * 60 * 60 * 1000) : null,
      },
    });
    return { id: row.id, name: row.name, prefix: row.prefix, scopes: requested, expiresAt: row.expiresAt, token };
  }

  async list(userId: string) {
    const rows = await this.prisma.apiToken.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, name: true, prefix: true, scopes: true,
        expiresAt: true, revokedAt: true, lastUsedAt: true, createdAt: true,
      },
    });
    return rows;
  }

  async revoke(userId: string, id: string) {
    const row = await this.prisma.apiToken.findFirst({ where: { id, userId } });
    if (!row) throw new NotFoundException('הטוקן לא נמצא');
    await this.prisma.apiToken.update({ where: { id }, data: { revokedAt: new Date() } });
    return { revoked: true };
  }

  /** Resolve a bearer token to its principal, or null. Never logs the token. */
  async authenticate(bearer: string | undefined): Promise<TokenPrincipal | null> {
    if (!bearer?.startsWith('shlanu_')) return null;
    const row = await this.prisma.apiToken.findUnique({ where: { tokenHash: hashToken(bearer) } });
    if (!row || row.revokedAt) return null;
    if (row.expiresAt && row.expiresAt.getTime() < Date.now()) return null;
    // A token must die with the membership it was minted under: a member
    // who left or was removed keeps no agent access to the family.
    const membership = await this.prisma.familyMembership.findFirst({
      where: { familyId: row.familyId, userId: row.userId },
      select: { id: true },
    });
    if (!membership) return null;
    const scopes = Array.isArray(row.scopes) ? row.scopes.filter(isAgentScope) : [];
    void this.prisma.apiToken
      .update({ where: { id: row.id }, data: { lastUsedAt: new Date() } })
      .catch(() => undefined);
    return { userId: row.userId, familyId: row.familyId, scopes, tokenId: row.id };
  }
}
