import { ChevronDown, LogOut, Settings, User, Users } from 'lucide-react';
import { getInitials } from '../../lib/contactUtils';
import type { Family } from '../../types/database';

interface HeaderProps {
  families: Family[];
  activeFamily: Family;
  onSelectFamily: (familyId: string) => void;
  userEmail: string;
  userName: string;
  pendingInvitesCount: number;
  onOpenFamilySettings: () => void;
  onOpenProfile: () => void;
  onSignOut: () => Promise<void>;
}

export function Header({
  families,
  activeFamily,
  onSelectFamily,
  userEmail,
  userName,
  pendingInvitesCount,
  onOpenFamilySettings,
  onOpenProfile,
  onSignOut,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-brand-steel/35 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-primary text-white shadow-xs">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <span className="block text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
              Family Contacts
            </span>
            {families.length > 1 ? (
              <div className="relative mt-0.5 inline-flex items-center">
                <label htmlFor="family-switcher" className="sr-only">
                  Active family directory
                </label>
                <select
                  id="family-switcher"
                  value={activeFamily.id}
                  onChange={(e) => onSelectFamily(e.target.value)}
                  className="appearance-none bg-transparent pr-5 text-xs font-medium text-brand-primary-deep focus:outline-none"
                >
                  {families.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-0 h-3.5 w-3.5 text-brand-primary-deep"
                  aria-hidden="true"
                />
              </div>
            ) : (
              <span className="block text-xs font-medium text-slate-500">
                {activeFamily.name}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onOpenFamilySettings}
            className="relative inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-brand-steel/50 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-brand-cream/60 focus-visible:outline-2 focus-visible:outline-brand-primary"
          >
            <Settings className="h-4 w-4 text-brand-primary-deep" aria-hidden="true" />
            <span className="hidden sm:inline">Family</span>
            {pendingInvitesCount > 0 && (
              <span
                aria-label={`${pendingInvitesCount} pending invitation`}
                className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-primary px-1.5 text-[11px] font-semibold text-white"
              >
                {pendingInvitesCount}
              </span>
            )}
          </button>

          <div className="flex items-center gap-1.5 rounded-xl border border-brand-steel/40 bg-brand-mint/20 p-1">
            <button
              type="button"
              onClick={onOpenProfile}
              aria-label="Open profile and password settings"
              title="Profile & password settings"
              className="flex min-h-9 items-center gap-2 rounded-lg px-2 py-1 text-left transition-colors hover:bg-white/80 focus-visible:outline-2 focus-visible:outline-brand-primary"
            >
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-mint/70 text-[11px] font-semibold text-brand-primary-deep"
              >
                {userName ? getInitials(userName) : <User className="h-3.5 w-3.5" />}
              </span>
              <span className="hidden sm:block">
                <span className="block max-w-32 truncate text-xs font-semibold text-slate-800">
                  {userName || userEmail}
                </span>
                <span className="block max-w-32 truncate text-[11px] text-slate-500">
                  Profile & Password
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              title={`Sign out (${userEmail})`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs ring-1 ring-brand-steel/40 transition-colors hover:bg-brand-cream/60 focus-visible:outline-2 focus-visible:outline-brand-primary"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only sm:hidden">Sign out</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
