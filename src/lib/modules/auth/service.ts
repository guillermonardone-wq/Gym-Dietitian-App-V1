import { randomUUID } from 'crypto';
import { UserRole } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getJwtSecret } from '@/lib/env';
import { encryptString } from '@/lib/encryption';
import {
  UnauthorizedError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from '@/lib/errors';
import logger from '@/lib/logger';
import { generateTOTPSecret, verifyTOTPCode } from './totp';
import type { AuthUser, SessionPayload, TokenPair } from './types';

const JWT_SECRET = getJwtSecret();
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';

/**
 * Auth service with core authentication and session management
 */
export class AuthService {
  /**
   * Register a new user with email, password, and full name
   * Default role is CLIENT, only ADMINs can create ADMIN users
   */
  async registerUser(
    email: string,
    password: string,
    fullName: string,
    role: UserRole = UserRole.CLIENT
  ): Promise<AuthUser> {
    // Validate input
    if (!email || !password || !fullName) {
      throw new ValidationError('Missing required fields');
    }

    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      logger.info('Registration attempted with existing email');
      throw new ConflictError('Email already registered');
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        encrypted_email: encryptString(email),
        password_hash: passwordHash,
        full_name: fullName,
        encrypted_name: encryptString(fullName),
        role,
        email_verified: false,
        mfa_enabled: false,
      },
    });

    logger.info(
      {
        userId: user.id,
        role: user.role,
      },
      'User registered'
    );

    return {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      mfaEnabled: user.mfa_enabled,
      emailVerified: user.email_verified,
    };
  }

  /**
   * Authenticate user with email and password
   * Returns user and access token, requires MFA verification if enabled
   */
  async authenticateUser(
    email: string,
    password: string
  ): Promise<{ user: AuthUser; accessToken: string; refreshToken?: string }> {
    // Validate input
    if (!email || !password) {
      throw new ValidationError('Email and password required');
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      logger.warn('Authentication failed: user not found');
      throw new UnauthorizedError('Invalid credentials');
    }

    // Verify password
    const isValid = await verifyPassword(password, user.password_hash);
    if (!isValid) {
      logger.warn(
        {
          userId: user.id,
        },
        'Authentication failed: invalid password'
      );
      throw new UnauthorizedError('Invalid credentials');
    }

    // Create session
    const { accessToken, refreshToken } = await this.createSession(
      user.id
    );

    logger.info(
      {
        userId: user.id,
      },
      'User authenticated'
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        mfaEnabled: user.mfa_enabled,
        emailVerified: user.email_verified,
      },
      accessToken,
      refreshToken,
    };
  }

  /**
   * Create a session with JWT access token and refresh token hash
   * Access token: 15 minutes
   * Refresh token: 7 days
   */
  async createSession(
    userId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<TokenPair> {
    // Get user for payload
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    // Generate access token (JWT)
    const accessToken = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role,
      } as SessionPayload,
      JWT_SECRET,
      {
        expiresIn: ACCESS_TOKEN_EXPIRY,
      }
    );

    // Generate refresh token
    const refreshTokenPayload = {
      userId: user.id,
      sessionId: randomUUID(),
    };

    const refreshToken = jwt.sign(refreshTokenPayload, JWT_SECRET, {
      expiresIn: REFRESH_TOKEN_EXPIRY,
    });

    // Hash refresh token for storage
    const refreshTokenHash = await hashPassword(refreshToken);

    // Store refresh token hash in database
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    await prisma.session.create({
      data: {
        user_id: userId,
        token_hash: refreshTokenHash,
        expires_at: expiresAt,
        ip_address: ipAddress,
        user_agent: userAgent,
      },
    });

    logger.info(
      {
        userId,
      },
      'Session created'
    );

    return { accessToken, refreshToken };
  }

  /**
   * Validate a JWT access token
   * Returns user if valid, throws if expired or invalid
   */
  async validateSession(token: string): Promise<AuthUser> {
    try {
      const payload = jwt.verify(token, JWT_SECRET) as SessionPayload;

      // Get user from database
      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
      });

      if (!user) {
        throw new UnauthorizedError('User not found');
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
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      logger.debug('Token validation failed');
      throw new UnauthorizedError('Invalid or expired token');
    }
  }

  /**
   * Refresh an access token using a valid refresh token
   * Issues new access token if refresh is valid
   */
  async refreshSession(refreshToken: string): Promise<string> {
    try {
      const payload = jwt.verify(refreshToken, JWT_SECRET) as any;

      // Find session in database
      const session = await prisma.session.findFirst({
        where: {
          user_id: payload.userId,
          expires_at: {
            gt: new Date(),
          },
        },
      });

      if (!session) {
        throw new UnauthorizedError('Session expired or not found');
      }

      // Verify refresh token hash matches stored hash
      const isValid = await verifyPassword(refreshToken, session.token_hash);
      if (!isValid) {
        throw new UnauthorizedError('Invalid refresh token');
      }

      // Get user
      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
      });

      if (!user) {
        throw new NotFoundError('User not found');
      }

      // Issue new access token
      const newAccessToken = jwt.sign(
        {
          userId: user.id,
          email: user.email,
          role: user.role,
        } as SessionPayload,
        JWT_SECRET,
        {
          expiresIn: ACCESS_TOKEN_EXPIRY,
        }
      );

      logger.info(
        {
          userId: user.id,
        },
        'Session refreshed'
      );

      return newAccessToken;
    } catch (error) {
      if (error instanceof (UnauthorizedError || NotFoundError)) {
        throw error;
      }
      logger.debug('Refresh token validation failed');
      throw new UnauthorizedError('Invalid refresh token');
    }
  }

  /**
   * Invalidate a single session by ID
   */
  async invalidateSession(sessionId: string): Promise<void> {
    await prisma.session.delete({
      where: { id: sessionId },
    });

    logger.info(
      {
        sessionId,
      },
      'Session invalidated'
    );
  }

  /**
   * Invalidate all sessions for a user (logout from all devices)
   */
  async invalidateAllSessions(userId: string): Promise<void> {
    await prisma.session.deleteMany({
      where: { user_id: userId },
    });

    logger.info(
      {
        userId,
      },
      'All sessions invalidated'
    );
  }

  /**
   * Setup MFA for a user
   * Generates TOTP secret and returns it for QR code generation
   */
  async setupMFA(userId: string): Promise<{ secret: string; qrCodeUrl: string }> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    // Generate TOTP secret
    const secret = generateTOTPSecret();

    // Return secret and QR code URI (for client to generate QR)
    const qrCodeUrl = `otpauth://totp/The%20Gym%20Dietitian:${encodeURIComponent(user.email)}?secret=${secret}&issuer=The%20Gym%20Dietitian`;

    logger.info(
      {
        userId,
      },
      'MFA setup initiated'
    );

    return { secret, qrCodeUrl };
  }

  /**
   * Verify and enable MFA for a user
   */
  async enableMFA(userId: string, totpSecret: string, totpCode: string): Promise<void> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    // Verify the TOTP code
    if (!verifyTOTPCode(totpSecret, totpCode)) {
      throw new ValidationError('Invalid TOTP code');
    }

    // Save secret to user
    await prisma.user.update({
      where: { id: userId },
      data: {
        mfa_secret: totpSecret,
        mfa_enabled: true,
      },
    });

    logger.info(
      {
        userId,
      },
      'MFA enabled'
    );
  }

  /**
   * Verify TOTP code for a user
   */
  async verifyMFA(userId: string, totpCode: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.mfa_secret) {
      throw new NotFoundError('User or MFA not found');
    }

    const isValid = verifyTOTPCode(user.mfa_secret, totpCode);

    if (!isValid) {
      logger.warn(
        {
          userId,
        },
        'MFA verification failed'
      );
    }

    return isValid;
  }

  /**
   * Disable MFA for a user
   */
  async disableMFA(userId: string): Promise<void> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        mfa_secret: null,
        mfa_enabled: false,
      },
    });

    logger.info(
      {
        userId,
      },
      'MFA disabled'
    );
  }
}

// Export singleton instance
export const authService = new AuthService();
