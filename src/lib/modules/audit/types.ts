/**
 * Audit Logging Types
 */

export enum AuditAction {
  PHI_ACCESS = 'PHI_ACCESS',
  PHI_UPDATE = 'PHI_UPDATE',
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  GUIDE_GENERATED = 'GUIDE_GENERATED',
  GUIDE_LOCKED = 'GUIDE_LOCKED',
  GUIDE_VIEWED = 'GUIDE_VIEWED',
  INTAKE_SUBMITTED = 'INTAKE_SUBMITTED',
  CLASSIFICATION_OVERRIDE = 'CLASSIFICATION_OVERRIDE',
  ADMIN_ACTION = 'ADMIN_ACTION',
  LIFECYCLE_TRANSITION = 'LIFECYCLE_TRANSITION',
  FOOD_LOGGED = 'FOOD_LOGGED',
  SUBSCRIPTION_CHANGED = 'SUBSCRIPTION_CHANGED',
}

/**
 * Parameters for logging an action
 */
export interface LogActionParams {
  userId: string;
  action: AuditAction;
  resourceType: string;
  resourceId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, any>;
}

/**
 * Audit log entry (immutable)
 */
export interface AuditLogEntry {
  id: string;
  user_id: string;
  action: AuditAction;
  resource_type: string;
  resource_id?: string;
  ip_address?: string;
  user_agent?: string;
  metadata?: Record<string, any>;
  created_at: Date;
}

/**
 * Query filters for audit log retrieval
 */
export interface AuditLogQueryFilters {
  userId?: string;
  action?: AuditAction;
  resourceType?: string;
  dateRange?: {
    startDate: Date;
    endDate: Date;
  };
  pagination?: {
    limit: number;
    offset: number;
  };
}

/**
 * Query result
 */
export interface AuditLogQueryResult {
  entries: AuditLogEntry[];
  total: number;
  limit: number;
  offset: number;
}

/**
 * Sensitive fields that should NEVER be logged
 * PHI (Protected Health Information) and PII (Personally Identifiable Information)
 */
export const SENSITIVE_FIELDS = [
  'email',
  'name',
  'full_name',
  'phone',
  'password',
  'password_hash',
  'mfa_secret',
  'ssn',
  'date_of_birth',
  'medical_conditions',
  'health_data',
  'credit_card',
  'bank_account',
  'encrypted_email',
  'encrypted_name',
];
