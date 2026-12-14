import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ApiPlain, HealthDto } from '../../api-docs';
import { PrismaService } from '../../database/prisma.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({
    summary: 'Health check',
    description:
      'Pings the database. Answers 200 with `status: "healthy"` when it responds, and 200 with `status: "unhealthy"` when it does not, so a load balancer can read the body rather than the status alone.',
  })
  @ApiPlain(HealthDto)
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;

      return {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.round(process.uptime()),
        services: {
          database: 'connected',
        },
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        services: {
          database: 'disconnected',
        },
        error: process.env.NODE_ENV === 'development' && error instanceof Error ? error.message : undefined,
      };
    }
  }
}
