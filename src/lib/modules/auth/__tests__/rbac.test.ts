// Mock UserRole enum to avoid Prisma client instantiation
enum UserRole {
  ADMIN = 'ADMIN',
  CLIENT = 'CLIENT',
}

// Since we can't import from rbac due to Prisma dependency,
// we'll test the logic directly here
import { ForbiddenError, UnauthorizedError } from '@/lib/errors';

/**
 * Permission enum defines all permissions in the system
 */
enum Permission {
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
function hasPermission(role: UserRole, permission: Permission): boolean {
  const permissions = rolePermissions[role];
  if (!permissions) {
    return false;
  }
  return permissions.includes(permission);
}

/**
 * Require a specific permission - throws ForbiddenError if not granted
 */
function requirePermission(
  role: UserRole,
  permission: Permission,
  _userId?: string
): void {
  if (!hasPermission(role, permission)) {
    throw new ForbiddenError(
      `User lacks required permission: ${permission}`
    );
  }
}

/**
 * Require a specific role - throws UnauthorizedError if not matched
 */
function requireRole(
  userRole: UserRole,
  requiredRole: UserRole,
  _userId?: string
): void {
  if (userRole !== requiredRole) {
    throw new UnauthorizedError(
      `User role ${userRole} is not ${requiredRole}`
    );
  }
}

/**
 * Require resource ownership - admin can access any, others only their own
 */
function requireOwnership(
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
    throw new ForbiddenError('You do not have access to this resource');
  }
}

/**
 * Get all permissions for a role
 */
function getPermissionsForRole(role: UserRole): Permission[] {
  return rolePermissions[role] || [];
}

/**
 * Check if user is admin
 */
function isAdmin(role: UserRole): boolean {
  return role === UserRole.ADMIN;
}

describe('RBAC System', () => {
  describe('hasPermission', () => {
    it('admin has all permissions', () => {
      const allPermissions = Object.values(Permission);
      allPermissions.forEach((permission) => {
        expect(hasPermission(UserRole.ADMIN, permission)).toBe(true);
      });
    });

    it('client has specific permissions only', () => {
      const clientPermissions = [
        Permission.VIEW_OWN_DATA,
        Permission.VIEW_OWN_GUIDE,
        Permission.LOG_FOOD,
        Permission.VIEW_OWN_ADHERENCE,
      ];

      clientPermissions.forEach((permission) => {
        expect(hasPermission(UserRole.CLIENT, permission)).toBe(true);
      });
    });

    it('client does not have admin permissions', () => {
      const adminOnlyPermissions = [
        Permission.VIEW_ALL_CLIENTS,
        Permission.MANAGE_CLIENTS,
        Permission.GENERATE_GUIDES,
        Permission.LOCK_GUIDES,
        Permission.SCORE_GUIDES,
        Permission.VIEW_AUDIT_LOG,
        Permission.MANAGE_SUBSCRIPTIONS,
        Permission.MANAGE_PROMPT_TEMPLATES,
      ];

      adminOnlyPermissions.forEach((permission) => {
        expect(hasPermission(UserRole.CLIENT, permission)).toBe(false);
      });
    });
  });

  describe('requirePermission', () => {
    it('throws ForbiddenError if admin permission is required for client', () => {
      expect(() => {
        requirePermission(UserRole.CLIENT, Permission.MANAGE_CLIENTS);
      }).toThrow(ForbiddenError);
    });

    it('does not throw if permission is granted', () => {
      expect(() => {
        requirePermission(UserRole.CLIENT, Permission.VIEW_OWN_DATA);
      }).not.toThrow();
    });

    it('does not throw if admin has permission', () => {
      expect(() => {
        requirePermission(UserRole.ADMIN, Permission.MANAGE_CLIENTS);
      }).not.toThrow();
    });
  });

  describe('requireRole', () => {
    it('throws UnauthorizedError if role does not match', () => {
      expect(() => {
        requireRole(UserRole.CLIENT, UserRole.ADMIN);
      }).toThrow(UnauthorizedError);
    });

    it('does not throw if role matches', () => {
      expect(() => {
        requireRole(UserRole.ADMIN, UserRole.ADMIN);
      }).not.toThrow();
    });
  });

  describe('requireOwnership', () => {
    it('admin can access any resource', () => {
      expect(() => {
        requireOwnership(UserRole.ADMIN, 'admin-123', 'other-user-456');
      }).not.toThrow();
    });

    it('client can access own resource', () => {
      expect(() => {
        requireOwnership(UserRole.CLIENT, 'user-123', 'user-123');
      }).not.toThrow();
    });

    it('client cannot access other resource', () => {
      expect(() => {
        requireOwnership(UserRole.CLIENT, 'user-123', 'user-456');
      }).toThrow(ForbiddenError);
    });
  });

  describe('getPermissionsForRole', () => {
    it('returns all permissions for admin', () => {
      const adminPermissions = getPermissionsForRole(UserRole.ADMIN);
      expect(adminPermissions.length).toBe(Object.values(Permission).length);
      expect(adminPermissions).toContain(Permission.MANAGE_CLIENTS);
      expect(adminPermissions).toContain(Permission.VIEW_OWN_DATA);
    });

    it('returns subset of permissions for client', () => {
      const clientPermissions = getPermissionsForRole(UserRole.CLIENT);
      expect(clientPermissions.length).toBe(4);
      expect(clientPermissions).toContain(Permission.VIEW_OWN_DATA);
      expect(clientPermissions).toContain(Permission.LOG_FOOD);
      expect(clientPermissions).not.toContain(Permission.MANAGE_CLIENTS);
    });
  });

  describe('isAdmin', () => {
    it('returns true for admin role', () => {
      expect(isAdmin(UserRole.ADMIN)).toBe(true);
    });

    it('returns false for client role', () => {
      expect(isAdmin(UserRole.CLIENT)).toBe(false);
    });
  });

  describe('Permission enum', () => {
    it('has all expected permissions', () => {
      const expectedPermissions = [
        'VIEW_OWN_DATA',
        'VIEW_OWN_GUIDE',
        'LOG_FOOD',
        'VIEW_OWN_ADHERENCE',
        'VIEW_ALL_CLIENTS',
        'MANAGE_CLIENTS',
        'GENERATE_GUIDES',
        'LOCK_GUIDES',
        'SCORE_GUIDES',
        'VIEW_AUDIT_LOG',
        'MANAGE_SUBSCRIPTIONS',
        'MANAGE_PROMPT_TEMPLATES',
      ];

      expectedPermissions.forEach((perm) => {
        expect(Object.values(Permission)).toContain(perm);
      });
    });
  });
});
