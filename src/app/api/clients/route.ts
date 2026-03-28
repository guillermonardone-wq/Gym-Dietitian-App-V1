import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import {
  requireAdmin,
  apiResponse,
  apiError,
  parsePagination,
  validateRequest,
} from '@/lib/api/helpers';
import { Permission } from '@/lib/modules/auth/rbac';
import { requirePermission } from '@/lib/modules/auth/rbac';
import logger from '@/lib/logger';

const listClientsSchema = z.object({
  page: z.string().optional().default('1'),
  limit: z.string().optional().default('10'),
  state: z.string().optional(),
  search: z.string().optional(),
});

/**
 * GET /api/clients
 * Get paginated list of clients (admin only)
 */
export async function GET(request: NextRequest) {
  try {
    // Require admin authentication
    const user = await requireAdmin(request);

    // Check permission
    requirePermission(user.role, Permission.MANAGE_CLIENTS, user.id);

    // Parse query parameters
    const searchParams = request.nextUrl.searchParams;
    const { page, limit } = parsePagination(searchParams);
    const state = searchParams.get('state') || undefined;
    const search = searchParams.get('search') || undefined;

    // Build query filters
    const where: any = {
      role: 'CLIENT',
    };

    if (state) {
      where.client_lifecycle_state = state;
    }

    if (search) {
      where.OR = [
        { full_name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Get total count
    const total = await prisma.user.count({ where });

    // Get paginated results
    const clients = await prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        full_name: true,
        client_lifecycle_state: true,
        created_at: true,
        updated_at: true,
      },
      orderBy: { created_at: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });

    logger.info(
      {
        userId: user.id,
        count: clients.length,
        total,
        page,
        limit,
      },
      'Clients list retrieved'
    );

    return apiResponse(
      {
        clients,
        total,
        page,
        limit,
      },
      200
    );
  } catch (error) {
    return apiError(error);
  }
}

/**
 * POST /api/clients
 * Create new client (admin only)
 */
export async function POST(request: NextRequest) {
  try {
    // Require admin authentication
    const user = await requireAdmin(request);

    // Check permission
    requirePermission(user.role, Permission.MANAGE_CLIENTS, user.id);

    const body = await request.json();

    // Validate request body
    const createClientSchema = z.object({
      email: z.string().email(),
      fullName: z.string().min(2),
      initialState: z.string().optional().default('lead'),
    });

    const validation = validateRequest(body, createClientSchema);
    if (!validation.success) {
      return apiError(validation.error);
    }

    const { email, fullName, initialState } = validation.data;

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new Error('Email already in use');
    }

    // Create client user
    const newClient = await prisma.user.create({
      data: {
        email,
        full_name: fullName,
        password_hash: '', // Clients will set password on first login
        role: 'CLIENT',
        client_lifecycle_state: initialState as any,
        email_verified: false,
        mfa_enabled: false,
      },
      select: {
        id: true,
        email: true,
        full_name: true,
        client_lifecycle_state: true,
        created_at: true,
      },
    });

    logger.info(
      {
        userId: user.id,
        clientId: newClient.id,
      },
      'Client created'
    );

    return apiResponse(newClient, 201);
  } catch (error) {
    return apiError(error);
  }
}
