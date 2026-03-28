import { NextRequest, NextResponse } from 'next/server';
import { authService } from '@/lib/modules/auth/service';
import { NotFoundError } from '@/lib/errors';
import logger from '@/lib/logger';

/**
 * POST /api/auth/mfa/disable
 * Disable MFA for authenticated user
 * User must be authenticated
 */
export async function POST(request: NextRequest) {
  try {
    // Get user ID from middleware-set headers
    const userId = request.headers.get('X-User-ID');

    if (!userId) {
      return NextResponse.json(
        { error: 'User not authenticated', code: 'UNAUTHORIZED' },
        { status: 401 }
      );
    }

    // Disable MFA
    await authService.disableMFA(userId);

    logger.info(
      {
        userId,
      },
      'MFA disabled'
    );

    return NextResponse.json(
      {
        message: 'MFA disabled successfully',
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof NotFoundError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }

    logger.error(
      {
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      'MFA disable endpoint error'
    );

    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_SERVER_ERROR' },
      { status: 500 }
    );
  }
}
