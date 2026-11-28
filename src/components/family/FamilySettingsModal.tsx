import { useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Crown,
  Loader2,
  MailPlus,
  Plus,
  Shield,
  Trash2,
  UserMinus,
} from 'lucide-react';
import { ModalDialog } from '../ui/ModalDialog';
import type {
  Family,
  FamilyInvitation,
  FamilyMemberProfile,
  FamilyRole,
  PendingUserInvitation,
} from '../../types/database';

interface FamilySettingsModalProps {
  open: boolean;
  onClose: () => void;
  family: Family;
  currentUserId: string;
  members: FamilyMemberProfile[];
  invitations: FamilyInvitation[];
  myPendingInvitations: PendingUserInvitation[];
  onRenameFamily: (name: string) => Promise<void>;
  onInviteMember: (email: string, role: FamilyRole) => Promise<void>;
  onRevokeInvitation: (invitationId: string) => Promise<void>;
  onUpdateMemberRole: (memberId: string, role: FamilyRole) => Promise<void>;
  onRemoveMember: (memberId: string) => Promise<void>;
  onCreateAnotherFamily: (name: string) => Promise<void>;
  onAcceptPendingInvitation: (invitationId: string) => Promise<void>;
  onNotify: (variant: 'success' | 'error' | 'info', message: string) => void;
}

export function FamilySettingsModal({
  open,
  onClose,
  family,
  currentUserId,
  members,
  invitations,
  myPendingInvitations,
  onRenameFamily,
  onInviteMember,
  onRevokeInvitation,
  onUpdateMemberRole,
  onRemoveMember,
  onCreateAnotherFamily,
  onAcceptPendingInvitation,
  onNotify,
}: FamilySettingsModalProps) {
  const currentMembership = members.find((m) => m.user_id === currentUserId);
  const isAdmin = currentMembership?.role === 'admin';

  const [familyNameDraft, setFamilyNameDraft] = useState(family.name);
  const [isRenaming, setIsRenaming] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<FamilyRole>('member');
  const [isInviting, setIsInviting] = useState(false);

  const [newFamilyName, setNewFamilyName] = useState('');
  const [isCreatingFamily, setIsCreatingFamily] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);

  const pendingFamilyInvites = invitations.filter((inv) => inv.status === 'pending');

  const handleRenameSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isAdmin || isRenaming) return;
    const trimmed = familyNameDraft.trim();
    if (!trimmed || trimmed === family.name) return;

    setIsRenaming(true);
    try {
      await onRenameFamily(trimmed);
    } finally {
      setIsRenaming(false);
    }
  };

  const handleInviteSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isAdmin || isInviting) return;
    const trimmed = inviteEmail.trim().toLowerCase();
    if (!trimmed) return;

    setIsInviting(true);
    try {
      await onInviteMember(trimmed, inviteRole);
      setInviteEmail('');
      setInviteRole('member');
    } finally {
      setIsInviting(false);
    }
  };

  const handleCreateFamilySubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isCreatingFamily) return;
    const trimmed = newFamilyName.trim();
    if (!trimmed) return;

    setIsCreatingFamily(true);
    try {
      await onCreateAnotherFamily(trimmed);
      setNewFamilyName('');
    } finally {
      setIsCreatingFamily(false);
    }
  };

  const copyInviteLink = async (inv: FamilyInvitation) => {
    const url = `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(
      inv.token
    )}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInviteId(inv.id);
      onNotify('success', `Invite link copied for ${inv.email}.`);
      setTimeout(() => setCopiedInviteId((prev) => (prev === inv.id ? null : prev)), 2000);
    } catch {
      onNotify('error', 'Could not copy to clipboard.');
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Family & Membership"
      description="Manage members, send email invitations, and configure shared access."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-6">
        {/* Pending invitations for current user to join other families */}
        {myPendingInvitations.length > 0 && (
          <section className="rounded-xl border border-brand-steel/60 bg-brand-cream/55 p-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Invitations sent to your email
            </h2>
            <ul className="mt-3 space-y-2">
              {myPendingInvitations.map((inv) => (
                <li
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brand-steel/45 bg-white px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{inv.family_name}</p>
                    <p className="text-xs text-slate-500 capitalize">Role: {inv.role}</p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === inv.id}
                    onClick={async () => {
                      setBusyId(inv.id);
                      try {
                        await onAcceptPendingInvitation(inv.id);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-primary-hover disabled:opacity-60"
                  >
                    {busyId === inv.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Join Family
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Family Name */}
        <section>
          <h2 className="text-sm font-semibold text-slate-900">Family name</h2>
          {isAdmin ? (
            <form onSubmit={handleRenameSubmit} className="mt-2 flex flex-col gap-2 sm:flex-row">
              <label htmlFor="family-rename-input" className="sr-only">
                Family name
              </label>
              <input
                id="family-rename-input"
                type="text"
                required
                maxLength={120}
                value={familyNameDraft}
                onChange={(e) => setFamilyNameDraft(e.target.value)}
                className="min-h-11 flex-1 rounded-xl border border-brand-steel/60 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
              />
              <button
                type="submit"
                disabled={
                  isRenaming || !familyNameDraft.trim() || familyNameDraft.trim() === family.name
                }
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-brand-steel/50 bg-brand-mint/25 px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-brand-mint/45 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isRenaming && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Save name
              </button>
            </form>
          ) : (
            <p className="mt-1 text-sm text-slate-600">{family.name}</p>
          )}
        </section>

        {/* Invite Member by Email (Admins only) */}
        {isAdmin && (
          <section className="rounded-xl border border-brand-steel/45 bg-brand-cream/35 p-4">
            <div className="flex items-center gap-2">
              <MailPlus className="h-4 w-4 text-brand-primary-deep" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900">Invite family member</h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Invite someone by email. Once they sign in or register with that email, they can join
              immediately or via the copied invite link.
            </p>

            <form onSubmit={handleInviteSubmit} className="mt-3 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="flex-1">
                  <label htmlFor="invite-email" className="sr-only">
                    Family member email address
                  </label>
                  <input
                    id="invite-email"
                    name="invite_email"
                    type="email"
                    required
                    spellCheck={false}
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="relative@example.com"
                    className="field-control min-h-11 w-full rounded-xl border border-brand-steel/60 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isInviting || !inviteEmail.trim()}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isInviting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <MailPlus className="h-4 w-4" aria-hidden="true" />
                  )}
                  Send Invite
                </button>
              </div>

              <fieldset className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                <legend className="sr-only">Invitation role</legend>
                <span className="font-medium text-slate-600">Role:</span>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="invite_role"
                    value="member"
                    checked={inviteRole === 'member'}
                    onChange={() => setInviteRole('member')}
                    className="accent-brand-primary"
                  />
                  Member (add/edit/delete contacts)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="invite_role"
                    value="admin"
                    checked={inviteRole === 'admin'}
                    onChange={() => setInviteRole('admin')}
                    className="accent-brand-primary"
                  />
                  Admin (also manage members)
                </label>
              </fieldset>
            </form>

            {pendingFamilyInvites.length > 0 && (
              <div className="mt-4 border-t border-brand-steel/30 pt-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Pending invitations ({pendingFamilyInvites.length})
                </h3>
                <ul className="mt-2 space-y-2">
                  {pendingFamilyInvites.map((inv) => (
                    <li
                      key={inv.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-steel/40 bg-white px-3 py-2 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-800">{inv.email}</p>
                        <p className="text-xs text-slate-500 capitalize">{inv.role}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyInviteLink(inv)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-brand-steel/50 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-brand-cream/60"
                        >
                          {copiedInviteId === inv.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-brand-primary-deep" aria-hidden="true" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              Copy link
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === inv.id}
                          onClick={async () => {
                            setBusyId(inv.id);
                            try {
                              await onRevokeInvitation(inv.id);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          aria-label={`Revoke invitation for ${inv.email}`}
                          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* Current Members */}
        <section>
          <h2 className="text-sm font-semibold text-slate-900">
            Family members ({members.length})
          </h2>
          <ul className="mt-2.5 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {members.map((member) => {
              const isSelf = member.user_id === currentUserId;
              const isMemberAdmin = member.role === 'admin';
              const isBusy = busyId === member.id;

              return (
                <li
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {member.full_name || member.email}
                      </p>
                      {isSelf && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          You
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          isMemberAdmin
                            ? 'bg-brand-mint/50 text-brand-primary-deep'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isMemberAdmin ? (
                          <Crown className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Shield className="h-3 w-3" aria-hidden="true" />
                        )}
                        {isMemberAdmin ? 'Admin' : 'Member'}
                      </span>
                    </div>
                    <p className="truncate text-xs text-slate-500">{member.email}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {isAdmin && !isSelf && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(member.id);
                          try {
                            await onUpdateMemberRole(
                              member.id,
                              isMemberAdmin ? 'member' : 'admin'
                            );
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="min-h-9 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
                      >
                        {isMemberAdmin ? 'Make member' : 'Make admin'}
                      </button>
                    )}

                    {(isAdmin && !isSelf) || isSelf ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(member.id);
                          try {
                            await onRemoveMember(member.id);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        aria-label={
                          isSelf
                            ? `Leave ${family.name}`
                            : `Remove ${member.full_name || member.email}`
                        }
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                      >
                        <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                        {isSelf ? 'Leave' : 'Remove'}
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Create Another Family */}
        <section className="border-t border-slate-200 pt-4">
          <h2 className="text-sm font-semibold text-slate-900">Create another family group</h2>
          <form onSubmit={handleCreateFamilySubmit} className="mt-2 flex flex-col gap-2 sm:flex-row">
            <label htmlFor="create-another-family-name" className="sr-only">
              New family name
            </label>
            <input
              id="create-another-family-name"
              type="text"
              maxLength={120}
              value={newFamilyName}
              onChange={(e) => setNewFamilyName(e.target.value)}
              placeholder="e.g. Extended Family"
              className="min-h-11 flex-1 rounded-xl border border-brand-steel/60 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
            />
            <button
              type="submit"
              disabled={isCreatingFamily || !newFamilyName.trim()}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-brand-steel/50 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-brand-cream/60 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isCreatingFamily ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              Create
            </button>
          </form>
        </section>
      </div>
    </ModalDialog>
  );
}
