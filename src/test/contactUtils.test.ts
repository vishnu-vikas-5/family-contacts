import { describe, expect, it } from 'vitest';
import {
  buildGoogleMapsUrl,
  buildMailtoHref,
  buildTelHref,
  filterContacts,
  getContactPhones,
  getInitials,
  hasValidationErrors,
  validateContactForm,
} from '../lib/contactUtils';
import type { Contact } from '../types/database';

const sampleContacts: Contact[] = [
  {
    id: '1',
    family_id: 'fam-1',
    name: 'Aarav Sharma',
    phone: '+91 98765-43210',
    phones: [
      { label: 'Mobile', number: '+91 98765-43210' },
      { label: 'Home', number: '+91 80 2345 6789' },
    ],
    email: 'aarav@example.com',
    address: '42 MG Road, Indiranagar, Bengaluru',
    created_by: 'u1',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: '2',
    family_id: 'fam-1',
    name: 'Meera Nair',
    phone: '(415) 555-0199',
    email: 'meera.nair@family.org',
    address: '742 Evergreen Terrace, Springfield',
    created_by: 'u1',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

describe('contactUtils', () => {
  it('formats tel: href preserving leading plus and stripping separators', () => {
    expect(buildTelHref('+91 98765-43210')).toBe('tel:+919876543210');
    expect(buildTelHref('(415) 555-0199')).toBe('tel:4155550199');
    expect(buildTelHref('   ')).toBe('');
  });

  it('formats mailto: href safely', () => {
    expect(buildMailtoHref(' aarav@example.com ')).toBe('mailto:aarav%40example.com');
    expect(buildMailtoHref('')).toBe('');
  });

  it('builds URL-encoded Google Maps directions URL and opens map share links directly', () => {
    const url = buildGoogleMapsUrl('42 MG Road, Indiranagar, Bengaluru');
    expect(url).toBe(
      'https://www.google.com/maps/search/?api=1&query=42%20MG%20Road%2C%20Indiranagar%2C%20Bengaluru'
    );
    expect(buildGoogleMapsUrl('https://maps.app.goo.gl/rQ8QTLp2MNXNbtMQ7')).toBe(
      'https://maps.app.goo.gl/rQ8QTLp2MNXNbtMQ7'
    );
    expect(
      buildGoogleMapsUrl('Home, Pollachi\nhttps://maps.app.goo.gl/rQ8QTLp2MNXNbtMQ7')
    ).toBe('https://maps.app.goo.gl/rQ8QTLp2MNXNbtMQ7');
    expect(buildGoogleMapsUrl('javascript:alert(1)')).toBe(
      'https://www.google.com/maps/search/?api=1&query=javascript%3Aalert(1)'
    );
    expect(buildGoogleMapsUrl('   ')).toBe('');
  });

  it('resolves multiple phone numbers with legacy fallback', () => {
    expect(getContactPhones(sampleContacts[0])).toEqual([
      { label: 'Mobile', number: '+91 98765-43210' },
      { label: 'Home', number: '+91 80 2345 6789' },
    ]);
    expect(getContactPhones(sampleContacts[1])).toEqual([
      { label: 'Mobile', number: '(415) 555-0199' },
    ]);
  });

  it('filters contacts case-insensitively across all phone numbers, name, email, and address', () => {
    expect(filterContacts(sampleContacts, '')).toHaveLength(2);
    expect(filterContacts(sampleContacts, 'aarav')).toHaveLength(1);
    expect(filterContacts(sampleContacts, '9876543210')).toHaveLength(1);
    expect(filterContacts(sampleContacts, '8023456789')).toHaveLength(1);
    expect(filterContacts(sampleContacts, '415555')).toHaveLength(1);
    expect(filterContacts(sampleContacts, 'FAMILY.ORG')).toHaveLength(1);
    expect(filterContacts(sampleContacts, 'indiranagar')).toHaveLength(1);
    expect(filterContacts(sampleContacts, 'nonexistent')).toHaveLength(0);
  });

  it('validates required contact fields, multiple phone entries, and email format', () => {
    const emptyErrors = validateContactForm({
      name: '',
      phones: [{ label: 'Mobile', number: '' }],
      email: '',
      address: '',
    });
    expect(emptyErrors.name).toBeDefined();
    expect(emptyErrors.phoneErrors?.[0]).toBeDefined();
    expect(emptyErrors.email).toBeUndefined();
    expect(hasValidationErrors(emptyErrors)).toBe(true);

    const invalidSecondary = validateContactForm({
      name: 'Mom',
      phones: [
        { label: 'Mobile', number: '+91 9876543210' },
        { label: 'Home', number: '123' },
      ],
      email: 'not-an-email',
      address: 'Home',
    });
    expect(invalidSecondary.phoneErrors?.[0]).toBeUndefined();
    expect(invalidSecondary.phoneErrors?.[1]).toBeDefined();
    expect(invalidSecondary.email).toBeDefined();

    const valid = validateContactForm({
      name: 'Mom',
      phones: [
        { label: 'Mobile', number: '+91 9876543210' },
        { label: 'Home', number: '+91 80 2345 6789' },
      ],
      email: 'mom@example.com',
      address: '123 Main St',
    });
    expect(hasValidationErrors(valid)).toBe(false);
  });

  it('computes initials accurately', () => {
    expect(getInitials('Aarav Sharma')).toBe('AS');
    expect(getInitials('Meera')).toBe('ME');
    expect(getInitials('')).toBe('?');
  });
});
