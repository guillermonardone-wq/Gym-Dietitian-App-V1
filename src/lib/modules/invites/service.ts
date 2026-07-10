import { createHash, randomBytes } from 'node:crypto';
import { prisma } from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import { NotFoundError, ValidationError } from '@/lib/errors';
import { ClientLifecycleState } from '@/lib/modules/lifecycle/types';
import { transition } from '@/lib/modules/lifecycle/machine';
import logger from '@/lib/logger';

/** Invite tokens are valid for 7 days. */
export const INVITE_TTL_DAYS = 7;

/**
 * Hash a raw invite token for storage/lookup. We never store the raw token —
 * only its SHA-256 hash, the same way session/refresh tokens are handled.
 */
export function hashInviteToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export type InviteValidation =
  | { status: 'valid'; invite: { id: string; userId: string; email: string; fullName: string } }
  | { status: 'expired' }
  | { status: 'used' }
  | { status: 'not_found' };

/**
 * Create a single-use, 7-day invite for a client. Returns the RAW token
 * exactly once (only its hash is persisted).
 */
export async function createInvite(params: {
  userId: string;
  createdBy: string;
  notes?: string;
}): Promise<{ rawToken: string; expiresAt: Date; inviteId: string }> {
  const rawToken = randomBytes(32).toString('base64url');
  const tokenHash = hashInviteToken(rawToken);
  const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);

  const invite = await prisma.inviteToken.create({
    data: {
      user_id: params.userId,
      token_hash: tokenHash,
      expires_at: expiresAt,
      created_by: params.createdBy,
      notes: params.notes,
    },
    select: { id: true },
  });

  logger.info(
    { inviteId: invite.id, userId: params.userId, createdBy: params.createdBy },
    'Invite token created'
  );

  return { rawToken, expiresAt, inviteId: invite.id };
}

/**
 * Validate a raw invite token without consuming it. Distinguishes not-found,
 * used, and expired so the UI can show a clear message.
 */
export async function validateInvite(rawToken: string): Promise<InviteValidation> {
  const tokenHash = hashInviteToken(rawToken);
  const invite = await prisma.inviteToken.findUnique({
    where: { token_hash: tokenHash },
    include: { user: { select: { id: true, email: true, full_name: true } } },
  });

  if (!invite) return { status: 'not_found' };
  if (invite.used_at) return { status: 'used' };
  if (invite.expires_at.getTime() < Date.now()) return { status: 'expired' };

  return {
    status: 'valid',
    invite: {
      id: invite.id,
      userId: invite.user_id,
      email: invite.user.email,
      fullName: invite.user.full_name,
    },
  };
}

/**
 * Accept an invite: set the client's password, mark the invite used, and move
 * the client into intake_started via the lifecycle state machine. Single-use
 * enforced by an atomic used_at guard.
 */
export async function acceptInvite(params: {
  rawToken: string;
  password: string;
}): Promise<{ userId: string; email: string }> {
  const validation = await validateInvite(params.rawToken);
  if (validation.status !== 'valid') {
    throw new ValidationError(
      validation.status === 'expired'
        ? 'This invite link has expired. Ask Sandra for a new one.'
        : validation.status === 'used'
          ? 'This invite link has already been used. Sign in instead.'
          : 'This invite link is not valid.'
    );
  }

  if (!params.password || params.password.length < 8) {
    throw new ValidationError('Choose a password of at least 8 characters.');
  }

  const passwordHash = await hashPassword(params.password);
  const tokenHash = hashInviteToken(params.rawToken);

  // Atomically consume the invite (guard on used_at = null) and set password.
  const consumed = await prisma.$transaction(async (tx) => {
    const updatedInvite = await tx.inviteToken.updateMany({
      where: { token_hash: tokenHash, used_at: null },
      data: { used_at: new Date() },
    });
    if (updatedInvite.count === 0) {
      // Lost the race — another request consumed it first.
      return null;
    }
    await tx.user.update({
      where: { id: validation.invite.userId },
      data: { password_hash: passwordHash, email_verified: true },
    });
    return true;
  });

  if (!consumed) {
    throw new ValidationError('This invite link has already been used.');
  }

  // Move the client into intake_started (signed -> intake_started) using the
  // state machine. The client is the actor for their own acceptance.
  const user = await prisma.user.findUnique({
    where: { id: validation.invite.userId },
    select: { client_lifecycle_state: true },
  });
  if (!user) {
    throw new NotFoundError('Client not found.');
  }
  if (user.client_lifecycle_state === ClientLifecycleState.SIGNED) {
    await transition(
      validation.invite.userId,
      ClientLifecycleState.INTAKE_STARTED,
      validation.invite.userId,
      'Invite accepted; intake started'
    );
  }

  logger.info(
    { userId: validation.invite.userId },
    'Invite accepted; client provisioned for intake'
  );

  return { userId: validation.invite.userId, email: validation.invite.email };
}
