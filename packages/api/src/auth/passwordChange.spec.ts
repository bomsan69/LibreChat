import type { PasswordChangeDeps } from './passwordChange';
import { createPasswordChangeService } from './passwordChange';

function createDeps(overrides: Partial<PasswordChangeDeps> = {}): PasswordChangeDeps {
  return {
    store: {
      findUserWithPassword: jest.fn().mockResolvedValue({ password: 'hashed-old' }),
      updateUser: jest.fn().mockResolvedValue(undefined),
    },
    comparePassword: jest.fn().mockResolvedValue(true),
    hashPassword: jest.fn().mockResolvedValue('hashed-new'),
    ...overrides,
  };
}

describe('createPasswordChangeService', () => {
  it('updates the password when the current password matches', async () => {
    const updateUser = jest.fn().mockResolvedValue(undefined);
    const hashPassword = jest.fn().mockResolvedValue('hashed-new');
    const deps = createDeps({
      store: {
        findUserWithPassword: jest.fn().mockResolvedValue({ password: 'hashed-old' }),
        updateUser,
      },
      hashPassword,
    });
    const { changePassword } = createPasswordChangeService(deps);

    const result = await changePassword({
      userId: 'u1',
      currentPassword: 'old-password',
      newPassword: 'new-password-1',
    });

    expect(hashPassword).toHaveBeenCalledWith('new-password-1');
    expect(updateUser).toHaveBeenCalledWith('u1', { password: 'hashed-new' });
    expect(result).toEqual({ status: 200, message: 'Password updated successfully' });
  });

  it('rejects when current and new password are the same', async () => {
    const deps = createDeps();
    const { changePassword } = createPasswordChangeService(deps);

    const result = await changePassword({
      userId: 'u1',
      currentPassword: 'same-password',
      newPassword: 'same-password',
    });

    expect(result).toEqual({
      status: 400,
      message: 'New password must be different from the current password',
      code: 'same_password',
    });
  });

  it('rejects when the current password does not match', async () => {
    const deps = createDeps({ comparePassword: jest.fn().mockResolvedValue(false) });
    const { changePassword } = createPasswordChangeService(deps);

    const result = await changePassword({
      userId: 'u1',
      currentPassword: 'wrong',
      newPassword: 'new-password-1',
    });

    expect(result).toEqual({
      status: 401,
      message: 'Current password is incorrect',
      code: 'current_password_invalid',
    });
  });

  it('treats a comparePassword rejection as a non-match rather than throwing', async () => {
    const deps = createDeps({ comparePassword: jest.fn().mockRejectedValue(new Error('boom')) });
    const { changePassword } = createPasswordChangeService(deps);

    const result = await changePassword({
      userId: 'u1',
      currentPassword: 'old-password',
      newPassword: 'new-password-1',
    });

    expect(result.status).toBe(401);
  });

  it('rejects a social/OIDC-only account that has no password', async () => {
    const deps = createDeps({
      store: {
        findUserWithPassword: jest.fn().mockResolvedValue({ password: undefined }),
        updateUser: jest.fn(),
      },
    });
    const { changePassword } = createPasswordChangeService(deps);

    const result = await changePassword({
      userId: 'u1',
      currentPassword: 'old-password',
      newPassword: 'new-password-1',
    });

    expect(result.status).toBe(400);
    expect(result.code).toBe('local_account_required');
  });

  it('returns 404 when the user cannot be found', async () => {
    const deps = createDeps({
      store: { findUserWithPassword: jest.fn().mockResolvedValue(null), updateUser: jest.fn() },
    });
    const { changePassword } = createPasswordChangeService(deps);

    const result = await changePassword({
      userId: 'missing',
      currentPassword: 'old-password',
      newPassword: 'new-password-1',
    });

    expect(result).toEqual({ status: 404, message: 'User not found' });
  });

  it.each(['', undefined])('requires a current password (value: %p)', async (value) => {
    const deps = createDeps();
    const { changePassword } = createPasswordChangeService(deps);

    const result = await changePassword({
      userId: 'u1',
      currentPassword: value as unknown as string,
      newPassword: 'new-password-1',
    });

    expect(result.status).toBe(400);
    expect(result.code).toBe('invalid_request');
  });

  it('rejects a new password that is only spaces', async () => {
    const deps = createDeps();
    const { changePassword } = createPasswordChangeService(deps);

    const result = await changePassword({
      userId: 'u1',
      currentPassword: 'old-password',
      newPassword: '        ',
    });

    expect(result.status).toBe(400);
    expect(result.code).toBe('invalid_request');
  });

  it('rejects a new password shorter than the configured minimum', async () => {
    const deps = createDeps({ minPasswordLength: 10 });
    const { changePassword } = createPasswordChangeService(deps);

    const result = await changePassword({
      userId: 'u1',
      currentPassword: 'old-password',
      newPassword: 'short1',
    });

    expect(result).toEqual({
      status: 400,
      message: 'Password must be at least 10 characters',
      code: 'password_too_short',
    });
  });

  it('rejects a new password longer than 128 characters', async () => {
    const deps = createDeps();
    const { changePassword } = createPasswordChangeService(deps);

    const result = await changePassword({
      userId: 'u1',
      currentPassword: 'old-password',
      newPassword: 'a'.repeat(129),
    });

    expect(result.status).toBe(400);
    expect(result.code).toBe('password_too_long');
  });

  it('defaults the minimum password length to 8 when not configured', async () => {
    const deps = createDeps();
    delete (deps as Partial<PasswordChangeDeps>).minPasswordLength;
    const { changePassword } = createPasswordChangeService(deps);

    const result = await changePassword({
      userId: 'u1',
      currentPassword: 'old-password',
      newPassword: 'short1',
    });

    expect(result).toEqual({
      status: 400,
      message: 'Password must be at least 8 characters',
      code: 'password_too_short',
    });
  });
});
