import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Dashboard } from '../components/dashboard/Dashboard';
import type { Contact, Family } from '../types/database';

const family: Family = {
  id: 'fam-1',
  name: 'Sharma Family',
  created_by: 'user-1',
  created_at: '2026-01-01T00:00:00Z',
};

const contacts: Contact[] = [
  {
    id: 'c-1',
    family_id: 'fam-1',
    name: 'Dr. Priya Rao',
    phone: '+91 98765 43210',
    phones: [{ label: 'Mobile', number: '+91 98765 43210' }],
    email: 'priya@clinic.in',
    address: '10 Residency Road, Bengaluru',
    avatarSrc: 'https://example.com/priya.jpg',
    created_by: 'user-1',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'c-2',
    family_id: 'fam-1',
    name: 'Rohan Verma',
    phone: '+1 415-555-0142',
    phones: [
      { label: 'Mobile', number: '+1 415-555-0142' },
      { label: 'Work', number: '+1 415-555-0199' },
    ],
    email: 'rohan@verma.dev',
    address: '500 Market Street, San Francisco, CA',
    created_by: 'user-1',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

describe('Dashboard', () => {
  it('renders contact count, card details, and Call/Email/Directions links', () => {
    render(
      <Dashboard
        activeFamily={family}
        contacts={contacts}
        memberCount={3}
        isLoadingContacts={false}
        contactsError={null}
        onRetryContacts={vi.fn()}
        onAddContact={vi.fn()}
        onUpdateContact={vi.fn()}
        onDeleteContact={vi.fn()}
        onOpenFamilySettings={vi.fn()}
      />
    );

    expect(screen.getByText('2 contacts')).toBeInTheDocument();
    expect(screen.getByText('Dr. Priya Rao')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Dr. Priya Rao' })).toHaveAttribute(
      'src',
      'https://example.com/priya.jpg'
    );
    expect(screen.getByText('Rohan Verma')).toBeInTheDocument();

    const callPriya = screen.getByRole('link', { name: 'Call Dr. Priya Rao' });
    expect(callPriya).toHaveAttribute('href', 'tel:+919876543210');

    const emailPriya = screen.getByRole('link', { name: 'Email Dr. Priya Rao' });
    expect(emailPriya).toHaveAttribute('href', 'mailto:priya%40clinic.in');

    const mapsPriya = screen.getByRole('link', { name: 'Get directions to Dr. Priya Rao' });
    expect(mapsPriya).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=10%20Residency%20Road%2C%20Bengaluru'
    );
  });

  it('opens number picker when calling a contact with multiple phone numbers', async () => {
    const user = userEvent.setup();
    render(
      <Dashboard
        activeFamily={family}
        contacts={contacts}
        memberCount={2}
        isLoadingContacts={false}
        contactsError={null}
        onRetryContacts={vi.fn()}
        onAddContact={vi.fn()}
        onUpdateContact={vi.fn()}
        onDeleteContact={vi.fn()}
        onOpenFamilySettings={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Call Rohan Verma' }));
    const picker = screen.getByRole('dialog', { name: 'Call Rohan Verma' });
    expect(picker).toHaveAttribute('open');
    expect(within(picker).getByRole('link', { name: /Mobile/i })).toHaveAttribute(
      'href',
      'tel:+14155550142'
    );
    expect(within(picker).getByRole('link', { name: /Work/i })).toHaveAttribute(
      'href',
      'tel:+14155550199'
    );
  });

  it('filters contacts dynamically across secondary phone numbers and resets on clear', async () => {
    const user = userEvent.setup();
    render(
      <Dashboard
        activeFamily={family}
        contacts={contacts}
        memberCount={2}
        isLoadingContacts={false}
        contactsError={null}
        onRetryContacts={vi.fn()}
        onAddContact={vi.fn()}
        onUpdateContact={vi.fn()}
        onDeleteContact={vi.fn()}
        onOpenFamilySettings={vi.fn()}
      />
    );

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, '0199');

    expect(screen.queryByText('Dr. Priya Rao')).not.toBeInTheDocument();
    expect(screen.getByText('Rohan Verma')).toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 2 contacts')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByText('Dr. Priya Rao')).toBeInTheDocument();
  });

  it('validates and submits Add Contact modal with multiple phone numbers', async () => {
    const user = userEvent.setup();
    const onAddContact = vi.fn().mockResolvedValue(undefined);

    render(
      <Dashboard
        activeFamily={family}
        contacts={[]}
        memberCount={1}
        isLoadingContacts={false}
        contactsError={null}
        onRetryContacts={vi.fn()}
        onAddContact={onAddContact}
        onUpdateContact={vi.fn()}
        onDeleteContact={vi.fn()}
        onOpenFamilySettings={vi.fn()}
      />
    );

    expect(screen.getByText('No contacts saved yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add Contact' }));

    const dialog = screen.getByRole('dialog', { name: 'Add Contact' });
    expect(dialog).toHaveAttribute('open');

    // Attempt empty submission -> validation blocks submit
    await user.click(within(dialog).getByRole('button', { name: 'Save Contact' }));
    expect(within(dialog).getByText('Enter a contact name.')).toBeInTheDocument();
    expect(onAddContact).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText(/Name/i), 'Uncle Vikram');
    await user.type(within(dialog).getByLabelText('Phone number 1'), '+91 99887 76655');
    await user.click(within(dialog).getByRole('button', { name: /Add another phone number/i }));
    await user.type(within(dialog).getByLabelText('Phone number 2'), '+91 33 2244 5566');
    await user.type(within(dialog).getByLabelText(/Email ID/i), 'vikram@example.com');
    await user.type(within(dialog).getByLabelText(/Address/i), '22 Park Street, Kolkata');

    await user.click(within(dialog).getByRole('button', { name: 'Save Contact' }));

    expect(onAddContact).toHaveBeenCalledTimes(1);
    expect(onAddContact).toHaveBeenCalledWith({
      name: 'Uncle Vikram',
      phones: [
        { label: 'Mobile', number: '+91 99887 76655' },
        { label: 'Home', number: '+91 33 2244 5566' },
      ],
      email: 'vikram@example.com',
      address: '22 Park Street, Kolkata',
      avatarFile: null,
      removeAvatar: false,
    });
  });

  it('opens Edit Contact modal with prefilled values and saves updates', async () => {
    const user = userEvent.setup();
    const onUpdateContact = vi.fn().mockResolvedValue(undefined);

    render(
      <Dashboard
        activeFamily={family}
        contacts={contacts}
        memberCount={2}
        isLoadingContacts={false}
        contactsError={null}
        onRetryContacts={vi.fn()}
        onAddContact={vi.fn()}
        onUpdateContact={onUpdateContact}
        onDeleteContact={vi.fn()}
        onOpenFamilySettings={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Edit Dr. Priya Rao' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit Contact' });
    expect(dialog).toHaveAttribute('open');

    const nameInput = within(dialog).getByLabelText(/Name/i);
    expect(nameInput).toHaveValue('Dr. Priya Rao');
    await user.clear(nameInput);
    await user.type(nameInput, 'Dr. Priya Menon');

    await user.click(within(dialog).getByRole('button', { name: 'Save Changes' }));
    expect(onUpdateContact).toHaveBeenCalledWith('c-1', {
      name: 'Dr. Priya Menon',
      phones: [{ label: 'Mobile', number: '+91 98765 43210' }],
      email: 'priya@clinic.in',
      address: '10 Residency Road, Bengaluru',
      avatarFile: null,
      removeAvatar: false,
    });
  });

  it('requires confirmation before deleting a contact', async () => {
    const user = userEvent.setup();
    const onDeleteContact = vi.fn().mockResolvedValue(undefined);

    render(
      <Dashboard
        activeFamily={family}
        contacts={contacts}
        memberCount={1}
        isLoadingContacts={false}
        contactsError={null}
        onRetryContacts={vi.fn()}
        onAddContact={vi.fn()}
        onUpdateContact={vi.fn()}
        onDeleteContact={onDeleteContact}
        onOpenFamilySettings={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Delete Dr. Priya Rao' }));
    const confirmDialog = screen.getByRole('dialog', { name: 'Delete contact?' });
    expect(confirmDialog).toHaveAttribute('open');
    expect(within(confirmDialog).getByText('Delete contact?')).toBeInTheDocument();

    expect(onDeleteContact).not.toHaveBeenCalled();
    await user.click(within(confirmDialog).getByRole('button', { name: 'Delete Contact' }));
    expect(onDeleteContact).toHaveBeenCalledWith('c-1');
  });

  it('opens enlarged contact profile modal when clicking a contact', async () => {
    const user = userEvent.setup();

    render(
      <Dashboard
        activeFamily={family}
        contacts={contacts}
        memberCount={2}
        isLoadingContacts={false}
        contactsError={null}
        onRetryContacts={vi.fn()}
        onAddContact={vi.fn()}
        onUpdateContact={vi.fn()}
        onDeleteContact={vi.fn()}
        onOpenFamilySettings={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: 'View profile of Dr. Priya Rao' }));
    const detailDialog = screen.getByRole('dialog', { name: 'Dr. Priya Rao' });
    expect(detailDialog).toHaveAttribute('open');
    expect(within(detailDialog).getByRole('img', { name: 'Dr. Priya Rao profile' })).toHaveAttribute(
      'src',
      'https://example.com/priya.jpg'
    );
    expect(within(detailDialog).getByText('10 Residency Road, Bengaluru')).toBeInTheDocument();
  });
});
