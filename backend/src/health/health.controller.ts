import { Controller, Get } from '@nestjs/common';
import { HealthCheckService, HealthCheck, MemoryHealthIndicator, PrismaHealthIndicator } from '@nestjs/terminus';
import { PrismaService } from '../prisma/prisma.service';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private memory: MemoryHealthIndicator,
    private prismaHealth: PrismaHealthIndicator,
    private prisma: PrismaService,
  ) {}

  @Get()
  @HealthCheck()
  @ApiOperation({ summary: 'Check API health and database connection' })
  check() {
    // Defaults are tuned for the Render free tier (~512MB). Override via env
    // if the platform instance size changes.
    const heapLimitMb = Number(process.env.HEALTH_MEMORY_HEAP_MB ?? 450);
    const rssLimitMb = Number(process.env.HEALTH_MEMORY_RSS_MB ?? 450);

    return this.health.check([
      () => this.memory.checkHeap('memory_heap', heapLimitMb * 1024 * 1024),
      () => this.memory.checkRSS('memory_rss', rssLimitMb * 1024 * 1024),
      () => this.prismaHealth.pingCheck('database', this.prisma),
    ]);
  }
}
