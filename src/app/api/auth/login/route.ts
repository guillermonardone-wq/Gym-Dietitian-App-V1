import { NextRequest, NextResponse } from 'next/server';
import { loginSchema } from '@/lib/validation';
import { authService } from '@/lib/modules/auth/service';
import { ValidationError, UnauthorizedError } from '@/lib/errors';
import logger from '@/lib/logger';

/**
 * POST /api/auth/login
 * Authenticate user with email and password
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate request body
    const validation = loginSchema.safeParse(body);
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

    const { email, password } = validation.data;

    // Authenticate user
    const { user, accessToken, refreshToken } = await authService.authenticateUser(
      email,
      password
    );

    // Check if MFA is enabled
    if (user.mfaEnabled) {
      return NextResponse.json(
        {
          requiresMFA: true,
          userId: user.id,
          message: 'MFA verification required',
        },
        { status: 200 }
      );
    }

    // Create response with tokens
    const response = NextResponse.json(
      {
        accessToken,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
        },
      },
      { status: 200 }
    );

    // Set refresh token as httpOnly cookie
    response.cookies.set({
      name: 'accessToken',
      value: accessToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 15 * 60,
      path: '/',
    });
    response.cookies.set({
      name: 'refreshToken',
      value: refreshToken || '',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: '/',
    });
    response.headers.set('Cache-Control', 'no-store');

    logger.info(
      {
        userId: user.id,
      },
      'Login successful'
    );

    return response;
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }

    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }

    logger.error(
      {
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      'Login endpoint error'
    );

    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_SERVER_ERROR' },
      { status: 500 }
    );
  }
}
