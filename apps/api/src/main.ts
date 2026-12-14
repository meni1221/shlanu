import { Logger } from '@nestjs/common';
import { createApp } from './app.setup';
import { PrismaService } from './database/prisma.service';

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
