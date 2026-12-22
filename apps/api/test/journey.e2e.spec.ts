import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { spawn, type ChildProcess } from 'child_process';
import ExcelJS from 'exceljs';
import { io, type Socket } from 'socket.io-client';
import { StatusCodes } from 'http-status-codes';

/*
 * End-to-end journey.
 *
 * Spawns the compiled server built by the `pretest:e2e` script into its own
 * `dist-e2e/` folder (so running the suite never disturbs a `nest start --watch`
 * dev server, which owns `dist/`) and drives it over HTTP *and* socket.io — i.e.
 * from the outside, exactly like the browser does. Nest's dependency injection
 * needs `emitDecoratorMetadata`, which vitest's esbuild transformer does not
 * emit, so importing the application in-process is not an option; the build is
 * what makes this suite possible.
 *
 * Requires PostgreSQL (`npm run db:start -w apps/api` starts a local one, and
 * `pretest:e2e` points it at a throwaway database).
 */

/** Vitest runs with the API package as its working directory. */
const apiRoot = process.cwd();

const TEST_PORT = 3997;
// `TEST_DB_URL` lets a developer point the suite at another Postgres; the
// schema of whatever database it names is dropped and recreated first.
const TEST_DB_URL =
  process.env.TEST_DB_URL ??
  'postgresql://postgres:postgres@127.0.0.1:5432/Shlanu_e2e?schema=public';

let server: ChildProcess | undefined;
let serverLog = '';
const baseUrl = `http://127.0.0.1:${TEST_PORT}`;
let socket: Socket | undefined;

const stamp = Date.now();
const owner = { email: `owner${stamp}@e2e.test`, password: 'owner-pass-1234' };
const guest = { email: `guest${stamp}@e2e.test`, password: 'guest-pass-1234' };

let ownerCookie = '';
let guestCookie = '';
let guestInviteUrl = '';

/**
 * The digest is aimed at a local hour, and this suite must never be the reason
 * a real notification exists. One hour past "now" is never now, so every member
 * is skipped and the run's counters can be asserted instead of a message.
 */
const israelHourNow = Number(
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jerusalem',
    hour: '2-digit',
    hour12: false,
  }).format(new Date())
);
const DIGEST_OFF_HOUR = (israelHourNow + 1) % 24;
const DIGEST_SECRET = 'e2e-digest-secret';

/**
 * A parsed JSON body, read loosely: most assertions here reach one or two
 * properties of a response, and restating every DTO on the client side would be
 * noise in a suite that is testing the server. The payloads that get iterated
 * declare their shape instead — `request<{ data: Member[] }>(...)` — so the
 * loose default never spreads past the assertions it was written for.
 */
interface Json {
  [key: string]: Json;
}

interface ApiResponse<TJson> {
  status: number;
  json: TJson;
  text: string;
  session: string;
}

interface RequestOptions {
  body?: unknown;
  form?: FormData;
  cookie?: string;
  headers?: Record<string, string>;
}

const request = async <TJson = Json>(
  method: string,
  path: string,
  options: RequestOptions = {}
): Promise<ApiResponse<TJson>> => {
  const headers: Record<string, string> = { ...options.headers };
  const cookie = options.cookie ?? ownerCookie;
  if (cookie) headers.cookie = cookie;
  if (options.body !== undefined) headers['content-type'] = 'application/json';

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
  });

  const cookies = response.headers.getSetCookie?.() ?? [];
  const session = cookies.find((entry) => entry.startsWith('session='));

  const text = await response.text();
  let json: TJson;
  try {
    json = (text ? JSON.parse(text) : undefined) as TJson;
  } catch {
    json = text as TJson;
  }

  return {
    status: response.status,
    json,
    text,
    session: session ? session.split(';')[0] : '',
  };
};

/**
 * The gateway accepts the connection and then drops it when the handshake
 * carries no usable session, so the client can surface an "unauthorized" state
 * instead of an opaque connection error.
 */
const expectSocketDropped = async (cookie: string): Promise<void> => {
  const client = io(baseUrl, {
    path: '/socket.io',
    transports: ['websocket'],
    forceNew: true,
    extraHeaders: cookie ? { cookie } : undefined,
  });

  const dropped = await new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), 5000);
    client.once('disconnect', () => {
      clearTimeout(timer);
      resolve(true);
    });
  });

  client.close();
  expect(dropped).toBe(true);
};

/** Resolves with the payload of the first matching event, or `null` on timeout. */
const waitForEvent = <T = Json>(event: string, timeoutMs = 5000): Promise<T | null> => {
  return new Promise((resolve) => {
    if (!socket) {
      resolve(null);
      return;
    }

    const timer = setTimeout(() => resolve(null), timeoutMs);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
};

const connectSocket = (options: { cookie?: string; token?: string }): Promise<Socket> => {
  return new Promise((resolve, reject) => {
    const client = io(baseUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      forceNew: true,
      extraHeaders: options.cookie ? { cookie: options.cookie } : undefined,
      auth: options.token ? { token: options.token } : undefined,
    });

    const timer = setTimeout(() => reject(new Error('socket connect timeout')), 5000);

    client.once('connect', () => {
      clearTimeout(timer);
      resolve(client);
    });
    client.once('connect_error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
};

describe('Shlanu end-to-end journey', () => {
  beforeAll(async () => {
    // `pretest:e2e` has already reset the schema this runs against.
    server = spawn(process.execPath, ['dist-e2e/main.js'], {
      cwd: apiRoot,
      env: {
        ...process.env,
        NODE_ENV: 'development',
        PORT: String(TEST_PORT),
        DATABASE_URL: TEST_DB_URL,
        // The journey is what this suite tests; the auth limiter would only make
        // it fail on the browser-like request count instead of on a bug.
        AUTH_RATE_LIMIT_MAX_REQUESTS: '1000',
        // Any audience works: the forged-token test never reaches Google.
        GOOGLE_CLIENT_ID: 'e2e-client.apps.googleusercontent.com',
        GOOGLE_CLIENT_SECRET: 'e2e-google-secret',
        GOOGLE_CALENDAR_REDIRECT_URI:
          'http://127.0.0.1:3997/api/v1/calendar/google/callback',
        // Empty on purpose: the suite asserts the "push is off" answer, and a
        // developer's `.env` may carry a real key pair.
        VAPID_PUBLIC_KEY: '',
        VAPID_PRIVATE_KEY: '',
        // The digest sends a real message, so the suite points it at an hour
        // that is not now: every member is skipped and no notification lands
        // in the counts the other tests assert.
        DIGEST_HOUR: String(DIGEST_OFF_HOUR),
        DIGEST_SECRET,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    server.stdout?.on('data', (chunk) => (serverLog += String(chunk)));
    server.stderr?.on('data', (chunk) => (serverLog += String(chunk)));

    // Poll until the server answers, so the suite fails with its log if it does not.
    const deadline = Date.now() + 90_000;
    for (;;) {
      if (server.exitCode !== null) {
        throw new Error(`server exited before becoming healthy:\n${serverLog}`);
      }

      try {
        const response = await fetch(`${baseUrl}/health`);
        if (response.ok) break;
      } catch {
        // Not listening yet — keep waiting.
      }

      if (Date.now() > deadline) {
        throw new Error(`server did not become healthy in time:\n${serverLog}`);
      }

      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  });

  afterAll(() => {
    socket?.close();
    server?.kill();
  });

  it('registers the family owner and issues a session cookie', async () => {
    const response = await request('POST', '/api/v1/auth/register', {
      body: { ...owner, displayName: 'בעלת המשפחה', preferredLocale: 'he' },
    });

    expect(response.status).toBe(StatusCodes.CREATED);
    expect(response.session).toMatch(/^session=/);

    ownerCookie = response.session;

    expect(response.json.user.email).toBe(owner.email);
    expect(response.json.user.familyId).toBeTruthy();
  });

  it('distinguishes a duplicate sign-up from a bad password', async () => {
    // Registering an address that exists is a conflict, not an authentication
    // failure, and the message must survive to the client.
    const duplicate = await request('POST', '/api/v1/auth/register', {
      body: { ...owner, displayName: 'כפילות' },
    });

    expect(duplicate.status).toBe(StatusCodes.CONFLICT);
    expect(duplicate.json.message).toBe('כתובת אימייל כבר רשומה');

    const wrongPassword = await request('POST', '/api/v1/auth/login', {
      body: { email: owner.email, password: 'definitely-not-the-password' },
    });

    expect(wrongPassword.status).toBe(StatusCodes.UNAUTHORIZED);
    expect(wrongPassword.json.message).toBe('אימייל או סיסמה שגויים');
  });

  it('refuses a forged Google credential', async () => {
    // Signature verification happens on the server; a made-up token must never
    // produce a session, whatever the client claims.
    const response = await request('POST', '/api/v1/auth/google', {
      body: { credential: 'not-a-real-google-token-but-long-enough' },
    });

    expect(response.status).toBe(StatusCodes.UNAUTHORIZED);
  });

  it('registers and forgets a push device', async () => {
    const endpoint = 'https://fcm.googleapis.com/fcm/send/e2e-device';

    const anonymous = await request('GET', '/api/v1/push/config', { cookie: '' });
    expect(anonymous.status).toBe(StatusCodes.UNAUTHORIZED);

    // The test environment has no VAPID keys, so the server says push is off
    // instead of pretending it works.
    const config = await request('GET', '/api/v1/push/config');
    expect(config.status).toBe(StatusCodes.OK);
    expect(config.json).toMatchObject({ enabled: false, publicKey: null });

    // Real-shaped keys: a 65-byte uncompressed P-256 point and a 16-byte
    // auth secret, base64url — the same shape a browser hands out.
    const keys = {
      p256dh: Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 1)]).toString('base64url'),
      auth: Buffer.alloc(16, 2).toString('base64url'),
    };

    const insecure = await request('POST', '/api/v1/push/subscribe', {
      body: {
        endpoint: 'http://fcm.googleapis.com/fcm/send/e2e-device',
        keys,
      },
    });
    expect(insecure.status).toBe(StatusCodes.BAD_REQUEST);

    // An endpoint that is not a browser push service is refused: the server
    // must never be pointed at an arbitrary https URL (SSRF).
    const ssrf = await request('POST', '/api/v1/push/subscribe', {
      body: { endpoint: 'https://push.example.com/send/e2e-device', keys },
    });
    expect(ssrf.status).toBe(StatusCodes.BAD_REQUEST);
    const subscribed = await request('POST', '/api/v1/push/subscribe', {
      body: { endpoint, keys },
    });
    expect(subscribed.status).toBe(StatusCodes.OK);
    expect(subscribed.json).toEqual({ success: true });

    // Repeating it is the same device, not a second one.
    const again = await request('POST', '/api/v1/push/subscribe', { body: { endpoint, keys } });
    expect(again.status).toBe(StatusCodes.OK);

    const removed = await request('DELETE', '/api/v1/push/subscribe', { body: { endpoint } });
    expect(removed.status).toBe(StatusCodes.OK);
    expect(removed.json).toEqual({ success: true, removed: 1 });

    const removedTwice = await request('DELETE', '/api/v1/push/subscribe', {
      body: { endpoint },
    });
    expect(removedTwice.json).toEqual({ success: true, removed: 0 });
  });

  it('answers the test-push route even with push switched off', async () => {
    // No keys in this environment: the route must not fail with a 500 just
    // because there is nothing to deliver to.
    const response = await request('POST', '/api/v1/push/test');
    expect(response.status).toBe(StatusCodes.OK);
    expect(response.json).toEqual({ success: true });
  });

  it('resolves the session through /auth/me', async () => {
    const response = await request('GET', '/api/v1/auth/me');
    expect(response.status).toBe(StatusCodes.OK);
    expect(response.json.email).toBe(owner.email);
  });

  it('authenticates a socket with the session cookie and rejects anonymous ones', async () => {
    socket = await connectSocket({ cookie: ownerCookie });
    expect(socket.connected).toBe(true);

    // The same session also works as an explicit handshake token.
    const tokenSocket = await connectSocket({ token: ownerCookie.replace('session=', '') });
    expect(tokenSocket.connected).toBe(true);
    tokenSocket.close();

    await expectSocketDropped('');
  });

  it('creates a task, persists every field and emits task:created', async () => {
    const event = waitForEvent('task:created');

    const response = await request('POST', '/api/v1/tasks', {
      body: {
        title: 'קניות לשבוע',
        description: 'חלב, לחם, ירקות',
        priority: 'HIGH',
        category: 'בית',
        dueAt: new Date(Date.now() + 86_400_000).toISOString(),
      },
    });

    expect(response.status).toBe(StatusCodes.CREATED);
    expect(response.json.data).toMatchObject({
      title: 'קניות לשבוע',
      priority: 'HIGH',
      category: 'בית',
      status: 'OPEN',
    });
    expect(response.json.data.dueAt).toBeTruthy();

    const payload = await event;
    expect(payload?.title).toBe('קניות לשבוע');

    const list = await request('GET', '/api/v1/tasks');
    expect(list.json.data).toHaveLength(1);
  });

  it('rejects an invalid assignee id', async () => {
    const response = await request('POST', '/api/v1/tasks', {
      body: { title: 'משימה', assigneeUserId: 'not-an-object-id' },
    });
    expect(response.status).toBe(StatusCodes.BAD_REQUEST);
  });

  it('rejects assigning a task to someone outside the family', async () => {
    // A well-formed record id that belongs to no member of this family.
    const outsiderId = 'cm4x9r0tq0000v8m7h2f6b1zq';

    const created = await request('POST', '/api/v1/tasks', {
      body: { title: 'משימה', assigneeUserId: outsiderId },
    });
    expect(created.status).toBe(StatusCodes.BAD_REQUEST);

    const task = await request('POST', '/api/v1/tasks', { body: { title: 'משימה לבדיקה' } });
    const taskId = task.json.data.id;
    try {
      const updated = await request('PATCH', `/api/v1/tasks/${taskId}`, {
        body: { assigneeUserId: outsiderId },
      });
      expect(updated.status).toBe(StatusCodes.BAD_REQUEST);
    } finally {
      await request('DELETE', `/api/v1/tasks/${taskId}`);
    }
  });

  it('completes a task, stamps completedAt and emits task:updated', async () => {
    const created = await request('POST', '/api/v1/tasks', { body: { title: 'מטלה' } });
    const taskId = created.json.data.id;

    const event = waitForEvent('task:updated');
    const response = await request('PATCH', `/api/v1/tasks/${taskId}`, {
      body: { status: 'COMPLETED' },
    });

    expect(response.status).toBe(StatusCodes.OK);
    expect(response.json.data.status).toBe('COMPLETED');
    expect(response.json.data.completedAt).toBeTruthy();
    expect(await event).toBeTruthy();

    // Re-opening clears the completion timestamp again.
    const reopened = await request('PATCH', `/api/v1/tasks/${taskId}`, { body: { status: 'OPEN' } });
    expect(reopened.json.data.completedAt).toBeFalsy();

    const removed = await request('DELETE', `/api/v1/tasks/${taskId}`);
    expect(removed.json.success).toBe(true);

    const missing = await request('PATCH', `/api/v1/tasks/${taskId}`, { body: { title: 'x' } });
    expect(missing.status).toBe(StatusCodes.NOT_FOUND);
  });

  it('pages the task list, filters it by state and fetches one task', async () => {
    const createdIds: string[] = [];
    for (const title of ['עמוד א', 'עמוד ב', 'עמוד ג']) {
      const created = await request<{ data: { id: string } }>('POST', '/api/v1/tasks', {
        body: { title },
      });
      createdIds.push(created.json.data.id);
    }

    await request('PATCH', `/api/v1/tasks/${createdIds[0]}`, { body: { status: 'COMPLETED' } });

    const firstPage = await request<{ data: Array<{ id: string; title: string }>; hasMore: boolean }>(
      'GET',
      '/api/v1/tasks?limit=2',
    );
    expect(firstPage.json.data).toHaveLength(2);
    expect(firstPage.json.hasMore).toBe(true);

    const secondPage = await request<{ data: Array<{ id: string }>; hasMore: boolean }>(
      'GET',
      '/api/v1/tasks?limit=2&offset=2',
    );
    const collected = [...firstPage.json.data, ...secondPage.json.data].map((task) => task.id);
    expect(new Set(collected).size).toBe(collected.length);

    const completed = await request<{ data: Array<{ id: string }> }>(
      'GET',
      '/api/v1/tasks?status=completed&limit=100',
    );
    expect(completed.json.data.map((task) => task.id)).toContain(createdIds[0]);

    const open = await request<{ data: Array<{ id: string }> }>(
      'GET',
      '/api/v1/tasks?status=open&limit=100',
    );
    expect(open.json.data.map((task) => task.id)).not.toContain(createdIds[0]);

    // The notification link for a task has to open the task, not just its page.
    const single = await request<{ data: { id: string; title: string } }>(
      'GET',
      `/api/v1/tasks/${createdIds[1]}`,
    );
    expect(single.json.data.title).toBe('עמוד ב');

    expect((await request('GET', '/api/v1/tasks/not-an-id')).status).toBe(StatusCodes.NOT_FOUND);
    expect((await request('GET', '/api/v1/tasks?limit=0')).status).toBe(StatusCodes.BAD_REQUEST);
    expect((await request('GET', '/api/v1/tasks?limit=101')).status).toBe(StatusCodes.BAD_REQUEST);

    for (const id of createdIds) {
      await request('DELETE', `/api/v1/tasks/${id}`);
    }
  });

  it('edits a task and bulk-deletes selected tasks', async () => {
    const ids: string[] = [];
    for (const title of ['לעריכה', 'למחיקה א', 'למחיקה ב']) {
      const created = await request<{ data: { id: string } }>('POST', '/api/v1/tasks', {
        body: { title, description: 'תיאור', category: 'בית' },
      });
      ids.push(created.json.data.id);
    }

    const edited = await request('PATCH', `/api/v1/tasks/${ids[0]}`, {
      body: { title: 'נערכה', description: null, category: null, dueAt: null, assigneeUserId: null },
    });
    expect(edited.status).toBe(StatusCodes.OK);
    expect(edited.json.data.title).toBe('נערכה');
    expect(edited.json.data.description).toBeFalsy();
    expect(edited.json.data.category).toBeFalsy();

    const empty = await request('POST', '/api/v1/tasks/bulk-delete', { body: { ids: [] } });
    expect(empty.status).toBe(StatusCodes.BAD_REQUEST);

    const removed = await request('POST', '/api/v1/tasks/bulk-delete', {
      body: { ids: [ids[1], ids[2], ids[1]] },
    });
    expect(removed.status).toBe(StatusCodes.OK);
    expect(removed.json.deleted).toBe(2);
    expect((await request('GET', `/api/v1/tasks/${ids[1]}`)).status).toBe(StatusCodes.NOT_FOUND);

    await request('DELETE', `/api/v1/tasks/${ids[0]}`);
  });

  it('runs the family shopping list: add, tick off, clear bought', async () => {
    const createdEvent = waitForEvent('shopping-item:created');

    const milk = await request('POST', '/api/v1/shopping', {
      body: { name: 'חלב', quantity: '2' },
    });
    expect(milk.status).toBe(StatusCodes.CREATED);
    expect(milk.json.data).toMatchObject({ name: 'חלב', quantity: '2', isBought: false });
    expect((await createdEvent)?.name).toBe('חלב');

    const bread = await request('POST', '/api/v1/shopping', { body: { name: 'לחם' } });
    expect(bread.status).toBe(StatusCodes.CREATED);

    // An empty name is refused before anything is written.
    const empty = await request('POST', '/api/v1/shopping', { body: { name: '' } });
    expect(empty.status).toBe(StatusCodes.BAD_REQUEST);

    const updatedEvent = waitForEvent('shopping-item:updated');
    const bought = await request('PATCH', `/api/v1/shopping/${milk.json.data.id}`, {
      body: { isBought: true },
    });
    expect(bought.status).toBe(StatusCodes.OK);
    expect(bought.json.data.isBought).toBe(true);
    expect(bought.json.data.boughtAt).toBeTruthy();
    expect(await updatedEvent).toBeTruthy();

    // Still to buy first: the bread leads, the bought milk sinks.
    const list = await request<{ data: Array<{ name: string }> }>('GET', '/api/v1/shopping');
    expect(list.json.data.map((item) => item.name)).toEqual(['לחם', 'חלב']);

    const clearedEvent = waitForEvent('shopping-list:cleared');
    const cleared = await request('POST', '/api/v1/shopping/clear-bought');
    expect(cleared.status).toBe(StatusCodes.OK);
    expect(cleared.json).toMatchObject({ success: true, cleared: 1 });
    expect(await clearedEvent).toBeTruthy();

    const afterClear = await request<{ data: Array<{ name: string }> }>(
      'GET',
      '/api/v1/shopping',
    );
    expect(afterClear.json.data.map((item) => item.name)).toEqual(['לחם']);

    const removed = await request('DELETE', `/api/v1/shopping/${bread.json.data.id}`);
    expect(removed.json.success).toBe(true);

    const missing = await request('PATCH', `/api/v1/shopping/${bread.json.data.id}`, {
      body: { isBought: true },
    });
    expect(missing.status).toBe(StatusCodes.NOT_FOUND);
  });

  it('creates a calendar event and rejects an inverted range', async () => {
    const event = waitForEvent('event:created');

    const response = await request('POST', '/api/v1/calendar', {
      body: {
        title: 'ארוחת ערב',
        startsAt: new Date(Date.now() + 3_600_000).toISOString(),
        endsAt: new Date(Date.now() + 7_200_000).toISOString(),
        location: 'בית',
      },
    });

    expect(response.status).toBe(StatusCodes.CREATED);
    expect(await event).toBeTruthy();

    const inverted = await request('POST', '/api/v1/calendar', {
      body: {
        title: 'טווח הפוך',
        startsAt: new Date(Date.now() + 7_200_000).toISOString(),
        endsAt: new Date(Date.now() + 3_600_000).toISOString(),
      },
    });
    expect(inverted.status).toBe(StatusCodes.BAD_REQUEST);

    const range = await request(
      'GET',
      `/api/v1/calendar?start=${encodeURIComponent(
        new Date(Date.now() - 86_400_000).toISOString(),
      )}&end=${encodeURIComponent(new Date(Date.now() + 86_400_000).toISOString())}`,
    );
    expect(range.status).toBe(StatusCodes.OK);
    expect(range.json.data.length).toBeGreaterThanOrEqual(1);
  });

  it('sends an event reminder once when its moment arrives', async () => {
    // Starts in half an hour with a one-hour reminder: already due.
    const created = await request('POST', '/api/v1/calendar', {
      body: {
        title: 'תור לרופא',
        startsAt: new Date(Date.now() + 1_800_000).toISOString(),
        endsAt: new Date(Date.now() + 3_600_000).toISOString(),
        reminderMinutes: 60,
      },
    });
    expect(created.status).toBe(StatusCodes.CREATED);
    expect(created.json.data.reminderMinutes).toBe(60);

    const invalid = await request('POST', '/api/v1/calendar', {
      body: {
        title: 'תזכורת לא תקינה',
        startsAt: new Date(Date.now() + 1_800_000).toISOString(),
        endsAt: new Date(Date.now() + 3_600_000).toISOString(),
        reminderMinutes: 30,
      },
    });
    expect(invalid.status).toBe(StatusCodes.BAD_REQUEST);

    const run = await request('POST', '/api/v1/calendar/reminders/run', {
      body: {},
      headers: { 'x-digest-secret': DIGEST_SECRET },
    });
    expect(run.status).toBe(StatusCodes.OK);
    expect(run.json.sent).toBeGreaterThanOrEqual(1);

    const notifications = await request<{ data: { type: string; title: string }[] }>(
      'GET',
      '/api/v1/notifications',
    );
    const reminder = notifications.json.data.find(
      (item) => item.type === 'EVENT_REMINDER' && item.title.includes('תור לרופא'),
    );
    expect(reminder).toBeTruthy();

    // A second run sends nothing again for the same event.
    const rerun = await request('POST', '/api/v1/calendar/reminders/run', {
      body: {},
      headers: { 'x-digest-secret': DIGEST_SECRET },
    });
    expect(rerun.json.sent).toBe(0);
  });

  it('manages budgets and expenses with realtime events', async () => {
    const budgetEvent = waitForEvent('budget:created');
    const budget = await request('POST', '/api/v1/budget', { body: { name: 'מזון', amount: 2500 } });

    expect(budget.status).toBe(StatusCodes.CREATED);
    expect(budget.json.data).toMatchObject({ currency: 'ILS', period: 'MONTHLY' });
    expect(await budgetEvent).toBeTruthy();

    const budgetId = budget.json.data.id;
    const updated = await request('PATCH', `/api/v1/budget/${budgetId}`, { body: { amount: 3000 } });
    expect(updated.json.data.amount).toBe(3000);

    const expenseEvent = waitForEvent('expense:created');
    const expense = await request('POST', '/api/v1/budget/expenses', {
      body: { amount: 120.5, category: 'מזון', occurredAt: new Date().toISOString() },
    });

    expect(expense.status).toBe(StatusCodes.CREATED);
    expect(expense.json.data.amount).toBe(120.5);
    expect(await expenseEvent).toBeTruthy();

    const expenses = await request('GET', '/api/v1/budget/expenses');
    expect(expenses.json.data).toHaveLength(1);

    const removed = await request('DELETE', `/api/v1/budget/expenses/${expense.json.data.id}`);
    expect(removed.json.success).toBe(true);

    const removedBudget = await request('DELETE', `/api/v1/budget/${budgetId}`);
    expect(removedBudget.json.success).toBe(true);

    const badId = await request('DELETE', '/api/v1/budget/not-an-id');
    expect(badId.status).toBe(StatusCodes.NOT_FOUND);
  });

  it('computes the month summary on the server, and pages the expense list', async () => {
    const budget = await request<{ data: { id: string } }>('POST', '/api/v1/budget', {
      body: { name: 'תקציב בדיקה', amount: 1000 },
    });
    const first = await request<{ data: { id: string } }>('POST', '/api/v1/budget/expenses', {
      body: { amount: 200, category: 'שונות', occurredAt: new Date().toISOString() },
    });
    const second = await request<{ data: { id: string } }>('POST', '/api/v1/budget/expenses', {
      body: { amount: 50, category: 'שונות', occurredAt: new Date().toISOString() },
    });

    // Two endpoints, one definition of "this month": if they ever disagree, the
    // page and the dashboard show different numbers for the same money.
    const dashboard = await request<{
      budget: { monthlyExpenses: number; budgetAmount: number; remaining: number };
    }>('GET', '/api/v1/dashboard');
    const summary = await request<{
      data: { monthlyExpenses: number; budgetTotal: number; remaining: number };
    }>('GET', '/api/v1/budget/summary');

    expect(summary.json.data.monthlyExpenses).toBe(dashboard.json.budget.monthlyExpenses);
    expect(summary.json.data.budgetTotal).toBe(dashboard.json.budget.budgetAmount);
    expect(summary.json.data.remaining).toBe(dashboard.json.budget.remaining);

    const page = await request<{ data: unknown[]; hasMore: boolean }>(
      'GET',
      '/api/v1/budget/expenses?limit=1',
    );
    expect(page.json.data).toHaveLength(1);
    expect(page.json.hasMore).toBe(true);

    await request('DELETE', `/api/v1/budget/expenses/${first.json.data.id}`);
    await request('DELETE', `/api/v1/budget/expenses/${second.json.data.id}`);
    await request('DELETE', `/api/v1/budget/${budget.json.data.id}`);
  });

  it('stores baby logs and auto-creates the baby profile', async () => {
    const logEvent = waitForEvent('baby-log:created');

    const log = await request('POST', '/api/v1/baby/logs', {
      body: {
        type: 'FEEDING',
        occurredAt: new Date().toISOString(),
        details: { amountMl: 120 },
        note: 'האכלה מלאה',
      },
    });

    expect(log.status).toBe(StatusCodes.CREATED);
    expect(log.json.data.type).toBe('FEEDING');
    expect(await logEvent).toBeTruthy();

    const logs = await request('GET', '/api/v1/baby/logs');
    expect(logs.json.data).toHaveLength(1);

    const profiles = await request('GET', '/api/v1/baby/profiles');
    expect(profiles.json.data).toHaveLength(1);
    expect(profiles.json.data[0].color).toBeTruthy();

    const saved = await request('PATCH', `/api/v1/baby/profiles/${profiles.json.data[0].id}`, {
      body: { displayName: 'יונתן', dateOfBirth: '2025-01-01' },
    });
    expect(saved.json.data.displayName).toBe('יונתן');
  });

  it('keeps twins apart, on the timeline and in the database', async () => {
    const profileEvent = waitForEvent('baby-profile:created');

    const rejected = await request('POST', '/api/v1/baby/profiles', {
      body: { displayName: 'בן', color: 'purple' },
    });
    expect(rejected.status).toBe(StatusCodes.BAD_REQUEST);

    const twin = await request('POST', '/api/v1/baby/profiles', {
      body: { displayName: 'אורי', dateOfBirth: '2025-01-01' },
    });
    expect(twin.status).toBe(StatusCodes.CREATED);
    expect(await profileEvent).toBeTruthy();
    const twinId = twin.json.data.id;

    const logged = await request('POST', '/api/v1/baby/logs', {
      body: { type: 'SLEEP', babyProfileId: twinId, occurredAt: new Date().toISOString() },
    });
    expect(logged.status).toBe(StatusCodes.CREATED);
    expect(logged.json.data.babyProfileId).toBe(twinId);

    // Two babies, two colours — the point of the colour is telling them apart.
    const profiles = await request('GET', '/api/v1/baby/profiles');
    expect(profiles.json.data).toHaveLength(2);
    expect(profiles.json.data[0].color).not.toBe(profiles.json.data[1].color);

    const twinLogs = await request('GET', `/api/v1/baby/logs?babyProfileId=${twinId}`);
    expect(twinLogs.json.data).toHaveLength(1);
    expect(twinLogs.json.data[0].type).toBe('SLEEP');

    const firstLogs = await request(
      'GET',
      `/api/v1/baby/logs?babyProfileId=${profiles.json.data[0].id}`,
    );
    expect(firstLogs.json.data).toHaveLength(1);
    expect(firstLogs.json.data[0].type).toBe('FEEDING');

    // With two babies to choose from, a log that names neither is refused
    // rather than filed under whichever one came first.
    const ambiguous = await request('POST', '/api/v1/baby/logs', {
      body: { type: 'NOTE', occurredAt: new Date().toISOString() },
    });
    expect(ambiguous.status).toBe(StatusCodes.BAD_REQUEST);

    // Deleting a twin takes their entries along and leaves the other alone.
    const removalEvent = waitForEvent('baby-profile:deleted');
    const removed = await request('DELETE', `/api/v1/baby/profiles/${twinId}`);
    expect(removed.status).toBe(StatusCodes.OK);
    expect(removed.json.deletedLogs).toBe(1);
    expect(await removalEvent).toBeTruthy();

    const remaining = await request('GET', '/api/v1/baby/profiles');
    expect(remaining.json.data).toHaveLength(1);

    const allLogs = await request('GET', '/api/v1/baby/logs');
    expect(allLogs.json.data).toHaveLength(1);
    expect(allLogs.json.data[0].type).toBe('FEEDING');

    const gone = await request('DELETE', `/api/v1/baby/profiles/${twinId}`);
    expect(gone.status).toBe(StatusCodes.NOT_FOUND);
  });

  it('pages the baby timeline one entry at a time', async () => {
    const profiles = await request<{ data: Array<{ id: string }> }>('GET', '/api/v1/baby/profiles');
    const profileId = profiles.json.data[0].id;

    const created = await request<{ data: { id: string } }>('POST', '/api/v1/baby/logs', {
      body: { type: 'DIAPER', babyProfileId: profileId, occurredAt: new Date().toISOString() },
    });

    const page = await request<{ data: Array<{ id: string }>; hasMore: boolean }>(
      'GET',
      `/api/v1/baby/logs?babyProfileId=${profileId}&limit=1`,
    );
    expect(page.json.data).toHaveLength(1);
    expect(page.json.hasMore).toBe(true);

    await request('DELETE', `/api/v1/baby/logs/${created.json.data.id}`);
  });

  it('reads and updates the profile without ever leaking password material', async () => {
    const profile = await request('GET', '/api/v1/settings/profile');
    expect(profile.status).toBe(StatusCodes.OK);
    expect(profile.json.data.email).toBe(owner.email);
    expect(profile.text).not.toContain('passwordHash');

    const updated = await request('PATCH', '/api/v1/settings/profile', {
      body: { displayName: 'בעלת הבית', timezone: 'Europe/London' },
    });
    expect(updated.json.data.displayName).toBe('בעלת הבית');
    expect(updated.json.data.timezone).toBe('Europe/London');
  });

  it('persists notification preferences one key at a time', async () => {
    const response = await request('PATCH', '/api/v1/settings/preferences', {
      body: { notificationPreferences: { taskAssigned: false } },
    });

    expect(response.json.data.notificationPreferences).toMatchObject({
      taskAssigned: false,
      taskDueSoon: true,
    });
    // The daily digest email was removed; an old client sending the flag must
    // not resurrect it in the stored preferences.
    expect(response.json.data.notificationPreferences).not.toHaveProperty('email');

    // The nested DTO is whitelisted: an unknown key is dropped, never persisted.
    const unknown = await request('PATCH', '/api/v1/settings/preferences', {
      body: { notificationPreferences: { unknownKey: true } },
    });
    expect(unknown.status).toBe(StatusCodes.OK);

    const profile = await request('GET', '/api/v1/settings/profile');
    expect(profile.json.data.notificationPreferences.unknownKey).toBeUndefined();
    expect(profile.json.data.notificationPreferences.taskAssigned).toBe(false);
  });

  it('rejects a wrong or unchanged password, then changes it', async () => {
    const wrong = await request('POST', '/api/v1/settings/password', {
      body: { currentPassword: 'definitely-wrong', newPassword: 'brand-new-pass-1' },
    });
    expect(wrong.status).toBe(StatusCodes.UNAUTHORIZED);

    const unchanged = await request('POST', '/api/v1/settings/password', {
      body: { currentPassword: owner.password, newPassword: owner.password },
    });
    expect(unchanged.status).toBe(StatusCodes.BAD_REQUEST);

    const changed = await request('POST', '/api/v1/settings/password', {
      body: { currentPassword: owner.password, newPassword: 'brand-new-pass-1' },
    });
    expect(changed.status).toBeLessThan(300);

    owner.password = 'brand-new-pass-1';
  });

  it('exposes the current family and its members without raw ids', async () => {
    const current = await request('GET', '/api/v1/families/current');
    expect(current.status).toBe(StatusCodes.OK);
    expect(current.json.data.memberCount).toBe(1);
    expect(current.json.data).not.toHaveProperty('_id');

    const members = await request('GET', '/api/v1/families/members');
    expect(members.json.data).toHaveLength(1);
    expect(members.json.data[0]).toMatchObject({ role: 'OWNER', isYou: true });
    expect(members.text).not.toContain('"_id"');
  });

  it('stores the family custom categories, deduplicated and trimmed', async () => {
    const initial = await request<{ data: { task: string[]; event: string[]; expense: string[] } }>(
      'GET',
      '/api/v1/families/categories'
    );
    expect(initial.status).toBe(StatusCodes.OK);
    expect(initial.json.data).toEqual({ task: [], event: [], expense: [] });

    const added = await request<{ data: { task: string[]; event: string[]; expense: string[] } }>(
      'POST',
      '/api/v1/families/categories',
      { body: { kind: 'task', name: '  גינון   קהילתי ' } }
    );
    expect(added.status).toBe(StatusCodes.CREATED);
    expect(added.json.data.task).toEqual(['גינון קהילתי']);
    expect(added.json.data.event).toEqual([]);

    // A duplicate in another case or with padding is accepted but not stored twice.
    const duplicate = await request<{ data: { task: string[] } }>(
      'POST',
      '/api/v1/families/categories',
      { body: { kind: 'task', name: 'גינון קהילתי' } }
    );
    expect(duplicate.status).toBe(StatusCodes.CREATED);
    expect(duplicate.json.data.task).toEqual(['גינון קהילתי']);

    const event = await request<{ data: { task: string[]; event: string[] } }>(
      'POST',
      '/api/v1/families/categories',
      { body: { kind: 'event', name: 'קהילה' } }
    );
    expect(event.json.data.task).toEqual(['גינון קהילתי']);
    expect(event.json.data.event).toEqual(['קהילה']);

    const listed = await request<{ data: { task: string[]; event: string[]; expense: string[] } }>(
      'GET',
      '/api/v1/families/categories'
    );
    expect(listed.json.data).toEqual({
      task: ['גינון קהילתי'],
      event: ['קהילה'],
      expense: [],
    });

    const empty = await request('POST', '/api/v1/families/categories', {
      body: { kind: 'task', name: '   ' },
    });
    expect(empty.status).toBe(StatusCodes.BAD_REQUEST);

    const tooLong = await request('POST', '/api/v1/families/categories', {
      body: { kind: 'task', name: 'א'.repeat(31) },
    });
    expect(tooLong.status).toBe(StatusCodes.BAD_REQUEST);

    const badKind = await request('POST', '/api/v1/families/categories', {
      body: { kind: 'other', name: 'גינון' },
    });
    expect(badKind.status).toBe(StatusCodes.BAD_REQUEST);

    const anonymous = await request('GET', '/api/v1/families/categories', { cookie: '' });
    expect(anonymous.status).toBe(StatusCodes.UNAUTHORIZED);
  });

  it('creates, lists and revokes an invitation', async () => {
    const created = await request<{
      data: { inviteUrl: string; emailSent: boolean; expiresAt: string };
    }>('POST', '/api/v1/families/invitations', {
      body: { email: guest.email, role: 'MEMBER' },
    });

    expect(created.status).toBe(StatusCodes.CREATED);
    expect(created.json.data.inviteUrl).toContain('/invite/');
    expect(created.json.data.emailSent).toBe(false);
    expect(created.json.data.expiresAt).toBeTruthy();

    // The raw token is only ever returned once: the API stores its hash, so the
    // list view (used by the settings page) never exposes an invite link again.
    guestInviteUrl = created.json.data.inviteUrl;

    const invitations = await request('GET', '/api/v1/families/invitations');
    expect(invitations.json.data[0].status).toBe('PENDING');
    expect(invitations.json.data[0].inviteUrl).toBeUndefined();

    const revocable = await request('POST', '/api/v1/families/invitations', {
      body: { email: `revoke${stamp}@e2e.test`, role: 'MEMBER' },
    });
    const revoked = await request('DELETE', `/api/v1/families/invitations/${revocable.json.data.id}`);
    expect(revoked.json.success).toBe(true);
  });

  it('previews an invitation without a session, and refuses an unknown token', async () => {
    const token = guestInviteUrl.split('/invite/')[1];

    // Deliberately no cookie: the invitation page is read before signing in, by
    // someone who may not have an account yet.
    const preview = await request<{
      data: { email: string; familyName: string; role: string; status: string };
    }>('GET', `/api/v1/families/invitations/preview?token=${token}`, { cookie: '' });

    expect(preview.status).toBe(StatusCodes.OK);
    expect(preview.json.data.email).toBe(guest.email);
    expect(preview.json.data.familyName).toBeTruthy();
    expect(preview.json.data.status).toBe('PENDING');
    // Nothing that would let a reader of the response accept on their own.
    expect(preview.text).not.toContain(token);

    const unknown = await request('GET', '/api/v1/families/invitations/preview?token=nope', {
      cookie: '',
    });
    expect(unknown.status).toBe(StatusCodes.NOT_FOUND);
  });

  it('lets the invited member join and switches the session family', async () => {
    // Second account, created after the invitation was issued.
    const registered = await request('POST', '/api/v1/auth/register', {
      body: { ...guest, displayName: 'האורח', preferredLocale: 'he' },
    });
    expect(registered.status).toBe(StatusCodes.CREATED);
    guestCookie = registered.session;

    const ownFamily = await request('GET', '/api/v1/families/current', { cookie: guestCookie });
    const ownerFamily = await request('GET', '/api/v1/families/current');

    const invitations = await request<{ data: Array<{ email: string }> }>(
      'GET',
      '/api/v1/families/invitations'
    );
    expect(invitations.json.data.some((item) => item.email === guest.email)).toBe(true);

    const token = guestInviteUrl.split('/invite/')[1];
    expect(token).toBeTruthy();

    const accepted = await request('POST', '/api/v1/families/invitations/accept', {
      cookie: guestCookie,
      body: { token },
    });
    expect(accepted.status).toBeLessThan(300);
    expect(accepted.json.familyId).toBe(ownerFamily.json.data.id);

    const switched = await request('GET', '/api/v1/families/current', { cookie: guestCookie });
    expect(switched.json.data.id).toBe(ownerFamily.json.data.id);
    expect(switched.json.data.id).not.toBe(ownFamily.json.data.id);

    const members = await request('GET', '/api/v1/families/members');
    expect(members.json.data).toHaveLength(2);

    // Re-using the same token must not work.
    const reused = await request('POST', '/api/v1/families/invitations/accept', {
      cookie: guestCookie,
      body: { token },
    });
    expect(reused.status).toBe(StatusCodes.NOT_FOUND);
  });

  it('lets the family owner edit family details and refuses members', async () => {
    const refused = await request('PATCH', '/api/v1/families/current', {
      cookie: guestCookie,
      body: { name: 'לא שלי' },
    });
    expect(refused.status).toBe(StatusCodes.FORBIDDEN);

    const invalidTimezone = await request('PATCH', '/api/v1/families/current', {
      body: { timezone: 'Mars/Olympus' },
    });
    expect(invalidTimezone.status).toBe(StatusCodes.BAD_REQUEST);

    const tooShort = await request('PATCH', '/api/v1/families/current', {
      body: { name: ' ' },
    });
    expect(tooShort.status).toBe(StatusCodes.BAD_REQUEST);

    const invalidCurrency = await request('PATCH', '/api/v1/families/current', {
      body: { defaultCurrency: 'JPY' },
    });
    expect(invalidCurrency.status).toBe(StatusCodes.BAD_REQUEST);

    try {
      const updated = await request<{
        data: {
          name: string;
          defaultCurrency: string;
          defaultLocale: string;
          timezone: string;
          memberCount: number;
        };
      }>('PATCH', '/api/v1/families/current', {
        body: {
          name: '  משפחת   הבדיקה  ',
          defaultCurrency: 'USD',
          defaultLocale: 'en',
          timezone: 'UTC',
        },
      });
      expect(updated.status).toBe(StatusCodes.OK);
      expect(updated.json.data).toMatchObject({
        name: 'משפחת הבדיקה',
        defaultCurrency: 'USD',
        defaultLocale: 'en',
        timezone: 'UTC',
        memberCount: 2,
      });
    } finally {
      await request('PATCH', '/api/v1/families/current', {
        body: {
          name: 'משפחת הבדיקה',
          defaultCurrency: 'ILS',
          defaultLocale: 'he',
          timezone: 'Asia/Jerusalem',
        },
      });
    }
  });

  it('lets the owner change member roles and guards the last owner', async () => {
    const members = await request<{
      data: Array<{ id: string; role: string; isYou: boolean }>;
    }>('GET', '/api/v1/families/members');
    const ownerMember = members.json.data.find((entry) => entry.isYou);
    const guestMember = members.json.data.find((entry) => !entry.isYou);
    expect(ownerMember?.role).toBe('OWNER');
    expect(guestMember?.role).toBe('MEMBER');

    // A regular member cannot promote themselves.
    const refused = await request(
      'PATCH',
      `/api/v1/families/members/${guestMember?.id}/role`,
      { cookie: guestCookie, body: { role: 'OWNER' } }
    );
    expect(refused.status).toBe(StatusCodes.FORBIDDEN);

    // The sole owner cannot step down and leave the family ownerless.
    const lastOwner = await request(
      'PATCH',
      `/api/v1/families/members/${ownerMember?.id}/role`,
      { body: { role: 'MEMBER' } }
    );
    expect(lastOwner.status).toBe(StatusCodes.CONFLICT);

    const unknown = await request('PATCH', '/api/v1/families/members/no-such-user/role', {
      body: { role: 'MEMBER' },
    });
    expect(unknown.status).toBe(StatusCodes.NOT_FOUND);

    const invalid = await request(
      'PATCH',
      `/api/v1/families/members/${guestMember?.id}/role`,
      { body: { role: 'ADMIN' } }
    );
    expect(invalid.status).toBe(StatusCodes.BAD_REQUEST);

    try {
      const promoted = await request<{ data: { id: string; role: string } }>(
        'PATCH',
        `/api/v1/families/members/${guestMember?.id}/role`,
        { body: { role: 'OWNER' } }
      );
      expect(promoted.status).toBe(StatusCodes.OK);
      expect(promoted.json.data).toMatchObject({ id: guestMember?.id, role: 'OWNER' });
    } finally {
      // Restore the member role the rest of the journey assumes.
      const demoted = await request(
        'PATCH',
        `/api/v1/families/members/${guestMember?.id}/role`,
        { body: { role: 'MEMBER' } }
      );
      expect(demoted.status).toBe(StatusCodes.OK);
    }
  });

  it('tracks per-person budgets and attributed expenses', async () => {
    const members = await request<{ data: Array<{ id: string; isYou: boolean }> }>(
      'GET',
      '/api/v1/families/members'
    );
    const guestMember = members.json.data.find((member) => !member.isYou);
    if (!guestMember) throw new Error('the invited member is missing from the family');
    const guestId = guestMember.id;

    const before = await request<{
      data: {
        monthlyExpenses: number;
        budgetTotal: number;
        personalBudgets: Array<{ userId: string; spent: number; budgetTotal: number }>;
      };
    }>('GET', '/api/v1/budget/summary');
    const beforeGuest = before.json.data.personalBudgets.find(
      (entry) => entry.userId === guestId
    );
    if (!beforeGuest) throw new Error('the invited member is missing from personal budgets');

    const unknownBudgetMember = await request('POST', '/api/v1/budget', {
      body: { name: 'לא במשפחה', amount: 10, memberUserId: 'not-a-member' },
    });
    expect(unknownBudgetMember.status).toBe(StatusCodes.BAD_REQUEST);

    const unknownExpenseMember = await request('POST', '/api/v1/budget/expenses', {
      body: {
        amount: 10,
        category: 'שונות',
        occurredAt: new Date().toISOString(),
        spentByUserId: 'not-a-member',
      },
    });
    expect(unknownExpenseMember.status).toBe(StatusCodes.BAD_REQUEST);

    const sharedBudget = await request<{ data: { id: string; memberUserId: string | null } }>(
      'POST',
      '/api/v1/budget',
      { body: { name: 'משותף', amount: 1000 } }
    );
    expect(sharedBudget.json.data.memberUserId).toBeNull();

    const personalBudget = await request<{
      data: { id: string; memberUserId: string | null };
    }>('POST', '/api/v1/budget', {
      body: { name: 'אישי', amount: 400, memberUserId: guestId },
    });
    expect(personalBudget.json.data.memberUserId).toBe(guestId);

    const attributedExpense = await request<{ data: { id: string } }>(
      'POST',
      '/api/v1/budget/expenses',
      {
        body: {
          amount: 150,
          category: 'אישי',
          occurredAt: new Date().toISOString(),
          spentByUserId: guestId,
        },
      }
    );
    const generalExpense = await request<{ data: { id: string } }>(
      'POST',
      '/api/v1/budget/expenses',
      {
        body: { amount: 50, category: 'משותף', occurredAt: new Date().toISOString() },
      }
    );

    try {
      const summary = await request<{
        data: {
          monthlyExpenses: number;
          budgetTotal: number;
          personalBudgets: Array<{
            userId: string;
            budgetTotal: number;
            spent: number;
            remaining: number;
          }>;
        };
      }>('GET', '/api/v1/budget/summary');

      // Personal budgets stay out of the shared total; attributed expenses
      // count toward that member's personal numbers only.
      expect(summary.json.data.budgetTotal).toBe(before.json.data.budgetTotal + 1000);
      expect(summary.json.data.monthlyExpenses).toBe(before.json.data.monthlyExpenses + 200);
      expect(summary.json.data.personalBudgets).toHaveLength(2);
      const afterGuest = summary.json.data.personalBudgets.find(
        (entry) => entry.userId === guestId
      );
      expect(afterGuest).toMatchObject({
        budgetTotal: beforeGuest.budgetTotal + 400,
        spent: beforeGuest.spent + 150,
        remaining: beforeGuest.budgetTotal + 400 - (beforeGuest.spent + 150),
      });
    } finally {
      await request('DELETE', `/api/v1/budget/expenses/${attributedExpense.json.data.id}`);
      await request('DELETE', `/api/v1/budget/expenses/${generalExpense.json.data.id}`);
      await request('DELETE', `/api/v1/budget/${personalBudget.json.data.id}`);
      await request('DELETE', `/api/v1/budget/${sharedBudget.json.data.id}`);
    }
  });

  it('reports Google Calendar status and guards owner-only actions', async () => {
    const status = await request<{
      data: {
        configured: boolean;
        connected: boolean;
        canManage: boolean;
        accountEmail: string | null;
        calendarId: string | null;
        lastSyncedAt: string | null;
      };
    }>('GET', '/api/v1/calendar/google/status');
    expect(status.status).toBe(StatusCodes.OK);
    expect(status.json.data).toMatchObject({
      configured: true,
      connected: false,
      canManage: true,
      accountEmail: null,
      calendarId: null,
      lastSyncedAt: null,
    });

    const guestStatus = await request<{ data: { canManage: boolean; configured: boolean } }>(
      'GET',
      '/api/v1/calendar/google/status',
      { cookie: guestCookie }
    );
    expect(guestStatus.json.data).toMatchObject({ configured: true, canManage: false });

    const guestConnect = await request('GET', '/api/v1/calendar/google/connect', {
      cookie: guestCookie,
    });
    expect(guestConnect.status).toBe(StatusCodes.FORBIDDEN);

    const guestSync = await request('POST', '/api/v1/calendar/google/sync', {
      cookie: guestCookie,
    });
    expect(guestSync.status).toBe(StatusCodes.FORBIDDEN);

    const guestDisconnect = await request('DELETE', '/api/v1/calendar/google', {
      cookie: guestCookie,
    });
    expect(guestDisconnect.status).toBe(StatusCodes.FORBIDDEN);

    const connect = await request<{ data: { url: string } }>(
      'GET',
      '/api/v1/calendar/google/connect'
    );
    expect(connect.status).toBe(StatusCodes.OK);
    const authUrl = new URL(connect.json.data.url);
    expect(`${authUrl.origin}${authUrl.pathname}`).toBe(
      'https://accounts.google.com/o/oauth2/v2/auth'
    );
    expect(authUrl.searchParams.get('client_id')).toBe('e2e-client.apps.googleusercontent.com');
    expect(authUrl.searchParams.get('redirect_uri')).toBe(
      'http://127.0.0.1:3997/api/v1/calendar/google/callback'
    );
    expect(authUrl.searchParams.get('response_type')).toBe('code');
    expect(authUrl.searchParams.get('access_type')).toBe('offline');
    expect(authUrl.searchParams.get('prompt')).toBe('consent');
    expect(authUrl.searchParams.get('scope')).toContain(
      'https://www.googleapis.com/auth/calendar.events'
    );
    expect(authUrl.searchParams.get('state')).toBeTruthy();

    const sync = await request('POST', '/api/v1/calendar/google/sync');
    expect(sync.status).toBe(StatusCodes.BAD_REQUEST);

    const disconnect = await request('DELETE', '/api/v1/calendar/google');
    expect(disconnect.status).toBe(StatusCodes.OK);
    expect(disconnect.json.success).toBe(true);

    const badCallback = await fetch(
      `${baseUrl}/api/v1/calendar/google/callback?code=fake&state=bogus`,
      { redirect: 'manual' }
    );
    expect(badCallback.status).toBe(StatusCodes.MOVED_TEMPORARILY);
    const location = badCallback.headers.get('location') ?? '';
    expect(location).toContain('/app/calendar?');
    expect(location).toContain('google=error');
    expect(location).toContain('reason=invalid_state');

    const anonymous = await request('GET', '/api/v1/calendar/google/status', { cookie: '' });
    expect(anonymous.status).toBe(StatusCodes.UNAUTHORIZED);
  });

  it('moves the budget cycle, resets it without deleting an expense, and exports it', async () => {
    const budget = await request<{ data: { id: string } }>('POST', '/api/v1/budget', {
      body: { name: 'תקציב מחזור', amount: 500 },
    });
    const expense = await request<{ data: { id: string } }>('POST', '/api/v1/budget/expenses', {
      body: { amount: 80, category: 'מחזור', occurredAt: new Date().toISOString() },
    });

    // The cleanup runs even if an assertion below fails, so one failure cannot
    // leave an expense behind and break the tests that count expenses later.
    try {
      const moved = await request<{
        data: { monthlyExpenses: number; cycle: { startDay: number; isManuallyReset: boolean } };
      }>('PATCH', '/api/v1/budget/cycle', { body: { budgetStartDay: 10 } });
      expect(moved.status).toBe(StatusCodes.OK);
      expect(moved.json.data.cycle.startDay).toBe(10);
      expect(moved.json.data.cycle.isManuallyReset).toBe(false);
      expect(moved.json.data.monthlyExpenses).toBe(80);

      // The day must exist in every month.
      const impossibleDay = await request('PATCH', '/api/v1/budget/cycle', {
        body: { budgetStartDay: 31 },
      });
      expect(impossibleDay.status).toBe(StatusCodes.BAD_REQUEST);

      // A member sees the cycle but cannot move it.
      const refused = await request('PATCH', '/api/v1/budget/cycle', {
        cookie: guestCookie,
        body: { budgetStartDay: 5 },
      });
      expect(refused.status).toBe(StatusCodes.FORBIDDEN);

      const reset = await request<{
        data: { monthlyExpenses: number; cycle: { isManuallyReset: boolean } };
      }>('POST', '/api/v1/budget/cycle/reset');
      expect(reset.status).toBe(StatusCodes.OK);
      expect(reset.json.data.cycle.isManuallyReset).toBe(true);
      // The summary starts again at the reset, but the expense itself remains.
      expect(reset.json.data.monthlyExpenses).toBe(0);
      expect((await request('GET', '/api/v1/budget/expenses')).json.data).toHaveLength(1);

      const workbook = new ExcelJS.Workbook();
      const exported = await fetch(`${baseUrl}/api/v1/budget/expenses/export`, {
        headers: { cookie: ownerCookie },
      });
      expect(exported.status).toBe(StatusCodes.OK);
      expect(exported.headers.get('content-type')).toContain('spreadsheetml.sheet');
      await workbook.xlsx.load(await exported.arrayBuffer());
      expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
        'סיכום',
        'הוצאות',
        'לפי קטגוריה',
      ]);
      // Header, the one expense and the total row.
      expect(workbook.getWorksheet('הוצאות')?.actualRowCount).toBe(3);

      const undone = await request<{
        data: { monthlyExpenses: number; cycle: { isManuallyReset: boolean } };
      }>('DELETE', '/api/v1/budget/cycle/reset');
      expect(undone.status).toBe(StatusCodes.OK);
      expect(undone.json.data.cycle.isManuallyReset).toBe(false);
      expect(undone.json.data.monthlyExpenses).toBe(80);
    } finally {
      await request('PATCH', '/api/v1/budget/cycle', { body: { budgetStartDay: 1 } });
      await request('DELETE', `/api/v1/budget/expenses/${expense.json.data.id}`);
      await request('DELETE', `/api/v1/budget/${budget.json.data.id}`);
    }
  });

  it('notifies the assignee when a task is assigned to them', async () => {
    const members = await request<{ data: Array<{ id: string; isYou: boolean }> }>(
      'GET',
      '/api/v1/families/members'
    );
    const guestMember = members.json.data.find((member) => !member.isYou);
    if (!guestMember) throw new Error('the invited member is missing from the family');

    const guestSocket = await connectSocket({ cookie: guestCookie });
    const pushed = new Promise<Json | null>((resolve) => {
      const timer = setTimeout(() => resolve(null), 5000);
      guestSocket.once('notification:created', (payload: Json) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });

    const created = await request('POST', '/api/v1/tasks', {
      body: { title: 'תורנות כלים', assigneeUserId: guestMember.id },
    });
    expect(created.status).toBe(StatusCodes.CREATED);

    const notification = await pushed;
    expect(notification?.type).toBe('TASK_ASSIGNED');
    expect(notification?.recipientUserId).toBe(guestMember.id);
    guestSocket.close();

    const unread = await request('GET', '/api/v1/notifications/unread-count', {
      cookie: guestCookie,
    });
    expect(unread.json.count).toBe(1);

    const list = await request('GET', '/api/v1/notifications', { cookie: guestCookie });
    expect(list.json.data).toHaveLength(1);
    expect(list.json.data[0].readAt).toBeNull();

    // Single read, then bulk read.
    const marked = await request('PATCH', `/api/v1/notifications/${list.json.data[0].id}/read`, {
      cookie: guestCookie,
    });
    expect(marked.json.data.readAt).toBeTruthy();

    await request('POST', '/api/v1/tasks', {
      body: { title: 'עוד תורנות', assigneeUserId: guestMember.id },
    });

    const readAll = await request('POST', '/api/v1/notifications/read-all', {
      cookie: guestCookie,
    });
    expect(readAll.json.success).toBe(true);

    const after = await request('GET', '/api/v1/notifications/unread-count', {
      cookie: guestCookie,
    });
    expect(after.json.count).toBe(0);
  });

  it('serves the aggregated dashboard', async () => {
    const response = await request('GET', '/api/v1/dashboard');

    expect(response.status).toBe(StatusCodes.OK);
    expect(response.json).toHaveProperty('tasks');
    expect(response.json).toHaveProperty('events');
    expect(response.json).toHaveProperty('budget');
    expect(response.json).toHaveProperty('babyLogs');
    expect(response.json.babyLogs).toHaveProperty('recent');
    // The dashboard names the babies, so the card can group by them.
    expect(response.json.babyLogs.profiles).toHaveLength(1);
    expect(response.json).toHaveProperty('notifications');
  });

  it('previews the digest for the signed-in person', async () => {
    const anonymous = await request('GET', '/api/v1/digest/preview', { cookie: '' });
    expect(anonymous.status).toBe(StatusCodes.UNAUTHORIZED);

    const preview = await request<{ data: { title: string; message: string } | null }>(
      'GET',
      '/api/v1/digest/preview'
    );
    expect(preview.status).toBe(StatusCodes.OK);

    // The family has been filled in by the earlier tests, so there is usually
    // something to say; an empty day is a valid answer too.
    if (preview.json.data) {
      expect(preview.json.data.title).toContain('בוקר טוב');
      expect(preview.json.data.message.length).toBeGreaterThan(0);
    }
  });

  it('runs the digest only for the scheduler, and only at its hour', async () => {
    const unsigned = await request('POST', '/api/v1/digest/run', { body: {} });
    expect(unsigned.status).toBe(StatusCodes.FORBIDDEN);

    const wrongSecret = await request('POST', '/api/v1/digest/run', {
      body: {},
      headers: { 'x-digest-secret': 'not-the-secret' },
    });
    expect(wrongSecret.status).toBe(StatusCodes.FORBIDDEN);

    const run = await request<{ sent: number; skipped: { outsideHour: number } }>(
      'POST',
      '/api/v1/digest/run',
      { body: {}, headers: { 'x-digest-secret': DIGEST_SECRET } }
    );
    expect(run.status).toBe(StatusCodes.OK);
    // The server was pointed at an hour that is not now, so nobody is woken up.
    expect(run.json.sent).toBe(0);
    expect(run.json.skipped.outsideHour).toBeGreaterThan(0);
  });

  it('runs the monthly expense summary only for the scheduler', async () => {
    const unsigned = await request('POST', '/api/v1/budget/monthly-summary/run', { body: {} });
    expect(unsigned.status).toBe(StatusCodes.FORBIDDEN);

    const run = await request<{ sent: number; skipped: { outsideWindow: number } }>(
      'POST',
      '/api/v1/budget/monthly-summary/run',
      { body: {}, headers: { 'x-digest-secret': DIGEST_SECRET } }
    );
    expect(run.status).toBe(StatusCodes.OK);
    // The suite runs at an hour that is not the digest hour on the 1st, so
    // the run is a no-op rather than a surprise notification.
    expect(run.json.sent).toBe(0);
  });

  it('rejects unauthenticated writes and reads', async () => {
    const write = await request('POST', '/api/v1/tasks', { cookie: '', body: { title: 'אנונימי' } });
    expect(write.status).toBe(StatusCodes.UNAUTHORIZED);

    const readAll = await request('POST', '/api/v1/notifications/read-all', { cookie: '' });
    expect(readAll.status).toBe(StatusCodes.UNAUTHORIZED);
  });

  it('keeps a second family out of everything the first one owns', async () => {
    // A family with no relationship to the owner's — not a member, not invited.
    const registered = await request('POST', '/api/v1/auth/register', {
      cookie: '',
      body: {
        email: `stranger${stamp}@e2e.test`,
        password: 'stranger-pass-1234',
        displayName: 'שכן',
      },
    });
    expect(registered.status).toBe(StatusCodes.CREATED);
    const strangerCookie = registered.session;

    // One record of each kind that belongs to the owner's family.
    const task = await request('POST', '/api/v1/tasks', { body: { title: 'סוד משפחתי' } });
    const taskId = task.json.data.id;

    const budget = await request('POST', '/api/v1/budget', { body: { name: 'קופה', amount: 100 } });
    const budgetId = budget.json.data.id;

    const expense = await request('POST', '/api/v1/budget/expenses', {
      body: { amount: 12.5, category: 'שונות', occurredAt: new Date().toISOString() },
    });
    const expenseId = expense.json.data.id;

    const profiles = await request('GET', '/api/v1/baby/profiles');
    const babyId = profiles.json.data[0].id;

    const asStranger = (method: string, path: string, body?: unknown) =>
      request(method, path, { cookie: strangerCookie, body });

    // Every write is refused as "not found", never "forbidden": answering 403
    // would confirm that the id exists, turning the ids into an enumeration
    // oracle for another family's records.
    const refused = await Promise.all([
      asStranger('PATCH', `/api/v1/tasks/${taskId}`, { title: 'נגנב' }),
      asStranger('DELETE', `/api/v1/tasks/${taskId}`),
      asStranger('DELETE', `/api/v1/budget/${budgetId}`),
      asStranger('DELETE', `/api/v1/budget/expenses/${expenseId}`),
      asStranger('PATCH', `/api/v1/baby/profiles/${babyId}`, { displayName: 'נגנב' }),
      asStranger('POST', '/api/v1/baby/logs', {
        type: 'NOTE',
        babyProfileId: babyId,
        occurredAt: new Date().toISOString(),
      }),
    ]);

    for (const attempt of refused) {
      expect(attempt.status).toBe(StatusCodes.NOT_FOUND);
    }

    // A timeline that names someone else's baby is not an error — it is simply
    // empty, for the same reason.
    const foreignTimeline = await asStranger('GET', `/api/v1/baby/logs?babyProfileId=${babyId}`);
    expect(foreignTimeline.status).toBe(StatusCodes.OK);
    expect(foreignTimeline.json.data).toHaveLength(0);

    // Nothing moved: the family that owns these records still sees them intact.
    const tasks = await request<{ data: Json[] }>('GET', '/api/v1/tasks');
    const survivor = tasks.json.data.find((entry) => entry.id === taskId);
    expect(survivor?.title).toBe('סוד משפחתי');

    const expenses = await request('GET', '/api/v1/budget/expenses');
    expect(expenses.json.data).toHaveLength(1);
    expect(expenses.json.data[0].id).toBe(expenseId);

    const ownedProfiles = await request('GET', '/api/v1/baby/profiles');
    expect(ownedProfiles.json.data[0].id).toBe(babyId);
    expect(ownedProfiles.json.data[0].displayName).toBe('יונתן');

    // And the stranger's own family starts empty, rather than seeing a filtered
    // view of everyone else's rows.
    expect((await asStranger('GET', '/api/v1/tasks')).json.data).toHaveLength(0);
    expect((await asStranger('GET', '/api/v1/budget/expenses')).json.data).toHaveLength(0);
  });

  it('returns a request id that can be traced back to the log', async () => {
    const generated = await fetch(`${baseUrl}/health`);
    expect(generated.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);

    // A caller that already has an id keeps it, so a trace survives the hop.
    const carried = await fetch(`${baseUrl}/health`, {
      headers: { 'x-request-id': 'gateway.request_42' },
    });
    expect(carried.headers.get('x-request-id')).toBe('gateway.request_42');
  });

  it('exports the family data as an Excel workbook, without a single credential in it', async () => {
    const response = await fetch(`${baseUrl}/api/v1/settings/export`, {
      headers: { cookie: ownerCookie },
    });

    expect(response.status).toBe(StatusCodes.OK);
    expect(response.headers.get('content-type')).toContain('spreadsheetml.sheet');
    expect(response.headers.get('content-disposition')).toContain('.xlsx');
    expect(response.headers.get('content-disposition')).toContain('attachment');

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await response.arrayBuffer());
    const sheets = workbook.worksheets.map((sheet) => sheet.name);

    expect(sheets).toContain('החשבון');
    expect(sheets).toContain('המשפחה');
    expect(sheets).toContain('משימות');
    expect(sheets).toContain('הוצאות');

    // The download is the account's own copy: its address is in it, and there is
    // no password material anywhere in the file.
    const account = workbook.getWorksheet('החשבון');
    const values = account
      ? account.getSheetValues().flat().filter((value) => typeof value === 'string')
      : [];
    expect(values).toContain(owner.email);

    const allText = workbook.worksheets
      .flatMap((sheet) => sheet.getSheetValues().flat())
      .filter((value) => typeof value === 'string')
      .join(' ');
    expect(allText).not.toContain('passwordHash');
    expect(allText).not.toContain('password_hash');
  });

  it('lets a member leave, refuses the last owner, and lets the owner remove a member', async () => {
    const members = await request<{
      data: Array<{ id: string; role: string; isYou: boolean }>;
    }>('GET', '/api/v1/families/members');
    const ownerMember = members.json.data.find((entry) => entry.isYou);
    const guestMember = members.json.data.find((entry) => !entry.isYou);
    expect(guestMember).toBeTruthy();

    // A regular member cannot remove anyone.
    const refused = await request('DELETE', `/api/v1/families/members/${ownerMember?.id}`, {
      cookie: guestCookie,
    });
    expect(refused.status).toBe(StatusCodes.FORBIDDEN);

    const unknown = await request('DELETE', '/api/v1/families/members/no-such-user');
    expect(unknown.status).toBe(StatusCodes.NOT_FOUND);

    // The sole owner cannot leave the family ownerless.
    const lastOwner = await request('POST', '/api/v1/families/leave');
    expect(lastOwner.status).toBe(StatusCodes.CONFLICT);

    // The guest leaves; their session is detached from this family.
    const ownerFamily = await request('GET', '/api/v1/families/current');
    const left = await request('POST', '/api/v1/families/leave', { cookie: guestCookie });
    expect(left.status).toBe(StatusCodes.OK);
    expect(left.json.success).toBe(true);

    const afterLeave = await request('GET', '/api/v1/families/members');
    expect(afterLeave.json.data).toHaveLength(1);

    const guestFamily = await request('GET', '/api/v1/families/current', {
      cookie: guestCookie,
    });
    expect(guestFamily.json.data?.id).not.toBe(ownerFamily.json.data.id);

    // Invite the guest back, then remove them as the owner.
    const reinvited = await request<{ data: { inviteUrl: string } }>(
      'POST',
      '/api/v1/families/invitations',
      { body: { email: guest.email, role: 'MEMBER' } }
    );
    expect(reinvited.status).toBe(StatusCodes.CREATED);
    const token = reinvited.json.data.inviteUrl.split('/invite/')[1];
    const rejoined = await request('POST', '/api/v1/families/invitations/accept', {
      cookie: guestCookie,
      body: { token },
    });
    expect(rejoined.status).toBeLessThan(300);

    const removed = await request('DELETE', `/api/v1/families/members/${guestMember?.id}`);
    expect(removed.status).toBe(StatusCodes.OK);
    expect(removed.json.success).toBe(true);

    const afterRemove = await request('GET', '/api/v1/families/members');
    expect(afterRemove.json.data).toHaveLength(1);

    // The removed member's session no longer points at this family.
    const detached = await request('GET', '/api/v1/families/current', {
      cookie: guestCookie,
    });
    expect(detached.json.data?.id).not.toBe(ownerFamily.json.data.id);
  });

  it('deletes an account only with its password, and then it is gone', async () => {
    const email = `leaver${stamp}@e2e.test`;
    const password = 'leaver-pass-1234';

    const registered = await request('POST', '/api/v1/auth/register', {
      cookie: '',
      body: { email, password, displayName: 'עוזב' },
    });
    expect(registered.status).toBe(StatusCodes.CREATED);
    const leaverCookie = registered.session;

    const wrong = await request('DELETE', '/api/v1/settings/account', {
      cookie: leaverCookie,
      body: { password: 'not-the-password' },
    });
    expect(wrong.status).toBe(StatusCodes.UNAUTHORIZED);
    expect((await request('GET', '/api/v1/auth/me', { cookie: leaverCookie })).status).toBe(
      StatusCodes.OK
    );

    const removed = await request('DELETE', '/api/v1/settings/account', {
      cookie: leaverCookie,
      body: { password },
    });
    expect(removed.status).toBe(StatusCodes.OK);

    // The session is gone, and the credentials no longer open anything.
    expect((await request('GET', '/api/v1/auth/me', { cookie: leaverCookie })).status).toBe(
      StatusCodes.UNAUTHORIZED
    );
    expect(
      (
        await request('POST', '/api/v1/auth/login', {
          cookie: '',
          body: { email, password },
        })
      ).status
    ).toBe(StatusCodes.UNAUTHORIZED);
  });

  it('resets a forgotten password over a single-use link and signs the old sessions out', async () => {
    const from = serverLog.length;

    const tokenFromLog = async (): Promise<string> => {
      for (let attempt = 0; attempt < 50; attempt += 1) {
        const match = serverLog.slice(from).match(/reset-password\?token=([0-9a-f]{64})/);
        if (match) return match[1];
        await new Promise<void>((resolve) => setTimeout(resolve, 100));
      }
      throw new Error('the reset link never appeared in the server log');
    };

    // An address nobody registered gets the same answer as the owner's: the
    // endpoint must not be a way to ask who has an account here.
    const unknown = await request('POST', '/api/v1/auth/forgot-password', {
      cookie: '',
      body: { email: 'nobody@e2e.test' },
    });
    expect(unknown.status).toBe(StatusCodes.ACCEPTED);

    const requested = await request('POST', '/api/v1/auth/forgot-password', {
      cookie: '',
      body: { email: owner.email },
    });
    expect(requested.status).toBe(StatusCodes.ACCEPTED);

    // Mail is not configured under test, so the link is written to the server
    // log — the only way to follow the flow without an inbox.
    const token = await tokenFromLog();

    const reset = await request('POST', '/api/v1/auth/reset-password', {
      cookie: '',
      body: { token, password: 'owner-pass-5678' },
    });
    expect(reset.status).toBe(StatusCodes.OK);
    // The session that was open before the reset is gone: whoever knew the old
    // password should not keep it.
    expect((await request('GET', '/api/v1/auth/me')).status).toBe(StatusCodes.UNAUTHORIZED);

    // The same link cannot be redeemed twice.
    const reused = await request('POST', '/api/v1/auth/reset-password', {
      cookie: '',
      body: { token, password: 'another-pass-1234' },
    });
    expect(reused.status).toBe(StatusCodes.BAD_REQUEST);

    expect(
      (
        await request('POST', '/api/v1/auth/login', {
          cookie: '',
          body: { email: owner.email, password: owner.password },
        })
      ).status
    ).toBe(StatusCodes.UNAUTHORIZED);

    const relogin = await request('POST', '/api/v1/auth/login', {
      cookie: '',
      body: { email: owner.email, password: 'owner-pass-5678' },
    });
    expect(relogin.status).toBe(StatusCodes.OK);

    // The logout test below still needs a live session.
    ownerCookie = relogin.session;
  });

  it('logs out and invalidates the session', async () => {
    const logout = await request('POST', '/api/v1/auth/logout');
    expect(logout.status).toBe(StatusCodes.OK);
    expect(logout.json.success).toBe(true);

    // The session is gone, so `/auth/me` now answers 401 like every other
    // authenticated endpoint.
    const me = await request('GET', '/api/v1/auth/me', { cookie: ownerCookie });
    expect(me.status).toBe(StatusCodes.UNAUTHORIZED);

    // The revoked token is no longer accepted by the socket handshake either.
    await expectSocketDropped(ownerCookie);
  });

  it('publishes the API documentation', async () => {
    const page = await fetch(`${baseUrl}/api/docs`);
    expect(page.status).toBe(StatusCodes.OK);
    expect(await page.text()).toContain('Shlanu API');

    const response = await fetch(`${baseUrl}/api/docs-json`);
    expect(response.status).toBe(StatusCodes.OK);

    const spec = (await response.json()) as {
      paths: Record<string, unknown>;
      components?: { securitySchemes?: Record<string, unknown> };
    };

    // A path from each kind of route: the twins work and the session scheme.
    expect(spec.paths['/api/v1/baby/profiles']).toBeDefined();
    expect(spec.paths['/api/v1/baby/logs']).toBeDefined();
    // The cycle endpoints and the public invitation preview are documented too.
    expect(spec.paths['/api/v1/budget/cycle']).toBeDefined();
    expect(spec.paths['/api/v1/budget/cycle/reset']).toBeDefined();
    expect(spec.paths['/api/v1/families/invitations/preview']).toBeDefined();
    // The scheduler's route is documented like every other one.
    expect(spec.paths['/api/v1/digest/run']).toBeDefined();
    expect(spec.paths['/api/v1/digest/preview']).toBeDefined();
    expect(spec.components?.securitySchemes?.session).toBeDefined();
  });
});
