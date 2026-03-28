import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authService } from '@/lib/modules/auth/service';
import { ValidationError, NotFoundError } from '@/lib/errors';
import logger from '@/lib/logger';

const verifyMFASchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'Code must be 6 digits'),
});

/**
 * POST /api/auth/mfa/verify
 * Verify TOTP code during login or after MFA setup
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

    const body = await request.json();

    // Validate request body
    const validation = verifyMFASchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          code: 'VALIDATION_ERROR',
          details: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { code } = validation.data;

    // Verify MFA code
    const isValid = await authService.verifyMFA(userId, code);

    if (!isValid) {
      logger.warn(
        {
          userId,
        },
        'MFA verification failed'
      );

      return NextResponse.json(
        { error: 'Invalid MFA code', code: 'INVALID_MFA_CODE' },
        { status: 401 }
      );
    }

    logger.info(
      {
        userId,
      },
      'MFA verified'
    );

    return NextResponse.json(
      {
        verified: true,
        message: 'MFA verified successfully',
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }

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
      'MFA verify endpoint error'
    );

    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_SERVER_ERROR' },
      { status: 500 }
    );
  }
}
