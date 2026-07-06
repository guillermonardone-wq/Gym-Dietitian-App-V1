/**
 * Audit Logging Service
 *
 * - Logs immutable audit records
 * - Never logs PHI (Protected Health Information) or PII
 * - APPEND-ONLY: No update or delete functions
 * - Access control: getAuditLog requires ADMIN role
 * - Records WHO accessed WHAT and WHEN, but never the actual content
 */

import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import {
  AuditAction,
  LogActionParams,
  AuditLogEntry,
  AuditLogQueryFilters,
  AuditLogQueryResult,
  SENSITIVE_FIELDS,
} from './types';

/**
 * Audit logging service
 */
export class AuditService {
  /**
   * Log an action (immutable append-only operation)
   *
   * @param params - Action parameters
   * @throws Error if metadata contains sensitive data
   */
  async logAction(params: LogActionParams): Promise<AuditLogEntry> {
    const { userId, action, resourceType, resourceId, ipAddress, userAgent, metadata } = params;

    // Validate that metadata doesn't contain sensitive information
    if (metadata) {
      this.validateNoSensitiveData(metadata);
    }

    // Create immutable audit log entry
    const entry = await prisma.auditLog.create({
      data: {
        user_id: userId,
        action,
        resource_type: resourceType,
        resource_id: resourceId,
        ip_address: ipAddress,
        user_agent: userAgent,
        metadata: metadata ? (metadata as Prisma.InputJsonObject) : undefined,
      },
    });

    return this.mapToAuditLogEntry(entry);
  }

  /**
   * Query audit logs (ADMIN ONLY)
   *
   * @param filters - Query filters
   * @param adminUserId - ID of the admin user making the request
   * @throws Error if user is not an admin
   */
  async getAuditLog(filters: AuditLogQueryFilters, adminUserId: string): Promise<AuditLogQueryResult> {
    // Verify user is admin
    const adminUser = await prisma.user.findUnique({
      where: { id: adminUserId },
    });

    if (!adminUser || adminUser.role !== 'ADMIN') {
      throw new Error('Access denied: Only admins can query audit logs');
    }

    // Build query
    const where: any = {};

    if (filters.userId) {
      where.user_id = filters.userId;
    }

    if (filters.action) {
      where.action = filters.action;
    }

    if (filters.resourceType) {
      where.resource_type = filters.resourceType;
    }

    if (filters.dateRange) {
      where.created_at = {
        gte: filters.dateRange.startDate,
        lte: filters.dateRange.endDate,
      };
    }

    // Get total count
    const total = await prisma.auditLog.count({ where });

    // Get paginated results
    const limit = filters.pagination?.limit || 100;
    const offset = filters.pagination?.offset || 0;

    const entries = await prisma.auditLog.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: limit,
      skip: offset,
    });

    return {
      entries: entries.map((e) => this.mapToAuditLogEntry(e)),
      total,
      limit,
      offset,
    };
  }

  /**
   * Get audit logs for a specific user (that user can view their own audit trail)
   *
   * @param userId - User ID to query logs for
   * @param requestingUserId - User making the request
   */
  async getUserAuditLog(
    userId: string,
    requestingUserId: string,
    filters?: Omit<AuditLogQueryFilters, 'userId'>,
  ): Promise<AuditLogQueryResult> {
    // Users can only view their own logs unless they're admin
    const requestingUser = await prisma.user.findUnique({
      where: { id: requestingUserId },
    });

    if (!requestingUser) {
      throw new Error('User not found');
    }

    if (requestingUser.role !== 'ADMIN' && requestingUserId !== userId) {
      throw new Error('Access denied: Cannot view other users\' audit logs');
    }

    // Query with userId included
    return this.getAuditLog({ ...filters, userId }, requestingUserId);
  }

  /**
   * Validate that metadata doesn't contain sensitive information
   *
   * @throws Error if sensitive data is detected
   */
  private validateNoSensitiveData(data: any): void {
    if (!data || typeof data !== 'object') {
      return;
    }

    const flattenedData = this.flattenObject(data);

    for (const [key, value] of Object.entries(flattenedData)) {
      // Check if key name matches sensitive field patterns
      const lowerKey = key.toLowerCase();
      for (const sensitiveField of SENSITIVE_FIELDS) {
        if (lowerKey.includes(sensitiveField.toLowerCase())) {
          throw new Error(
            `Cannot log audit entry with sensitive field: ${key}. This may contain PHI or PII.`,
          );
        }
      }

      // Check for common patterns in values (emails, phone numbers, etc.)
      if (typeof value === 'string') {
        // Email pattern
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          throw new Error('Cannot log email addresses in audit metadata');
        }

        // Phone pattern (basic)
        if (/^\d{3}-?\d{3}-?\d{4}$/.test(value)) {
          throw new Error('Cannot log phone numbers in audit metadata');
        }

        // SSN pattern
        if (/^\d{3}-?\d{2}-?\d{4}$/.test(value)) {
          throw new Error('Cannot log SSN in audit metadata');
        }
      }
    }
  }

  /**
   * Flatten nested object for easier validation
   */
  private flattenObject(
    obj: any,
    prefix = '',
  ): Record<string, any> {
    const flattened: Record<string, any> = {};

    for (const key in obj) {
      if (!obj.hasOwnProperty(key)) continue;

      const value = obj[key];
      const newKey = prefix ? `${prefix}.${key}` : key;

      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        Object.assign(flattened, this.flattenObject(value, newKey));
      } else {
        flattened[newKey] = value;
      }
    }

    return flattened;
  }

  /**
   * Map Prisma AuditLog to AuditLogEntry
   */
  private mapToAuditLogEntry(entry: any): AuditLogEntry {
    return {
      id: entry.id,
      user_id: entry.user_id,
      action: entry.action as AuditAction,
      resource_type: entry.resource_type,
      resource_id: entry.resource_id || undefined,
      ip_address: entry.ip_address || undefined,
      user_agent: entry.user_agent || undefined,
      metadata: entry.metadata || undefined,
      created_at: entry.created_at,
    };
  }
}

// Export singleton instance
export const auditService = new AuditService();
