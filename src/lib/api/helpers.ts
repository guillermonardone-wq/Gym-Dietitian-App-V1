import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthUser, SessionPayload } from '@/lib/modules/auth/types';
import {
  AppError,
  UnauthorizedError,
  ForbiddenError,
} from '@/lib/errors';
import { getJwtSecret } from '@/lib/env';
import logger from '@/lib/logger';
import jwt from 'jsonwebtoken';
import { prisma } from '@/lib/db';
import { Prisma, UserRole } from '@prisma/client';

const JWT_SECRET = getJwtSecret();

/**
 * Extract and validate auth user from request headers
 */
export async function getAuthUser(request: NextRequest): Promise<AuthUser | null> {
  try {
    const authHeader = request.headers.get('authorization');
    const bearerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7)
      : null;
    const cookieToken = request.cookies.get('accessToken')?.value || null;
    const token = bearerToken || cookieToken;

    if (!token) {
      return null;
    }

    const payload = jwt.verify(token, JWT_SECRET) as SessionPayload;

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
    });

    if (!user) {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      mfaEnabled: user.mfa_enabled,
      emailVerified: user.email_verified,
    };
  } catch (error) {
    return null;
  }
}

/**
 * Require authentication - throws UnauthorizedError if not authenticated
 */
export async function requireAuth(request: NextRequest): Promise<AuthUser> {
  const user = await getAuthUser(request);
  if (!user) {
    throw new UnauthorizedError('Authentication required');
  }
  return user;
}

/**
 * Require admin role - throws ForbiddenError if not admin
 */
export async function requireAdmin(request: NextRequest): Promise<AuthUser> {
  const user = await requireAuth(request);
  if (user.role !== UserRole.ADMIN) {
    logger.warn(
      {
        userId: user.id,
        role: user.role,
      },
      'Admin access denied'
    );
    throw new ForbiddenError('Admin access required');
  }
  return user;
}

/**
 * Standardized API response format
 */
export function apiResponse<T>(
  data: T,
  status: number = 200,
  message?: string
): NextResponse {
  const response: Record<string, unknown> = { data };
  if (message) {
    response.message = message;
  }
  return NextResponse.json(response, { status });
}

/**
 * Standardized error response format
 */
export function apiError(error: unknown): NextResponse {
  let statusCode = 500;
  let message = 'Internal server error';
  let code = 'INTERNAL_SERVER_ERROR';

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
    code = error.code || 'APP_ERROR';
  } else if (error instanceof z.ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    code = 'VALIDATION_ERROR';
    return NextResponse.json(
      {
        error: message,
        code,
        details: error.flatten(),
      },
      { status: statusCode }
    );
  } else if (error instanceof Error) {
    logger.error(
      {
        error: error.message,
        stack: error.stack,
      },
      'Unexpected error'
    );
  }

  return NextResponse.json(
    {
      error: message,
      code,
    },
    { status: statusCode }
  );
}

/**
 * Wrap route handler with error handling
 */
export function withErrorHandler(
  handler: (request: NextRequest) => Promise<NextResponse>
) {
  return async (request: NextRequest) => {
    try {
      return await handler(request);
    } catch (error) {
      return apiError(error);
    }
  };
}

/**
 * Parse pagination from query parameters
 */
export function parsePagination(
  searchParams: URLSearchParams
): { page: number; limit: number } {
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
  const limit = Math.min(
    100,
    Math.max(1, parseInt(searchParams.get('limit') || '10', 10))
  );

  return { page, limit };
}

/**
 * Create audit log entry
 */
export async function createAuditLog(
  userId: string,
  action: string,
  resourceType: string,
  resourceId?: string,
  metadata?: Record<string, unknown>,
  request?: NextRequest
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        user_id: userId,
        action,
        resource_type: resourceType,
        resource_id: resourceId,
        ip_address: request?.headers.get('x-forwarded-for') || undefined,
        user_agent: request?.headers.get('user-agent') || undefined,
        metadata: metadata ? (metadata as Prisma.InputJsonObject) : undefined,
      },
    });
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        action,
      },
      'Failed to create audit log'
    );
  }
}

/**
 * Validate request body against Zod schema
 */
export function validateRequest<T>(
  body: unknown,
  schema: z.ZodSchema<T>
): { success: true; data: T } | { success: false; error: z.ZodError } {
  const result = schema.safeParse(body);
  if (!result.success) {
    return { success: false, error: result.error };
  }
  return { success: true, data: result.data };
}
