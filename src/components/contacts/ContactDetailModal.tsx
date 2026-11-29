import { useEffect, useState } from 'react';
import { Mail, MapPin, Navigation, Pencil, Phone } from 'lucide-react';
import {
  buildGoogleMapsUrl,
  buildMailtoHref,
  buildTelHref,
  getContactPhones,
  getInitials,
} from '../../lib/contactUtils';
import type { Contact } from '../../types/database';
import { ModalDialog } from '../ui/ModalDialog';

interface ContactDetailModalProps {
  contact: Contact | null;
  onClose: () => void;
  onEdit: (contact: Contact) => void;
}

export function ContactDetailModal({ contact, onClose, onEdit }: ContactDetailModalProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [renderedContact, setRenderedContact] = useState<Contact | null>(contact);

  useEffect(() => {
    if (contact) {
      setRenderedContact(contact);
      setAvatarFailed(false);
    }
  }, [contact]);

  const active = contact ?? renderedContact;
  const phones = active ? getContactPhones(active) : [];
  const primaryTelHref = phones[0] ? buildTelHref(phones[0].number) : '';
  const mailtoHref = active ? buildMailtoHref(active.email) : '';
  const mapsUrl = active ? buildGoogleMapsUrl(active.address) : '';
  const showAvatarImg = Boolean(active?.avatarSrc) && !avatarFailed;

  return (
    <ModalDialog
      open={Boolean(contact)}
      onClose={() => {
        setAvatarFailed(false);
        onClose();
      }}
      title={active?.name ?? 'Contact Profile'}
      maxWidthClass="max-w-md"
    >
      {active && (
        <div className="space-y-5">
          {/* Enlarged Profile Photo / Initials */}
          <div className="flex flex-col items-center">
            {showAvatarImg ? (
              <img
                src={active.avatarSrc}
                alt={`${active.name} profile`}
                onError={() => setAvatarFailed(true)}
                className="aspect-square w-60 max-w-full rounded-3xl object-cover shadow-sm ring-1 ring-brand-steel/40 sm:w-64"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-44 w-44 items-center justify-center rounded-3xl bg-brand-mint/50 text-4xl font-semibold text-brand-primary-deep ring-1 ring-brand-steel/35"
              >
                {getInitials(active.name)}
              </div>
            )}
          </div>

          {/* Contact Details */}
          <dl className="space-y-3 rounded-2xl border border-brand-steel/35 bg-brand-cream/25 p-4 text-sm">
            <div className="flex items-start gap-3">
              <dt className="sr-only">Phone numbers</dt>
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary-deep" aria-hidden="true" />
              <dd className="min-w-0 flex-1 space-y-1.5">
                {phones.map((entry, idx) => {
                  const href = buildTelHref(entry.number);
                  return (
                    <div
                      key={`${entry.label}-${idx}`}
                      className="flex flex-wrap items-baseline justify-between gap-2"
                    >
                      {href ? (
                        <a
                          href={href}
                          className="font-medium text-brand-primary-deep hover:underline"
                        >
                          {entry.number}
                        </a>
                      ) : (
                        <span className="text-slate-700">{entry.number}</span>
                      )}
                      <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500 ring-1 ring-brand-steel/30">
                        {entry.label}
                      </span>
                    </div>
                  );
                })}
              </dd>
            </div>

            {active.email && (
              <div className="flex items-start gap-3 border-t border-brand-steel/20 pt-3">
                <dt className="sr-only">Email address</dt>
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary-deep" aria-hidden="true" />
                <dd className="min-w-0 break-all text-slate-700">
                  <a href={mailtoHref} className="hover:text-brand-primary-deep hover:underline">
                    {active.email}
                  </a>
                </dd>
              </div>
            )}

            {active.address && (
              <div className="flex items-start gap-3 border-t border-brand-steel/20 pt-3">
                <dt className="sr-only">Address</dt>
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary-deep" aria-hidden="true" />
                <dd className="min-w-0 whitespace-pre-line break-words text-slate-700">
                  {active.address}
                </dd>
              </div>
            )}
          </dl>

          {/* Quick Actions */}
          <div className="grid grid-cols-3 gap-2">
            {primaryTelHref ? (
              <a
                href={primaryTelHref}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-primary-hover"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                Call
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-400"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                Call
              </button>
            )}

            {mailtoHref ? (
              <a
                href={mailtoHref}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-brand-steel/45 bg-brand-mint/25 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-brand-mint/50"
              >
                <Mail className="h-3.5 w-3.5 text-brand-primary-deep" aria-hidden="true" />
                Email
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-300"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                Email
              </button>
            )}

            {mapsUrl ? (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-brand-steel/45 bg-brand-cream/70 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-brand-cream"
              >
                <Navigation className="h-3.5 w-3.5 text-brand-primary-deep" aria-hidden="true" />
                Directions
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-300"
              >
                <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                Directions
              </button>
            )}
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(active);
              }}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-brand-steel/50 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-brand-cream/60"
            >
              <Pencil className="h-3.5 w-3.5 text-brand-primary-deep" aria-hidden="true" />
              Edit Contact
            </button>
          </div>
        </div>
      )}
    </ModalDialog>
  );
}
