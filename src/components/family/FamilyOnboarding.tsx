import { useState, type FormEvent } from 'react';
import { Check, Loader2, LogOut, Mail, Plus, User, Users, X } from 'lucide-react';
import type { PendingUserInvitation } from '../../types/database';

interface FamilyOnboardingProps {
  userEmail: string;
  pendingInvitations: PendingUserInvitation[];
  onCreateFamily: (name: string) => Promise<void>;
  onAcceptInvitation: (invitationId: string) => Promise<void>;
  onDeclineInvitation: (invitationId: string) => Promise<void>;
  onOpenProfile: () => void;
  onSignOut: () => Promise<void>;
}

export function FamilyOnboarding({
  userEmail,
  pendingInvitations,
  onCreateFamily,
  onAcceptInvitation,
  onDeclineInvitation,
  onOpenProfile,
  onSignOut,
}: FamilyOnboardingProps) {
  const [familyName, setFamilyName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [busyInviteId, setBusyInviteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isCreating) return;
    const trimmed = familyName.trim();
    if (!trimmed) {
      setError('Enter a name for your family directory.');
      return;
    }

    setError(null);
    setIsCreating(true);
    try {
      await onCreateFamily(trimmed);
      setFamilyName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create family.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleAccept = async (id: string) => {
    if (busyInviteId) return;
    setBusyInviteId(id);
    try {
      await onAcceptInvitation(id);
    } finally {
      setBusyInviteId(null);
    }
  };

  const handleDecline = async (id: string) => {
    if (busyInviteId) return;
    setBusyInviteId(id);
    try {
      await onDeclineInvitation(id);
    } finally {
      setBusyInviteId(null);
    }
  };

  return (
    <div className="min-h-dvh bg-brand-canvas px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-lg">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary text-white">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-900">Family Contacts</h1>
              <p className="text-xs text-slate-500">{userEmail}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenProfile}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-brand-steel/50 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-brand-cream/60"
            >
              <User className="h-4 w-4" aria-hidden="true" />
              Profile
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-brand-steel/50 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-brand-cream/60"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>

        {pendingInvitations.length > 0 && (
          <section
            aria-labelledby="pending-invites-heading"
            className="mb-6 rounded-2xl border border-brand-steel/60 bg-white p-6 shadow-sm"
          >
            <div className="mb-4 flex items-center gap-2.5">
              <Mail className="h-5 w-5 text-brand-primary" aria-hidden="true" />
              <h2 id="pending-invites-heading" className="text-base font-semibold text-slate-900">
                Pending family invitations
              </h2>
            </div>
            <ul className="space-y-3">
              {pendingInvitations.map((invite) => {
                const isBusy = busyInviteId === invite.id;
                return (
                  <li
                    key={invite.id}
                    className="flex flex-col gap-3 rounded-xl border border-brand-steel/40 bg-brand-cream/45 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-medium text-slate-900">{invite.family_name}</p>
                      <p className="text-xs text-slate-500">
                        Invited as <span className="capitalize">{invite.role}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAccept(invite.id)}
                        className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-primary-hover disabled:opacity-60 sm:flex-initial"
                      >
                        {isBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        )}
                        Accept & Join
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecline(invite.id)}
                        aria-label={`Decline invitation to ${invite.family_name}`}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-60"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section
          aria-labelledby="create-family-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <h2 id="create-family-heading" className="text-lg font-semibold text-slate-900">
            Create your family directory
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Start a private shared address book, then invite your family members by email.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleCreate} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="new-family-name"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Family name <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <input
                id="new-family-name"
                name="family_name"
                type="text"
                required
                maxLength={120}
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                placeholder="e.g. Sharma Family"
                className="field-control min-h-12 w-full rounded-xl border border-brand-steel/60 bg-white px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
              />
            </div>

            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isCreating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              Create Family Directory
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
