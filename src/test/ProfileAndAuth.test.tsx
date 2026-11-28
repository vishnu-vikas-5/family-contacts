import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthScreen } from '../components/auth/AuthScreen';
import { ProfileModal } from '../components/profile/ProfileModal';
import { supabase } from '../lib/supabase';

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      updateUser: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
    },
  },
}));

describe('ProfileModal & Auth password reset', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates password confirmation mismatch and updates password', async () => {
    const user = userEvent.setup();
    vi.mocked(supabase.auth.updateUser).mockResolvedValue({
      data: { user: null },
      error: null,
    } as never);
    const onNotify = vi.fn();

    render(
      <ProfileModal
        open={true}
        onClose={vi.fn()}
        userEmail="vishnu@example.com"
        userName="Vishnu Vikas"
        userPhone="+91 98765 43210"
        activeFamilyName="Sharma Family"
        activeFamilyRole="admin"
        onProfileUpdated={vi.fn().mockResolvedValue(undefined)}
        onSignOut={vi.fn().mockResolvedValue(undefined)}
        onNotify={onNotify}
      />
    );

    await user.type(screen.getByLabelText('New password'), 'secret123');
    await user.type(screen.getByLabelText('Confirm new password'), 'different');
    await user.click(screen.getByRole('button', { name: 'Update Password' }));

    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    expect(supabase.auth.updateUser).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Confirm new password'));
    await user.type(screen.getByLabelText('Confirm new password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Update Password' }));

    expect(supabase.auth.updateUser).toHaveBeenCalledWith({ password: 'secret123' });
    expect(onNotify).toHaveBeenCalledWith('success', 'Password updated successfully.');
  });

  it('updates display name and personal phone in profile', async () => {
    const user = userEvent.setup();
    vi.mocked(supabase.auth.updateUser).mockResolvedValue({
      data: { user: null },
      error: null,
    } as never);
    const onProfileUpdated = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();

    render(
      <ProfileModal
        open={true}
        onClose={vi.fn()}
        userEmail="vishnu@example.com"
        userName="Vishnu"
        userPhone=""
        onProfileUpdated={onProfileUpdated}
        onSignOut={vi.fn().mockResolvedValue(undefined)}
        onNotify={onNotify}
      />
    );

    const nameInput = screen.getByLabelText(/Display name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Vishnu Vikas');
    await user.type(screen.getByLabelText(/Personal phone number/i), '+91 98422 26867');
    await user.click(screen.getByRole('button', { name: 'Save Profile' }));

    expect(supabase.auth.updateUser).toHaveBeenCalledWith(
      {
        data: {
          full_name: 'Vishnu Vikas',
          phone: '+91 98422 26867',
        },
      },
      undefined
    );
    expect(onProfileUpdated).toHaveBeenCalledTimes(1);
    expect(onNotify).toHaveBeenCalledWith('success', 'Profile details updated.');
  });

  it('supports Forgot password flow on AuthScreen', async () => {
    const user = userEvent.setup();
    vi.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValue({
      data: {},
      error: null,
    } as never);
    const onNotify = vi.fn();

    render(<AuthScreen inviteToken={null} onNotify={onNotify} />);

    await user.click(screen.getByRole('button', { name: 'Forgot password?' }));
    expect(screen.getByRole('heading', { name: 'Reset your password' })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Email address/i), 'vishnu@example.com');
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }));

    expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('vishnu@example.com', {
      redirectTo: window.location.origin,
    });
    expect(screen.getByRole('heading', { name: 'Check your inbox' })).toBeInTheDocument();
  });
});
