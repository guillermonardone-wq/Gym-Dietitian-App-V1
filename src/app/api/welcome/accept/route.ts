import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { acceptInvite } from '@/lib/modules/invites/service';
import { authService } from '@/lib/modules/auth/service';
import { createAuditLog } from '@/lib/api/helpers';
import { AppError } from '@/lib/errors';
import logger from '@/lib/logger';

/**
 * POST /api/welcome/accept
 * Public: a client accepts their invite, sets a password, and is logged in.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const schema = z.object({
      token: z.string().min(1),
      password: z.string().min(8),
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          code: 'VALIDATION_ERROR',
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { token, password } = parsed.data;

    const { userId } = await acceptInvite({ rawToken: token, password });

    // Log the client in immediately so they land on intake authenticated.
    const { accessToken, refreshToken } = await authService.createSession(userId);

    await createAuditLog(
      userId,
      'INVITE_ACCEPTED',
      'user',
      userId,
      { selfService: true },
      request
    );

    const response = NextResponse.json(
      { data: { userId, redirectTo: '/intake' } },
      { status: 200 }
    );
    const secure = process.env.NODE_ENV === 'production';
    response.cookies.set({
      name: 'accessToken',
      value: accessToken,
      httpOnly: true,
      secure,
      sameSite: 'strict',
      maxAge: 15 * 60,
      path: '/',
    });
    response.cookies.set({
      name: 'refreshToken',
      value: refreshToken || '',
      httpOnly: true,
      secure,
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
    });
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    logger.error(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      'Invite acceptance failed'
    );
    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_SERVER_ERROR' },
      { status: 500 }
    );
  }
}
