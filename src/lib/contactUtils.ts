import type { Contact, ContactFormValues, PhoneEntry } from '../types/database';

export const PHONE_LABELS = ['Mobile', 'Home', 'Work', 'Other'] as const;

/**
 * Returns the normalized list of phone entries for a contact, falling back to
 * the legacy single `phone` column when `phones` is absent or empty.
 */
export function getContactPhones(contact: Pick<Contact, 'phone' | 'phones'>): PhoneEntry[] {
  if (Array.isArray(contact.phones) && contact.phones.length > 0) {
    const cleaned = contact.phones
      .map((entry) => ({
        label: (entry?.label || 'Mobile').trim() || 'Mobile',
        number: (entry?.number || '').trim(),
      }))
      .filter((entry) => entry.number.length > 0);
    if (cleaned.length > 0) return cleaned;
  }

  const primary = (contact.phone || '').trim();
  return primary ? [{ label: 'Mobile', number: primary }] : [];
}

/**
 * Formats a phone string into a safe `tel:` URI by preserving an optional
 * leading `+` and stripping visual separators (spaces, hyphens, parentheses).
 */
export function buildTelHref(phone: string): string {
  const trimmed = phone.trim();
  if (!trimmed) return '';
  const hasLeadingPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return `tel:${hasLeadingPlus ? '+' : ''}${digits}`;
}

/**
 * Builds a `mailto:` URI for a contact email address.
 */
export function buildMailtoHref(email: string): string {
  const trimmed = email.trim();
  if (!trimmed) return '';
  return `mailto:${encodeURIComponent(trimmed)}`;
}

const MAP_URL_IN_TEXT_REGEX =
  /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.)?google\.[^/\s]+\/maps|maps\.google\.[^/\s]+|maps\.apple\.com)\S*/i;

/**
 * Builds a universal Google Maps directions URL. If the saved value is already
 * an http(s) URL (such as a `https://maps.app.goo.gl/...` share link) or
 * contains a map URL alongside notes, it opens that URL directly; otherwise it
 * encodes the street address or coordinates into a Google Maps search URL.
 */
export function buildGoogleMapsUrl(address: string): string {
  const trimmed = address.trim();
  if (!trimmed) return '';

  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString();
      }
    } catch {
      // Fall through to query encoding if not a valid URL
    }
  }

  const embeddedMapUrl = trimmed.match(MAP_URL_IN_TEXT_REGEX)?.[0];
  if (embeddedMapUrl) {
    try {
      const parsed = new URL(embeddedMapUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString();
      }
    } catch {
      // Fall through to query encoding
    }
  }

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
}

/**
 * Case-insensitive partial search across name, all phone numbers, email, and address.
 * Also matches normalized phone digits when the query contains digits.
 */
export function filterContacts(contacts: Contact[], rawQuery: string): Contact[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return contacts;

  const queryDigits = query.replace(/\D/g, '');

  return contacts.filter((contact) => {
    const nameMatch = contact.name.toLowerCase().includes(query);
    const phoneEntries = getContactPhones(contact);
    const phoneMatch = phoneEntries.some((entry) => {
      const textMatch =
        entry.number.toLowerCase().includes(query) ||
        entry.label.toLowerCase().includes(query);
      const digitsMatch =
        queryDigits.length > 0 && entry.number.replace(/\D/g, '').includes(queryDigits);
      return textMatch || digitsMatch;
    });
    const emailMatch = contact.email.toLowerCase().includes(query);
    const addressMatch = contact.address.toLowerCase().includes(query);

    return nameMatch || phoneMatch || emailMatch || addressMatch;
  });
}

export interface ContactValidationErrors {
  name?: string;
  phoneErrors?: Record<number, string>;
  email?: string;
  address?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates contact fields (including one or more phone numbers) before saving.
 */
export function validateContactForm(values: ContactFormValues): ContactValidationErrors {
  const errors: ContactValidationErrors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const address = values.address.trim();

  if (!name) {
    errors.name = 'Enter a contact name.';
  } else if (name.length > 150) {
    errors.name = 'Name must be 150 characters or fewer.';
  }

  const phoneErrors: Record<number, string> = {};
  const phones = values.phones.length > 0 ? values.phones : [{ label: 'Mobile', number: '' }];

  phones.forEach((entry, index) => {
    const num = entry.number.trim();
    const digits = num.replace(/\D/g, '');
    if (!num) {
      phoneErrors[index] =
        index === 0
          ? 'Enter a phone number.'
          : 'Enter a phone number or remove this extra field.';
    } else if (digits.length < 5 || num.length > 40) {
      phoneErrors[index] = 'Enter a valid phone number (e.g. +91 98765 43210).';
    }
  });

  if (Object.keys(phoneErrors).length > 0) {
    errors.phoneErrors = phoneErrors;
  }

  if (email && !EMAIL_REGEX.test(email)) {
    errors.email = 'Enter an email address in the format you@example.com.';
  } else if (email.length > 254) {
    errors.email = 'Email address must be 254 characters or fewer.';
  }

  if (address.length > 500) {
    errors.address = 'Address must be 500 characters or fewer.';
  }

  return errors;
}

/**
 * Checks whether a ContactValidationErrors object contains any errors.
 */
export function hasValidationErrors(errors: ContactValidationErrors): boolean {
  return Boolean(
    errors.name ||
      errors.email ||
      errors.address ||
      (errors.phoneErrors && Object.keys(errors.phoneErrors).length > 0)
  );
}

/**
 * Extracts up to 2 uppercase initials from a name for minimal contact avatars.
 */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
