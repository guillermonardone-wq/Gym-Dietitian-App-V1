import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authService } from '@/lib/modules/auth/service';
import { ValidationError, NotFoundError } from '@/lib/errors';
import logger from '@/lib/logger';

const enableMFASchema = z.object({
  secret: z.string().min(1, 'Secret is required'),
  code: z.string().regex(/^\d{6}$/, 'Code must be 6 digits'),
});

/**
 * POST /api/auth/mfa/enable
 * Verify TOTP code and enable MFA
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
    const validation = enableMFASchema.safeParse(body);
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

    const { secret, code } = validation.data;

    // Enable MFA
    await authService.enableMFA(userId, secret, code);

    logger.info(
      {
        userId,
      },
      'MFA enabled'
    );

    return NextResponse.json(
      {
        message: 'MFA enabled successfully',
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
      'MFA enable endpoint error'
    );

    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_SERVER_ERROR' },
      { status: 500 }
    );
  }
}
