import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * Database access, as a global provider.
 *
 * The connection is opened by Prisma on first use rather than here, so a
 * missing or unreachable database fails the first query with a readable error
 * instead of a module that never finishes loading. `main.ts` waits for the
 * schema to answer before it starts listening, which surfaces the same problem
 * at boot.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class DatabaseModule {}
