import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import logger from '@/lib/logger';

// The DB connectivity check must run per request, never at build time.
export const dynamic = 'force-dynamic';

interface HealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  database: {
    status: 'connected' | 'disconnected';
    responseTime?: number;
  };
  deadLetterCount?: number;
}

/**
 * GET /api/health
 * Health check endpoint for monitoring
 */
export async function GET(): Promise<NextResponse<HealthResponse>> {
  let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
  let databaseStatus: 'connected' | 'disconnected' = 'disconnected';
  let databaseResponseTime: number | undefined;
  let deadLetterCount: number | undefined;

  try {
    // Check database connectivity with a simple query
    const dbStartTime = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    databaseResponseTime = Date.now() - dbStartTime;
    databaseStatus = 'connected';

    // Get dead letter count
    try {
      const deadLetters = await prisma.eventLog.count({
        where: {
          dead_letter: true,
        },
      });
      deadLetterCount = deadLetters;

      // If there are dead letters, mark as degraded
      if (deadLetterCount > 0) {
        overallStatus = 'degraded';
      }
    } catch (error) {
      logger.warn(
        { error: error instanceof Error ? error.message : 'Unknown error' },
        'Failed to count dead letters'
      );
    }
  } catch (error) {
    databaseStatus = 'disconnected';
    overallStatus = 'unhealthy';
    logger.error(
      {
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      'Database health check failed'
    );
  }

  // Get version from package.json
  const version = process.env.APP_VERSION || '1.0.0';

  const response: HealthResponse = {
    status: overallStatus,
    timestamp: new Date().toISOString(),
    version,
    database: {
      status: databaseStatus,
      responseTime: databaseResponseTime,
    },
  };

  if (deadLetterCount !== undefined) {
    response.deadLetterCount = deadLetterCount;
  }

  const statusCode = overallStatus === 'healthy' ? 200 : overallStatus === 'degraded' ? 200 : 503;

  return NextResponse.json(response, { status: statusCode });
}
