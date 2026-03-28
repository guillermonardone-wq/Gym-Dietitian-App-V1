import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import {
  requireAdmin,
  apiResponse,
  apiError,
  parsePagination,
} from '@/lib/api/helpers';
import { Permission } from '@/lib/modules/auth/rbac';
import { requirePermission } from '@/lib/modules/auth/rbac';
import logger from '@/lib/logger';

/**
 * GET /api/audit
 * Query audit log with filters (admin only)
 */
export async function GET(request: NextRequest) {
  try {
    // Require admin
    const user = await requireAdmin(request);

    // Check permission
    requirePermission(user.role, Permission.VIEW_AUDIT_LOG, user.id);

    // Parse query parameters
    const searchParams = request.nextUrl.searchParams;
    const { page, limit } = parsePagination(searchParams);

    const userId = searchParams.get('userId') || undefined;
    const action = searchParams.get('action') || undefined;
    const resourceType = searchParams.get('resourceType') || undefined;
    const startDate = searchParams.get('startDate') ? new Date(searchParams.get('startDate')!) : undefined;
    const endDate = searchParams.get('endDate') ? new Date(searchParams.get('endDate')!) : undefined;

    // Validate dates
    if (startDate && isNaN(startDate.getTime())) {
      throw new Error('Invalid startDate format');
    }

    if (endDate && isNaN(endDate.getTime())) {
      throw new Error('Invalid endDate format');
    }

    // Build where clause
    const where: any = {};

    if (userId) {
      where.user_id = userId;
    }

    if (action) {
      where.action = action;
    }

    if (resourceType) {
      where.resource_type = resourceType;
    }

    if (startDate || endDate) {
      where.created_at = {};
      if (startDate) {
        where.created_at.gte = startDate;
      }
      if (endDate) {
        where.created_at.lte = endDate;
      }
    }

    // Get total count
    const total = await prisma.auditLog.count({ where });

    // Get audit logs
    const logs = await prisma.auditLog.findMany({
      where,
      select: {
        id: true,
        user_id: true,
        action: true,
        resource_type: true,
        resource_id: true,
        ip_address: true,
        user_agent: true,
        metadata: true,
        created_at: true,
        user: {
          select: {
            email: true,
            full_name: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });

    logger.info(
      {
        userId: user.id,
        queryUserId: userId,
        action,
        resourceType,
        count: logs.length,
        total,
      },
      'Audit logs retrieved'
    );

    return apiResponse(
      {
        logs,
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
