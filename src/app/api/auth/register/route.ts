import { NextRequest, NextResponse } from 'next/server';
import { UserRole } from '@prisma/client';
import { registerSchema } from '@/lib/validation';
import { authService } from '@/lib/modules/auth/service';
import { ValidationError, ConflictError } from '@/lib/errors';
import logger from '@/lib/logger';

/**
 * POST /api/auth/register
 * Register a new client account
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate request body
    const validation = registerSchema.safeParse(body);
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

    const { email, password, full_name } = validation.data;

    // Public signup only creates client accounts.
    const user = await authService.registerUser(
      email,
      password,
      full_name,
      UserRole.CLIENT
    );

    // Create session for newly registered user
    const { accessToken, refreshToken } = await authService.createSession(user.id);

    // Create response
    const response = NextResponse.json(
      {
        accessToken,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
        },
      },
      { status: 201 }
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
      value: refreshToken,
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
        role: user.role,
      },
      'User registered'
    );

    return response;
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }

    if (error instanceof ConflictError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }

    logger.error(
      {
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      'Register endpoint error'
    );

    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_SERVER_ERROR' },
      { status: 500 }
    );
  }
}
