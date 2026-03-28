import { NextRequest, NextResponse } from 'next/server';
import { authService } from '@/lib/modules/auth/service';
import { UnauthorizedError } from '@/lib/errors';
import logger from '@/lib/logger';

/**
 * POST /api/auth/refresh
 * Refresh access token using refresh token from httpOnly cookie
 */
export async function POST(request: NextRequest) {
  try {
    // Get refresh token from httpOnly cookie
    const refreshToken = request.cookies.get('refreshToken')?.value;

    if (!refreshToken) {
      return NextResponse.json(
        { error: 'Refresh token not found', code: 'UNAUTHORIZED' },
        { status: 401 }
      );
    }

    // Refresh the session
    const newAccessToken = await authService.refreshSession(refreshToken);

    logger.debug('Access token refreshed');

    const response = NextResponse.json(
      {
        accessToken: newAccessToken,
      },
      { status: 200 }
    );
    response.cookies.set({
      name: 'accessToken',
      value: newAccessToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 15 * 60,
      path: '/',
    });
    response.headers.set('Cache-Control', 'no-store');

    return response;
  } catch (error) {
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
      'Refresh endpoint error'
    );

    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_SERVER_ERROR' },
      { status: 500 }
    );
  }
}
