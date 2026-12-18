import { Logger } from '@nestjs/common';
import { initSentry } from './logging/sentry';
import { createApp } from './app.setup';
import { PrismaService } from './database/prisma.service';

// No-op unless SENTRY_DSN is set (see logging/sentry.ts). First, so a failure
// during startup is reported too, not just failures while serving requests.
initSentry();

const bootstrap = async () => {
  const app = await createApp();

  // Ask the database who it is before accepting a single request. A wrong
  // DATABASE_URL then shows up as one line at boot instead of a 500 on the
  // first login.
  const prisma = app.get(PrismaService);
  try {
    await prisma.$queryRaw`SELECT 1`;
    Logger.log('Database connection is ready', 'Bootstrap');
  } catch (error) {
    Logger.error(
      `Cannot reach the database: ${error instanceof Error ? error.message : String(error)}`,
      undefined,
      'Bootstrap'
    );
    process.exit(1);
  }

  const port = process.env.PORT ?? 3001;
  await app.listen(port);
  Logger.log(`Shlanu API running on http://localhost:${port}`, 'Bootstrap');
};

bootstrap();
