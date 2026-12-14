// A local PostgreSQL for development, with no installation step.
//
// `npm run db:start -w apps/api` downloads the Postgres binaries once (into
// `node_modules`), initialises a cluster in `apps/api/.pgdata` and keeps it
// running in this terminal. `Ctrl+C` stops it; the data survives.
//
// Production does not use this: there the database is Supabase, and
// DATABASE_URL simply points at it. This exists so a checkout can run the API
// and the end-to-end suite on a machine that has no Postgres service.
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const databaseDir = path.join(apiRoot, '.pgdata');
const port = Number(process.env.PGPORT ?? 5432);

const pg = new EmbeddedPostgres({
  databaseDir,
  user: 'postgres',
  password: 'postgres',
  port,
  persistent: true,
  autoRehydrateSymlinks: true,
});

const bootstrap = async () => {
  if (!existsSync(databaseDir)) {
    console.log(`Initialising a Postgres cluster in ${databaseDir}…`);
    await pg.initialise();
  }

  await pg.start();
  console.log(`Postgres is listening on postgresql://postgres:postgres@127.0.0.1:${port}`);

  for (const name of ['Shlanu', 'Shlanu_e2e']) {
    await pg.createDatabase(name).catch(() => {
      // Already there from an earlier run.
    });
  }

  console.log('Databases: Shlanu, Shlanu_e2e');
  console.log('DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/Shlanu?schema=public');
  console.log('TEST_DB_URL=postgresql://postgres:postgres@127.0.0.1:5432/Shlanu_e2e?schema=public');
  console.log('Press Ctrl+C to stop.');
};

const shutdown = async () => {
  await pg.stop().catch(() => undefined);
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

bootstrap().catch((error) => {
  console.error(error);
  process.exit(1);
});
