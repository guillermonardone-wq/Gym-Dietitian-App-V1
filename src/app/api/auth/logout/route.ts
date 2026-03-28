import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import logger from '@/lib/logger';

/**
 * POST /api/auth/logout
 * Invalidate current session and clear cookies
 */
export async function POST(request: NextRequest) {
  try {
    // Get user ID from middleware-set headers
    const userId = request.headers.get('X-User-ID');

    // Delete refresh token cookie
    const response = NextResponse.json(
      { message: 'Logged out successfully' },
      { status: 200 }
    );

    response.cookies.delete('accessToken');
    response.cookies.delete('refreshToken');

    // If we have user ID, invalidate their most recent session
    if (userId) {
      try {
        // Find and delete most recent session
        const session = await prisma.session.findFirst({
          where: { user_id: userId },
          orderBy: { created_at: 'desc' },
        });

        if (session) {
          await prisma.session.delete({
            where: { id: session.id },
          });
        }

        logger.info(
          {
            userId,
          },
          'User logged out'
        );
      } catch (error) {
        logger.warn(
          {
            userId,
            error: error instanceof Error ? error.message : 'Unknown error',
          },
          'Failed to invalidate session'
        );
        // Don't fail the logout if session deletion fails
      }
    }

    return response;
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      'Logout endpoint error'
    );

    // Still return success for logout to clear client state
    const response = NextResponse.json(
      { message: 'Logged out' },
      { status: 200 }
    );
    response.cookies.delete('accessToken');
    response.cookies.delete('refreshToken');
    return response;
  }
}
