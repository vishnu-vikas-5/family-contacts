import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { getInitials } from '../../lib/contactUtils';
import { supabase } from '../../lib/supabase';
import type { FamilyRole } from '../../types/database';
import { ModalDialog } from '../ui/ModalDialog';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  userEmail: string;
  userName: string;
  userPhone: string;
  createdAt?: string;
  activeFamilyName?: string;
  activeFamilyRole?: FamilyRole;
  isRecoveryMode?: boolean;
  onProfileUpdated: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onNotify: (variant: 'success' | 'error' | 'info', message: string) => void;
}

export function ProfileModal({
  open,
  onClose,
  userEmail,
  userName,
  userPhone,
  createdAt,
  activeFamilyName,
  activeFamilyRole,
  isRecoveryMode = false,
  onProfileUpdated,
  onSignOut,
  onNotify,
}: ProfileModalProps) {
  const [fullName, setFullName] = useState(userName);
  const [phone, setPhone] = useState(userPhone);
  const [email, setEmail] = useState(userEmail);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [isSendingResetLink, setIsSendingResetLink] = useState(false);

  useEffect(() => {
    if (open) {
      setFullName(userName);
      setPhone(userPhone);
      setEmail(userEmail);
      setProfileError(null);
      setNewPassword('');
      setConfirmPassword('');
      setPasswordError(null);
      setShowPasswords(false);
    }
  }, [open, userName, userPhone, userEmail]);

  const handleSaveProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSavingProfile) return;

    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setProfileError('Enter your display name.');
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setProfileError('Enter a valid email address.');
      return;
    }

    setProfileError(null);
    setIsSavingProfile(true);

    try {
      const emailChanged = trimmedEmail.toLowerCase() !== userEmail.toLowerCase();
      const { error } = await supabase.auth.updateUser(
        {
          ...(emailChanged ? { email: trimmedEmail } : {}),
          data: {
            full_name: trimmedName,
            phone: trimmedPhone,
          },
        },
        emailChanged ? { emailRedirectTo: window.location.origin } : undefined
      );

      if (error) throw error;

      await onProfileUpdated();

      if (emailChanged) {
        onNotify(
          'info',
          `Profile saved. Check ${trimmedEmail} to confirm your new email address.`
        );
      } else {
        onNotify('success', 'Profile details updated.');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update profile.';
      setProfileError(message);
      onNotify('error', message);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSavingPassword) return;

    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    setPasswordError(null);
    setIsSavingPassword(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;

      setNewPassword('');
      setConfirmPassword('');
      onNotify('success', 'Password updated successfully.');
      if (isRecoveryMode) {
        onClose();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update password.';
      setPasswordError(message);
      onNotify('error', message);
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (isSendingResetLink || !userEmail) return;
    setIsSendingResetLink(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(userEmail, {
        redirectTo: window.location.origin,
      });
      if (error) throw error;
      onNotify('info', `Password reset link sent to ${userEmail}.`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not send password reset email.';
      onNotify('error', message);
    } finally {
      setIsSendingResetLink(false);
    }
  };

  const formattedMemberSince = createdAt
    ? new Date(createdAt).toLocaleDateString(undefined, {
        month: 'short',
        year: 'numeric',
      })
    : null;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={isRecoveryMode ? 'Reset Your Password' : 'Profile & Account'}
      description={
        isRecoveryMode
          ? 'Enter a new password for your Family Contacts account.'
          : 'Update your personal details, email address, or password.'
      }
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-6">
        {isRecoveryMode && (
          <div className="flex items-start gap-3 rounded-xl border border-brand-steel/60 bg-brand-cream/75 px-4 py-3 text-sm text-slate-800">
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-brand-primary-deep"
              aria-hidden="true"
            />
            <p>
              You opened a password recovery link. Choose a new password below to complete your
              reset.
            </p>
          </div>
        )}

        {/* Account Summary */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-steel/40 bg-brand-cream/35 p-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <div
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-mint/60 text-sm font-semibold text-brand-primary-deep ring-1 ring-brand-steel/40"
            >
              {getInitials(userName || userEmail)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-slate-900">
                {userName || 'Family Member'}
              </p>
              <p className="truncate text-xs text-slate-500">{userEmail}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                {activeFamilyName && activeFamilyRole && (
                  <span className="rounded-full bg-brand-mint/50 px-2 py-0.5 font-medium text-brand-primary-deep capitalize">
                    {activeFamilyName} · {activeFamilyRole}
                  </span>
                )}
                {formattedMemberSince && <span>Joined {formattedMemberSince}</span>}
              </div>
            </div>
          </div>
        </section>

        {/* Password Section (shown first if in recovery mode) */}
        <section
          aria-labelledby="profile-password-heading"
          className="rounded-2xl border border-brand-steel/40 bg-white p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-brand-primary-deep" aria-hidden="true" />
              <h2 id="profile-password-heading" className="text-sm font-semibold text-slate-900">
                Password & Security
              </h2>
            </div>

            {!isRecoveryMode && (
              <button
                type="button"
                disabled={isSendingResetLink}
                onClick={handleSendResetEmail}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-brand-steel/50 bg-brand-cream/40 px-3 py-1.5 text-xs font-medium text-brand-primary-deep transition-colors hover:bg-brand-cream disabled:opacity-60"
              >
                {isSendingResetLink ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Email reset link
              </button>
            )}
          </div>

          {passwordError && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{passwordError}</span>
            </div>
          )}

          <form onSubmit={handleUpdatePassword} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="profile-new-password"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                New password
              </label>
              <p id="profile-password-hint" className="mb-1.5 text-xs text-slate-500">
                Use at least 6 characters.
              </p>
              <div className="relative">
                <input
                  id="profile-new-password"
                  name="new_password"
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoFocus={isRecoveryMode}
                  autoComplete="new-password"
                  aria-describedby="profile-password-hint"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="min-h-11 w-full rounded-xl border border-brand-steel/60 bg-white py-2 pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords((prev) => !prev)}
                  aria-pressed={showPasswords}
                  aria-label={showPasswords ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-1 my-auto inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-brand-mint/30 hover:text-slate-800"
                >
                  {showPasswords ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-confirm-password"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Confirm new password
              </label>
              <input
                id="profile-confirm-password"
                name="confirm_password"
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="min-h-11 w-full rounded-xl border border-brand-steel/60 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isSavingPassword || !newPassword || !confirmPassword}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSavingPassword ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                )}
                Update Password
              </button>
            </div>
          </form>
        </section>

        {/* Personal Details Section */}
        <section
          aria-labelledby="profile-details-heading"
          className="rounded-2xl border border-brand-steel/40 bg-white p-4 sm:p-5"
        >
          <div className="flex items-center gap-2">
            <UserIcon className="h-4 w-4 text-brand-primary-deep" aria-hidden="true" />
            <h2 id="profile-details-heading" className="text-sm font-semibold text-slate-900">
              Personal Details
            </h2>
          </div>

          {profileError && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{profileError}</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="profile-full-name"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Display name <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <input
                id="profile-full-name"
                name="full_name"
                type="text"
                required
                maxLength={120}
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="min-h-11 w-full rounded-xl border border-brand-steel/60 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
              />
            </div>

            <div>
              <label
                htmlFor="profile-phone"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Personal phone number
              </label>
              <input
                id="profile-phone"
                name="phone"
                type="tel"
                maxLength={40}
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Optional (e.g. +91 98765 43210)"
                className="min-h-11 w-full rounded-xl border border-brand-steel/60 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Account email <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <p id="profile-email-hint" className="mb-1.5 text-xs text-slate-500">
                Changing your email sends a confirmation link to the new address.
              </p>
              <input
                id="profile-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                aria-describedby="profile-email-hint"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-brand-steel/60 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isSavingProfile}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand-steel/50 bg-brand-mint/35 px-4 py-2 text-sm font-medium text-brand-primary-deep transition-colors hover:bg-brand-mint/60 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSavingProfile ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
                Save Profile
              </button>
            </div>
          </form>
        </section>

        {/* Sign Out Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-brand-steel/50 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-brand-cream/60"
          >
            Done
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
