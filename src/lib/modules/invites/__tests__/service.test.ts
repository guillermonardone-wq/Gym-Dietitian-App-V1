jest.mock('@/lib/db', () => ({
  prisma: {
    inviteToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
    },
  },
}));

import { prisma } from '@/lib/db';
import {
  createInvite,
  hashInviteToken,
  validateInvite,
  INVITE_TTL_DAYS,
} from '../service';

const db = prisma as unknown as {
  inviteToken: { create: jest.Mock; findUnique: jest.Mock };
};

describe('invite service', () => {
  beforeEach(() => jest.clearAllMocks());

  it('hashes tokens deterministically and never returns the raw token', () => {
    const a = hashInviteToken('abc');
    const b = hashInviteToken('abc');
    expect(a).toBe(b);
    expect(a).not.toBe('abc');
    expect(a).toHaveLength(64); // sha256 hex
  });

  it('createInvite stores only the hash and returns the raw token once', async () => {
    db.inviteToken.create.mockResolvedValue({ id: 'inv-1' });
    const result = await createInvite({ userId: 'u1', createdBy: 'admin' });

    expect(result.rawToken).toBeTruthy();
    const createArgs = db.inviteToken.create.mock.calls[0][0];
    expect(createArgs.data.token_hash).toBe(hashInviteToken(result.rawToken));
    expect(createArgs.data.token_hash).not.toBe(result.rawToken);
    // Expiry ~7 days out
    const days =
      (createArgs.data.expires_at.getTime() - Date.now()) / (24 * 60 * 60 * 1000);
    expect(Math.round(days)).toBe(INVITE_TTL_DAYS);
  });

  it('validateInvite reports not_found for an unknown token', async () => {
    db.inviteToken.findUnique.mockResolvedValue(null);
    expect((await validateInvite('nope')).status).toBe('not_found');
  });

  it('validateInvite reports used for a consumed token', async () => {
    db.inviteToken.findUnique.mockResolvedValue({
      id: 'inv-1',
      user_id: 'u1',
      used_at: new Date(),
      expires_at: new Date(Date.now() + 1000),
      user: { id: 'u1', email: 'a@b.co', full_name: 'A B' },
    });
    expect((await validateInvite('t')).status).toBe('used');
  });

  it('validateInvite reports expired for a past token', async () => {
    db.inviteToken.findUnique.mockResolvedValue({
      id: 'inv-1',
      user_id: 'u1',
      used_at: null,
      expires_at: new Date(Date.now() - 1000),
      user: { id: 'u1', email: 'a@b.co', full_name: 'A B' },
    });
    expect((await validateInvite('t')).status).toBe('expired');
  });

  it('validateInvite returns the client for a valid token', async () => {
    db.inviteToken.findUnique.mockResolvedValue({
      id: 'inv-1',
      user_id: 'u1',
      used_at: null,
      expires_at: new Date(Date.now() + 60_000),
      user: { id: 'u1', email: 'a@b.co', full_name: 'Ada Byron' },
    });
    const result = await validateInvite('t');
    expect(result.status).toBe('valid');
    if (result.status === 'valid') {
      expect(result.invite.userId).toBe('u1');
      expect(result.invite.fullName).toBe('Ada Byron');
    }
  });
});
