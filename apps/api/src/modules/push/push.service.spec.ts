import { BadRequestException, ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service';
import { isAllowedPushEndpoint, isValidPushKeys } from './push-endpoint';
import { PushService } from './push.service';

const validKeys = {
  p256dh: Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 1)]).toString('base64url'),
  auth: Buffer.alloc(16, 2).toString('base64url'),
};

interface Row {
  id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string | null;
}

const buildService = (rows: Row[] = []) => {
  let seq = rows.length;
  const prisma = {
    pushSubscription: {
      findUnique: vi.fn(
        async ({ where }: { where: { endpoint: string } }) =>
          rows.find((row) => row.endpoint === where.endpoint) ?? null
      ),
      count: vi.fn(
        async ({ where }: { where: { userId: string } }) =>
          rows.filter((row) => row.userId === where.userId).length
      ),
      create: vi.fn(async ({ data }: { data: Omit<Row, 'id'> }) => {
        const row = { id: `sub-${++seq}`, ...data };
        rows.push(row);
        return row;
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { endpoint: string };
          data: Partial<Row>;
        }) => {
          const row = rows.find((entry) => entry.endpoint === where.endpoint);
          if (row) Object.assign(row, data);
          return row;
        }
      ),
    },
  };
  return {
    service: new PushService(prisma as unknown as PrismaService),
    rows,
    prisma,
  };
};

const row = (userId: string, endpoint: string): Row => ({
  id: `sub-${endpoint}`,
  userId,
  endpoint,
  ...validKeys,
  userAgent: null,
});

describe('isAllowedPushEndpoint', () => {
  it('accepts the browser push services', () => {
    for (const endpoint of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://android.googleapis.com/gcm/send/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://web.push.apple.com/abc',
      'https://api.push.apple.com/3/device/abc',
      'https://db5p.notify.windows.com/w/?token=abc',
    ]) {
      expect(isAllowedPushEndpoint(endpoint), endpoint).toBe(true);
    }
  });

  it('rejects SSRF targets and lookalike hosts', () => {
    for (const endpoint of [
      'https://169.254.169.254/latest/meta-data/',
      'https://localhost:3000/internal',
      'https://push.example.com/send/abc',
      'https://fcm.googleapis.com.evil.example/fcm/send/abc',
      'https://evilfcm.googleapis.com/fcm/send/abc',
      'https://fcm.googleapis.com@evil.example/fcm/send/abc',
      'https://fcm.googleapis.com:8443/fcm/send/abc',
      'http://fcm.googleapis.com/fcm/send/abc',
      'not a url',
    ]) {
      expect(isAllowedPushEndpoint(endpoint), endpoint).toBe(false);
    }
  });
});

describe('isValidPushKeys', () => {
  it('accepts a real-shaped key pair and rejects garbage', () => {
    expect(isValidPushKeys(validKeys)).toBe(true);
    expect(isValidPushKeys({ p256dh: 'p'.repeat(20), auth: 'a'.repeat(20) })).toBe(false);
    expect(
      isValidPushKeys({
        p256dh: Buffer.alloc(65, 1).toString('base64url'),
        auth: validKeys.auth,
      })
    ).toBe(false);
    expect(isValidPushKeys({ p256dh: validKeys.p256dh, auth: '!!' })).toBe(false);
    expect(isValidPushKeys({})).toBe(false);
  });
});

describe('PushService.subscribe', () => {
  it('registers a device and updates it in place on re-register', async () => {
    const { service, rows } = buildService();
    const dto = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: validKeys };

    await service.subscribe('user1', dto);
    await service.subscribe('user1', dto);

    expect(rows).toHaveLength(1);
    expect(rows[0].userId).toBe('user1');
  });

  it('refuses an endpoint that is not a push service', async () => {
    const { service, rows } = buildService();

    await expect(
      service.subscribe('user1', {
        endpoint: 'https://169.254.169.254/latest/meta-data/',
        keys: validKeys,
      })
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(rows).toHaveLength(0);
  });

  it('refuses malformed keys', async () => {
    const { service, rows } = buildService();

    await expect(
      service.subscribe('user1', {
        endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
        keys: { p256dh: 'p'.repeat(20), auth: 'a'.repeat(20) },
      })
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(rows).toHaveLength(0);
  });

  it('never reassigns an endpoint that belongs to another account', async () => {
    const endpoint = 'https://fcm.googleapis.com/fcm/send/shared-device';
    const { service, rows } = buildService([row('user1', endpoint)]);

    await expect(
      service.subscribe('user2', { endpoint, keys: validKeys })
    ).rejects.toBeInstanceOf(ConflictException);
    expect(rows[0].userId).toBe('user1');
  });

  it('caps the number of devices per account, but not re-registration', async () => {
    const rows = Array.from({ length: 10 }, (_, index) =>
      row('user1', `https://fcm.googleapis.com/fcm/send/device-${index}`)
    );
    const { service } = buildService(rows);

    await expect(
      service.subscribe('user1', {
        endpoint: 'https://fcm.googleapis.com/fcm/send/device-11',
        keys: validKeys,
      })
    ).rejects.toBeInstanceOf(BadRequestException);

    // An already-registered device still refreshes its keys at the cap.
    await expect(
      service.subscribe('user1', {
        endpoint: 'https://fcm.googleapis.com/fcm/send/device-0',
        keys: validKeys,
      })
    ).resolves.toEqual({ success: true });
  });
});
