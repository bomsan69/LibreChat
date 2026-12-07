import { useState } from 'react';
import {
  Button,
  Label,
  OGDialog,
  OGDialogClose,
  OGDialogContent,
  OGDialogDescription,
  OGDialogFooter,
  OGDialogHeader,
  OGDialogTitle,
  OGDialogTrigger,
  SecretInput,
  Spinner,
  useToastContext,
} from '@librechat/client';
import type { ChangePasswordErrorCode } from 'librechat-data-provider';
import type { FormEvent } from 'react';
import type { TranslationKeys } from '~/hooks';
import { useChangePasswordMutation } from '~/data-provider';
import { getResponseErrorCode } from '~/utils';
import { useLocalize } from '~/hooks';

const errorKeys: Partial<Record<ChangePasswordErrorCode, TranslationKeys>> = {
  current_password_invalid: 'com_ui_password_change_error_current',
  invalid_request: 'com_ui_password_change_error_invalid',
  local_account_required: 'com_ui_password_change_error_local',
  password_too_long: 'com_ui_password_change_error_too_long',
  password_too_short: 'com_ui_password_change_error_too_short',
  same_password: 'com_ui_password_change_error_same',
};

export default function ChangePassword() {
  const localize = useLocalize();
  const { showToast } = useToastContext();
  const [isOpen, setIsOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorKey, setErrorKey] = useState<TranslationKeys>();

  const resetFields = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const mutation = useChangePasswordMutation({
    onSuccess: () => {
      showToast({ message: localize('com_ui_password_change_success') });
      setIsOpen(false);
      resetFields();
      setErrorKey(undefined);
    },
    onError: (error) => {
      const code = getResponseErrorCode<ChangePasswordErrorCode>(error);
      setErrorKey(
        (code ? errorKeys[code] : undefined) ?? 'com_ui_password_change_error_unexpected',
      );
    },
  });

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    setErrorKey(undefined);
    if (!open) {
      resetFields();
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorKey(undefined);
    if (newPassword !== confirmPassword) {
      setErrorKey('com_ui_password_change_error_mismatch');
      return;
    }
    mutation.mutate({ currentPassword, newPassword });
  };

  const canSubmit =
    currentPassword.length > 0 &&
    newPassword.length > 0 &&
    confirmPassword.length > 0 &&
    !mutation.isLoading;

  return (
    <OGDialog open={isOpen} onOpenChange={handleOpenChange}>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <Label id="change-password-label">
            {localize('com_ui_settings_label_change_password')}
          </Label>
        </div>
        <OGDialogTrigger asChild>
          <Button aria-label={localize('com_ui_password_change_title')} variant="outline">
            {localize('com_ui_password_change_button')}
          </Button>
        </OGDialogTrigger>
      </div>
      <OGDialogContent
        id="change-password-dialog"
        className="w-11/12 max-w-md"
        showCloseButton={false}
      >
        <OGDialogHeader>
          <OGDialogTitle>{localize('com_ui_password_change_title')}</OGDialogTitle>
          <OGDialogDescription>
            {localize('com_ui_password_change_description')}
          </OGDialogDescription>
        </OGDialogHeader>
        <form id="change-password-form" className="space-y-5" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="current-password" className="font-medium">
              {localize('com_ui_password_change_current_password')}
            </Label>
            <SecretInput
              id="current-password"
              autoComplete="current-password"
              maxLength={128}
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              disabled={mutation.isLoading}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-password" className="font-medium">
              {localize('com_ui_password_change_new_password')}
            </Label>
            <SecretInput
              id="new-password"
              autoComplete="new-password"
              maxLength={128}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              disabled={mutation.isLoading}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-new-password" className="font-medium">
              {localize('com_ui_password_change_confirm_password')}
            </Label>
            <SecretInput
              id="confirm-new-password"
              autoComplete="new-password"
              maxLength={128}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              disabled={mutation.isLoading}
              required
            />
          </div>
          {errorKey && (
            <p id="change-password-error" className="text-text-destructive text-sm" role="alert">
              {localize(errorKey)}
            </p>
          )}
        </form>
        <OGDialogFooter>
          <OGDialogClose asChild>
            <Button type="button" variant="outline">
              {localize('com_ui_cancel')}
            </Button>
          </OGDialogClose>
          <Button type="submit" form="change-password-form" variant="submit" disabled={!canSubmit}>
            {mutation.isLoading && <Spinner className="size-4" aria-hidden="true" />}
            {localize(
              mutation.isLoading ? 'com_ui_password_change_saving' : 'com_ui_password_change_save',
            )}
          </Button>
        </OGDialogFooter>
      </OGDialogContent>
    </OGDialog>
  );
}
