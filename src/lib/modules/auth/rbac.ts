import { UserRole } from '@prisma/client';
import { ForbiddenError, UnauthorizedError } from '@/lib/errors';
import logger from '@/lib/logger';

/**
 * Permission enum defines all permissions in the system
 */
export enum Permission {
  // User own data
  VIEW_OWN_DATA = 'VIEW_OWN_DATA',
  VIEW_OWN_GUIDE = 'VIEW_OWN_GUIDE',
  LOG_FOOD = 'LOG_FOOD',
  VIEW_OWN_ADHERENCE = 'VIEW_OWN_ADHERENCE',

  // Client management
  VIEW_ALL_CLIENTS = 'VIEW_ALL_CLIENTS',
  MANAGE_CLIENTS = 'MANAGE_CLIENTS',

  // Guide management
  GENERATE_GUIDES = 'GENERATE_GUIDES',
  LOCK_GUIDES = 'LOCK_GUIDES',
  SCORE_GUIDES = 'SCORE_GUIDES',

  // System
  VIEW_AUDIT_LOG = 'VIEW_AUDIT_LOG',
  MANAGE_SUBSCRIPTIONS = 'MANAGE_SUBSCRIPTIONS',
  MANAGE_PROMPT_TEMPLATES = 'MANAGE_PROMPT_TEMPLATES',
}

/**
 * Role-permission mapping
 */
const rolePermissions: Record<UserRole, Permission[]> = {
  [UserRole.ADMIN]: Object.values(Permission),
  [UserRole.CLIENT]: [
    Permission.VIEW_OWN_DATA,
    Permission.VIEW_OWN_GUIDE,
    Permission.LOG_FOOD,
    Permission.VIEW_OWN_ADHERENCE,
  ],
};

/**
 * Check if a role has a specific permission
 */
export function hasPermission(role: UserRole, permission: Permission): boolean {
  const permissions = rolePermissions[role];
  if (!permissions) {
    return false;
  }
  return permissions.includes(permission);
}

/**
 * Require a specific permission - throws ForbiddenError if not granted
 */
export function requirePermission(
  role: UserRole,
  permission: Permission,
  userId?: string
): void {
  if (!hasPermission(role, permission)) {
    logger.warn(
      {
        userId,
        permission,
        role,
      },
      'Permission denied'
    );
    throw new ForbiddenError(
      `User lacks required permission: ${permission}`
    );
  }
}

/**
 * Require a specific role - throws UnauthorizedError if not matched
 */
export function requireRole(
  userRole: UserRole,
  requiredRole: UserRole,
  userId?: string
): void {
  if (userRole !== requiredRole) {
    logger.warn(
      {
        userId,
        userRole,
        requiredRole,
      },
      'Role requirement not met'
    );
    throw new UnauthorizedError(
      `User role ${userRole} is not ${requiredRole}`
    );
  }
}

/**
 * Require resource ownership - admin can access any, others only their own
 */
export function requireOwnership(
  userRole: UserRole,
  userId: string,
  resourceOwnerId: string
): void {
  // Admins can access any resource
  if (userRole === UserRole.ADMIN) {
    return;
  }

  // Others must own the resource
  if (userId !== resourceOwnerId) {
    logger.warn(
      {
        userId,
        resourceOwnerId,
      },
      'Resource ownership check failed'
    );
    throw new ForbiddenError('You do not have access to this resource');
  }
}

/**
 * Get all permissions for a role
 */
export function getPermissionsForRole(role: UserRole): Permission[] {
  return rolePermissions[role] || [];
}

/**
 * Check if user is admin
 */
export function isAdmin(role: UserRole): boolean {
  return role === UserRole.ADMIN;
}
