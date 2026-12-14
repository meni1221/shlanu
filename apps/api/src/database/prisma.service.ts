import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * The database client.
 *
 * One instance for the process: Nest creates it once and hands the same object
 * to every service that asks for it. The session store is built outside the
 * container, so `app.setup.ts` binds this instance to it during bootstrap.
 *
 * `log` is quiet by default — the HTTP log already records what each request
 * did, and query logging is a debugging tool, not an operating one.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
