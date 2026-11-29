import { useState } from 'react';
import { Mail, MapPin, Navigation, Pencil, Phone, Trash2 } from 'lucide-react';
import {
  buildGoogleMapsUrl,
  buildMailtoHref,
  buildTelHref,
  getContactPhones,
  getInitials,
} from '../../lib/contactUtils';
import type { Contact } from '../../types/database';
import { ModalDialog } from '../ui/ModalDialog';

interface ContactCardProps {
  contact: Contact;
  onView: (contact: Contact) => void;
  onEdit: (contact: Contact) => void;
  onDelete: (contact: Contact) => void;
}

export function ContactCard({ contact, onView, onEdit, onDelete }: ContactCardProps) {
  const [isCallPickerOpen, setIsCallPickerOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const phones = getContactPhones(contact);
  const primaryPhone = phones[0];
  const primaryTelHref = primaryPhone ? buildTelHref(primaryPhone.number) : '';
  const mailtoHref = buildMailtoHref(contact.email);
  const mapsUrl = buildGoogleMapsUrl(contact.address);
  const showAvatarImg = Boolean(contact.avatarSrc) && !avatarFailed;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-brand-steel/40 bg-white p-5 transition-all hover:border-brand-steel hover:shadow-sm">
      <div>
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => onView(contact)}
            aria-label={`View profile of ${contact.name}`}
            className="group/profile flex min-w-0 flex-1 items-center gap-3.5 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
          >
            {showAvatarImg ? (
              <img
                src={contact.avatarSrc}
                alt={contact.name}
                onError={() => setAvatarFailed(true)}
                className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-brand-steel/35 transition-transform group-hover/profile:scale-[1.03]"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-mint/45 text-sm font-semibold text-brand-primary-deep ring-1 ring-brand-steel/35 transition-colors group-hover/profile:bg-brand-mint/70"
              >
                {getInitials(contact.name)}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-slate-900 group-hover/profile:text-brand-primary-deep group-hover/profile:underline">
                {contact.name}
              </h2>
              <div className="mt-0.5 flex items-center gap-1.5">
                <p className="truncate text-sm font-medium text-brand-primary-deep">
                  {primaryPhone?.number}
                </p>
                {phones.length > 1 && (
                  <span className="shrink-0 rounded-full bg-brand-cream px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-brand-steel/30">
                    +{phones.length - 1}
                  </span>
                )}
              </div>
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onEdit(contact)}
              aria-label={`Edit ${contact.name}`}
              title="Edit contact"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-brand-mint/30 hover:text-brand-primary-deep focus-visible:outline-2 focus-visible:outline-brand-primary"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(contact)}
              aria-label={`Delete ${contact.name}`}
              title="Delete contact"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-red-600"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
          <div className="flex items-start gap-2.5">
            <dt className="sr-only">Phone numbers</dt>
            <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand-steel" aria-hidden="true" />
            <dd className="min-w-0 flex-1 space-y-1">
              {phones.map((entry, idx) => {
                const href = buildTelHref(entry.number);
                return (
                  <div
                    key={`${entry.label}-${idx}`}
                    className="flex flex-wrap items-baseline justify-between gap-x-2"
                  >
                    {href ? (
                      <a
                        href={href}
                        className="break-all text-slate-700 transition-colors hover:text-brand-primary-deep hover:underline"
                      >
                        {entry.number}
                      </a>
                    ) : (
                      <span className="break-all text-slate-700">{entry.number}</span>
                    )}
                    <span className="text-xs font-medium text-brand-steel">{entry.label}</span>
                  </div>
                );
              })}
            </dd>
          </div>

          <div className="flex items-start gap-2.5">
            <dt className="sr-only">Email address</dt>
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-steel" aria-hidden="true" />
            <dd className="min-w-0 break-all text-slate-600">
              {contact.email ? (
                contact.email
              ) : (
                <span className="text-slate-400">No email added</span>
              )}
            </dd>
          </div>

          <div className="flex items-start gap-2.5">
            <dt className="sr-only">Address</dt>
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-steel" aria-hidden="true" />
            <dd className="min-w-0 whitespace-pre-line break-words text-slate-600">
              {contact.address ? (
                contact.address
              ) : (
                <span className="text-slate-400">No address added</span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4">
        {phones.length > 1 ? (
          <button
            type="button"
            onClick={() => setIsCallPickerOpen(true)}
            aria-label={`Call ${contact.name}`}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
          >
            <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Call</span>
          </button>
        ) : primaryTelHref ? (
          <a
            href={primaryTelHref}
            aria-label={`Call ${contact.name}`}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
          >
            <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Call</span>
          </a>
        ) : (
          <button
            type="button"
            disabled
            aria-label={`Call ${contact.name} (no phone number)`}
            className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-400"
          >
            <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Call</span>
          </button>
        )}

        {mailtoHref ? (
          <a
            href={mailtoHref}
            aria-label={`Email ${contact.name}`}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-brand-steel/45 bg-brand-mint/20 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-brand-mint/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
          >
            <Mail className="h-3.5 w-3.5 shrink-0 text-brand-primary-deep" aria-hidden="true" />
            <span>Email</span>
          </a>
        ) : (
          <button
            type="button"
            disabled
            title="No email address saved"
            aria-label={`Email ${contact.name} (no email saved)`}
            className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-300"
          >
            <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Email</span>
          </button>
        )}

        {mapsUrl ? (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Get directions to ${contact.name}`}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-brand-steel/45 bg-brand-cream/65 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-brand-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
          >
            <Navigation className="h-3.5 w-3.5 shrink-0 text-brand-primary-deep" aria-hidden="true" />
            <span>Directions</span>
          </a>
        ) : (
          <button
            type="button"
            disabled
            title="No address saved"
            aria-label={`Directions to ${contact.name} (no address saved)`}
            className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-300"
          >
            <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Directions</span>
          </button>
        )}
      </div>

      {phones.length > 1 && (
        <ModalDialog
          open={isCallPickerOpen}
          onClose={() => setIsCallPickerOpen(false)}
          title={`Call ${contact.name}`}
          description="Choose which phone number you want to dial."
          maxWidthClass="max-w-sm"
        >
          <ul className="space-y-2.5">
            {phones.map((entry, idx) => {
              const href = buildTelHref(entry.number);
              return (
                <li key={`${entry.label}-${idx}`}>
                  <a
                    href={href}
                    onClick={() => setIsCallPickerOpen(false)}
                    className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-brand-steel/45 bg-brand-cream/35 px-4 py-3 transition-colors hover:border-brand-primary hover:bg-brand-mint/25"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-brand-primary-deep">
                        {entry.label}
                      </p>
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {entry.number}
                      </p>
                    </div>
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-primary text-white">
                      <Phone className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </ModalDialog>
      )}
    </article>
  );
}
