export type PasswordChangeErrorCode =
  | 'current_password_invalid'
  | 'invalid_request'
  | 'local_account_required'
  | 'password_too_long'
  | 'password_too_short'
  | 'same_password';

export interface PasswordChangeResult {
  status: number;
  message: string;
  code?: PasswordChangeErrorCode;
}

interface UserWithPassword {
  password?: string;
}

export interface PasswordChangeStore {
  /** Must select the password field, which the User schema otherwise excludes by default. */
  findUserWithPassword: (userId: string) => Promise<UserWithPassword | null>;
  updateUser: (userId: string, update: { password: string }) => Promise<unknown>;
}

export interface PasswordChangeDeps {
  store: PasswordChangeStore;
  comparePassword: (user: UserWithPassword, candidatePassword: string) => Promise<boolean>;
  hashPassword: (plain: string) => Promise<string>;
  /** Mirrors the self-service registration form's own minimum; defaults to 8. */
  minPasswordLength?: number;
}

export interface ChangePasswordInput {
  userId: string;
  currentPassword: string;
  newPassword: string;
}

const MAX_PASSWORD_LENGTH = 128;

export function createPasswordChangeService(deps: PasswordChangeDeps): {
  changePassword: (input: ChangePasswordInput) => Promise<PasswordChangeResult>;
} {
  const { store, comparePassword, hashPassword, minPasswordLength = 8 } = deps;

  async function changePassword({
    userId,
    currentPassword,
    newPassword,
  }: ChangePasswordInput): Promise<PasswordChangeResult> {
    if (!currentPassword || !newPassword) {
      return {
        status: 400,
        message: 'Current and new password are required',
        code: 'invalid_request',
      };
    }
    if (newPassword.trim().length === 0) {
      return { status: 400, message: 'Password cannot be only spaces', code: 'invalid_request' };
    }
    if (newPassword.length < minPasswordLength) {
      return {
        status: 400,
        message: `Password must be at least ${minPasswordLength} characters`,
        code: 'password_too_short',
      };
    }
    if (newPassword.length > MAX_PASSWORD_LENGTH) {
      return {
        status: 400,
        message: `Password must not exceed ${MAX_PASSWORD_LENGTH} characters`,
        code: 'password_too_long',
      };
    }

    const user = await store.findUserWithPassword(userId);
    if (!user) {
      return { status: 404, message: 'User not found' };
    }
    if (!user.password) {
      return {
        status: 400,
        message:
          'This account signs in through a social or single sign-on provider and has no password to change',
        code: 'local_account_required',
      };
    }

    const matches = await comparePassword(user, currentPassword).catch(() => false);
    if (!matches) {
      return {
        status: 401,
        message: 'Current password is incorrect',
        code: 'current_password_invalid',
      };
    }

    if (newPassword === currentPassword) {
      return {
        status: 400,
        message: 'New password must be different from the current password',
        code: 'same_password',
      };
    }

    const hashed = await hashPassword(newPassword);
    await store.updateUser(userId, { password: hashed });
    return { status: 200, message: 'Password updated successfully' };
  }

  return { changePassword };
}
