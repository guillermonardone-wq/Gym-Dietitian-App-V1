import { NextRequest, NextResponse } from 'next/server';
import { authService } from '@/lib/modules/auth/service';
import { NotFoundError } from '@/lib/errors';
import logger from '@/lib/logger';

/**
 * POST /api/auth/mfa/setup
 * Generate TOTP secret for MFA setup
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

    // Setup MFA
    const { secret, qrCodeUrl } = await authService.setupMFA(userId);

    logger.info(
      {
        userId,
      },
      'MFA setup initiated'
    );

    return NextResponse.json(
      {
        secret,
        qrCodeUrl,
        message: 'Scan the QR code with your authenticator app',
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
      'MFA setup endpoint error'
    );

    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_SERVER_ERROR' },
      { status: 500 }
    );
  }
}
