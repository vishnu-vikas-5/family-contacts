import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookUser,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import { filterContacts } from '../../lib/contactUtils';
import type { Contact, ContactFormValues, Family } from '../../types/database';
import { ContactCard } from '../contacts/ContactCard';
import { ContactDetailModal } from '../contacts/ContactDetailModal';
import { ContactFormModal } from '../contacts/ContactFormModal';
import { DeleteContactModal } from '../contacts/DeleteContactModal';

interface DashboardProps {
  activeFamily: Family;
  contacts: Contact[];
  memberCount: number;
  isLoadingContacts: boolean;
  contactsError: string | null;
  onRetryContacts: () => void;
  onAddContact: (values: ContactFormValues) => Promise<void>;
  onUpdateContact: (contactId: string, values: ContactFormValues) => Promise<void>;
  onDeleteContact: (contactId: string) => Promise<void>;
  onOpenFamilySettings: () => void;
}

export function Dashboard({
  activeFamily,
  contacts,
  memberCount,
  isLoadingContacts,
  contactsError,
  onRetryContacts,
  onAddContact,
  onUpdateContact,
  onDeleteContact,
  onOpenFamilySettings,
}: DashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingContact, setViewingContact] = useState<Contact | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [deletingContact, setDeletingContact] = useState<Contact | null>(null);

  const filteredContacts = useMemo(
    () => filterContacts(contacts, searchQuery),
    [contacts, searchQuery]
  );

  const hasSearch = searchQuery.trim().length > 0;

  const openAddModal = () => {
    setEditingContact(null);
    setIsFormOpen(true);
  };

  const openEditModal = (contact: Contact) => {
    setEditingContact(contact);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (values: ContactFormValues) => {
    if (editingContact) {
      await onUpdateContact(editingContact.id, values);
    } else {
      await onAddContact(values);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Bar: Title, Contact Count & Primary Actions */}
      <section className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {activeFamily.name}
            </h1>
            <span className="inline-flex items-center rounded-full bg-brand-mint/50 px-3 py-1 text-xs font-semibold text-brand-primary-deep ring-1 ring-brand-steel/35">
              {contacts.length} {contacts.length === 1 ? 'contact' : 'contacts'}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Shared with {memberCount} family {memberCount === 1 ? 'member' : 'members'}
            {' · '}
            <button
              type="button"
              onClick={onOpenFamilySettings}
              className="font-medium text-brand-primary-deep underline-offset-2 hover:underline"
            >
              Manage & invite
            </button>
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-brand-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary sm:w-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Contact
        </button>
      </section>

      {/* Search Bar */}
      <section className="mb-6">
        <search>
          <form onSubmit={(e) => e.preventDefault()} className="relative">
            <label htmlFor="contact-search" className="sr-only">
              Search contacts by name, phone number, email, or address
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-brand-steel"
              aria-hidden="true"
            />
            <input
              id="contact-search"
              name="q"
              type="search"
              enterKeyHint="search"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, phone, email, or address..."
              className="min-h-12 w-full rounded-2xl border border-brand-steel/50 bg-white py-3 pr-11 pl-11 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
            />
            {hasSearch && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </form>
        </search>

        {hasSearch && !isLoadingContacts && (
          <p className="mt-2 text-xs text-slate-500">
            Showing {filteredContacts.length} of {contacts.length}{' '}
            {contacts.length === 1 ? 'contact' : 'contacts'}
          </p>
        )}
      </section>

      {/* Error State */}
      {contactsError && (
        <div
          role="alert"
          className="mb-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">Unable to load contacts</p>
              <p className="text-red-700">{contactsError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetryContacts}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {/* Loading State */}
      {isLoadingContacts ? (
        <div
          className="flex flex-col items-center justify-center rounded-2xl border border-brand-steel/40 bg-white py-16 text-center"
          aria-live="polite"
        >
          <Loader2 className="h-7 w-7 animate-spin text-brand-primary" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-slate-600">Loading family contacts...</p>
        </div>
      ) : contacts.length === 0 ? (
        /* Empty Directory State */
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-brand-steel/60 bg-white px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-mint/45 text-brand-primary-deep">
            <BookUser className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">No contacts saved yet</h2>
          <p className="mt-1.5 max-w-sm text-sm text-slate-500">
            Add your family’s important phone numbers, emails, and home addresses so everyone can
            reach them from anywhere.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-primary-hover"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add First Contact
            </button>
            <button
              type="button"
              onClick={onOpenFamilySettings}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand-steel/50 bg-brand-cream/40 px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-brand-cream/80"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Invite Family Members
            </button>
          </div>
        </div>
      ) : filteredContacts.length === 0 ? (
        /* Empty Search Results State */
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
          <Search className="h-8 w-8 text-slate-300" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">No matching contacts</h2>
          <p className="mt-1 text-sm text-slate-500">
            No saved contacts matched <span className="font-medium text-slate-700">“{searchQuery}”</span>.
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Clear search
          </button>
        </div>
      ) : (
        /* Contacts Grid (1 col mobile, 2 col tablet, 3 col desktop) */
        <section aria-label="Saved contacts">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredContacts.map((contact) => (
              <ContactCard
                key={contact.id}
                contact={contact}
                onView={(c) => setViewingContact(c)}
                onEdit={openEditModal}
                onDelete={(c) => setDeletingContact(c)}
              />
            ))}
          </div>
        </section>
      )}

      <ContactDetailModal
        contact={viewingContact}
        onClose={() => setViewingContact(null)}
        onEdit={openEditModal}
      />

      <ContactFormModal
        open={isFormOpen}
        initialContact={editingContact}
        onClose={() => {
          setIsFormOpen(false);
          setEditingContact(null);
        }}
        onSubmit={handleFormSubmit}
      />

      <DeleteContactModal
        contact={deletingContact}
        onClose={() => setDeletingContact(null)}
        onConfirm={async (contact) => {
          await onDeleteContact(contact.id);
        }}
      />
    </main>
  );
}
