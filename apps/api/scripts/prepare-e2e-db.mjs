// Prepares the end-to-end database before the suite starts.
//
// `prisma db push --force-reset` drops and recreates the schema of *that one
// database*, so every run begins empty and no test depends on what an earlier
// run left behind. It is pointed at TEST_DB_URL, never at DATABASE_URL: this
// script deletes everything it can reach.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const testDbUrl =
  process.env.TEST_DB_URL ??
  'postgresql://postgres:postgres@127.0.0.1:5432/Shlanu_e2e?schema=public';

if (/\/Shlanu(\?|$)/.test(testDbUrl)) {
  throw new Error('TEST_DB_URL points at the development database; refusing to reset it.');
}

const require = createRequire(import.meta.url);
const prismaCli = require.resolve('prisma/build/index.js');

execFileSync(
  process.execPath,
  [prismaCli, 'db', 'push', '--force-reset', '--skip-generate', '--schema', 'prisma/schema.prisma'],
  {
    cwd: apiRoot,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: testDbUrl },
  }
);

console.log(`End-to-end database is ready: ${testDbUrl}`);
