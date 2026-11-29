import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Loader2 } from 'lucide-react';
import { AuthScreen } from './components/auth/AuthScreen';
import { Dashboard } from './components/dashboard/Dashboard';
import { Header } from './components/dashboard/Header';
import { FamilyOnboarding } from './components/family/FamilyOnboarding';
import { FamilySettingsModal } from './components/family/FamilySettingsModal';
import { ProfileModal } from './components/profile/ProfileModal';
import { SupabaseSetupScreen } from './components/ui/SupabaseSetupScreen';
import { ToastContainer, type ToastItem, type ToastVariant } from './components/ui/ToastContainer';
import { resizeAvatarImage } from './lib/imageUtils';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import type {
  Contact,
  ContactFormValues,
  Family,
  FamilyInvitation,
  FamilyMemberProfile,
  FamilyRole,
  PendingUserInvitation,
} from './types/database';

function getInviteTokenFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('invite');
  return token ? token.trim() : null;
}

function clearInviteTokenFromUrl() {
  const url = new URL(window.location.href);
  if (url.searchParams.has('invite')) {
    url.searchParams.delete('invite');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  }
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return fallback;
}

const AVATAR_BUCKET = 'contact-avatars';

async function attachSignedAvatars(rawContacts: Contact[]): Promise<Contact[]> {
  const storagePaths = Array.from(
    new Set(
      rawContacts
        .map((c) => c.avatar_url?.trim() || '')
        .filter((p) => p.length > 0 && !/^https?:\/\//i.test(p))
    )
  );

  const signedByPath = new Map<string, string>();
  if (storagePaths.length > 0) {
    const { data, error } = await supabase.storage
      .from(AVATAR_BUCKET)
      .createSignedUrls(storagePaths, 3600);
    if (!error && data) {
      for (const item of data) {
        if (item.path && item.signedUrl) {
          signedByPath.set(item.path, item.signedUrl);
        }
      }
    }
  }

  return rawContacts.map((contact) => {
    const rawPath = contact.avatar_url?.trim() || '';
    if (!rawPath) return { ...contact, avatarSrc: undefined };
    if (/^https?:\/\//i.test(rawPath)) return { ...contact, avatarSrc: rawPath };
    return { ...contact, avatarSrc: signedByPath.get(rawPath) };
  });
}

async function uploadContactAvatar(
  familyId: string,
  file: File
): Promise<{ path: string; signedUrl?: string }> {
  const { blob, contentType, extension } = await resizeAvatarImage(file);
  const path = `${familyId}/${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(path, blob, { contentType, upsert: false });

  if (uploadError) {
    throw new Error(
      `Photo upload failed (${uploadError.message}). Make sure the storage migration in supabase/schema.sql has been run.`
    );
  }

  const { data } = await supabase.storage
    .from(AVATAR_BUCKET)
    .createSignedUrl(path, 3600);

  return { path, signedUrl: data?.signedUrl };
}

async function removeContactAvatar(path?: string | null) {
  const trimmed = path?.trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed)) return;
  await supabase.storage.from(AVATAR_BUCKET).remove([trimmed]);
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [inviteToken, setInviteToken] = useState<string | null>(() => getInviteTokenFromUrl());

  const [families, setFamilies] = useState<Family[]>([]);
  const [activeFamilyId, setActiveFamilyId] = useState<string | null>(null);
  const [isLoadingFamilies, setIsLoadingFamilies] = useState(false);

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);
  const [contactsError, setContactsError] = useState<string | null>(null);

  const [members, setMembers] = useState<FamilyMemberProfile[]>([]);
  const [familyInvitations, setFamilyInvitations] = useState<FamilyInvitation[]>([]);
  const [myPendingInvitations, setMyPendingInvitations] = useState<PendingUserInvitation[]>([]);

  const [isFamilyModalOpen, setIsFamilyModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const handledTokenRef = useRef<string | null>(null);

  const notify = useCallback((variant: ToastVariant, message: string) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, variant, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Bootstrap authentication session
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsAuthLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          notify('error', error.message);
        }
        setSession(data.session ?? null);
        setIsAuthLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setIsAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
        setIsProfileModalOpen(true);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [notify]);

  const loadFamiliesAndInvitations = useCallback(async () => {
    if (!session) return;
    setIsLoadingFamilies(true);

    try {
      const [familiesRes, pendingRes] = await Promise.all([
        supabase.from('families').select('*').order('created_at', { ascending: true }),
        supabase.rpc('get_my_pending_invitations'),
      ]);

      if (familiesRes.error) throw familiesRes.error;
      if (pendingRes.error) throw pendingRes.error;

      const loadedFamilies = (familiesRes.data ?? []) as Family[];
      setFamilies(loadedFamilies);
      setMyPendingInvitations((pendingRes.data ?? []) as PendingUserInvitation[]);

      setActiveFamilyId((prev) => {
        if (prev && loadedFamilies.some((f) => f.id === prev)) return prev;
        return loadedFamilies[0]?.id ?? null;
      });
    } catch (err) {
      notify('error', getErrorMessage(err, 'Failed to load family groups.'));
    } finally {
      setIsLoadingFamilies(false);
    }
  }, [session, notify]);

  // Accept invite token from URL once user is authenticated
  useEffect(() => {
    if (!session || !inviteToken) return;
    if (handledTokenRef.current === inviteToken) return;
    handledTokenRef.current = inviteToken;

    (async () => {
      try {
        const { data, error } = await supabase.rpc('accept_family_invitation_by_token', {
          invite_token: inviteToken,
        });
        if (error) throw error;

        const joinedFamilyId = data as string;
        clearInviteTokenFromUrl();
        setInviteToken(null);
        await loadFamiliesAndInvitations();
        setActiveFamilyId(joinedFamilyId);
        notify('success', 'You have joined the family directory!');
      } catch (err) {
        clearInviteTokenFromUrl();
        setInviteToken(null);
        notify('error', getErrorMessage(err, 'Could not accept invitation link.'));
      }
    })();
  }, [session, inviteToken, loadFamiliesAndInvitations, notify]);

  useEffect(() => {
    if (session) {
      loadFamiliesAndInvitations();
    } else {
      setFamilies([]);
      setActiveFamilyId(null);
      setContacts([]);
      setMembers([]);
      setFamilyInvitations([]);
      setMyPendingInvitations([]);
    }
  }, [session, loadFamiliesAndInvitations]);

  const loadFamilyDetails = useCallback(
    async (familyId: string) => {
      setIsLoadingContacts(true);
      setContactsError(null);

      try {
        const [contactsRes, membersRes, invitesRes] = await Promise.all([
          supabase
            .from('contacts')
            .select('*')
            .eq('family_id', familyId)
            .order('name', { ascending: true }),
          supabase.rpc('get_family_members_with_profiles', {
            target_family_id: familyId,
          }),
          supabase
            .from('family_invitations')
            .select('*')
            .eq('family_id', familyId)
            .order('created_at', { ascending: false }),
        ]);

        if (contactsRes.error) throw contactsRes.error;
        if (membersRes.error) throw membersRes.error;
        if (invitesRes.error) throw invitesRes.error;

        const contactsWithAvatars = await attachSignedAvatars(
          (contactsRes.data ?? []) as Contact[]
        );
        setContacts(contactsWithAvatars);
        setMembers((membersRes.data ?? []) as FamilyMemberProfile[]);
        setFamilyInvitations((invitesRes.data ?? []) as FamilyInvitation[]);
      } catch (err) {
        setContactsError(getErrorMessage(err, 'Unable to fetch contacts from Supabase.'));
      } finally {
        setIsLoadingContacts(false);
      }
    },
    []
  );

  // Load contacts & subscribe to real-time updates for active family
  useEffect(() => {
    if (!session || !activeFamilyId) return;

    loadFamilyDetails(activeFamilyId);

    const channel = supabase
      .channel(`contacts:${activeFamilyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'contacts',
          filter: `family_id=eq.${activeFamilyId}`,
        },
        () => {
          supabase
            .from('contacts')
            .select('*')
            .eq('family_id', activeFamilyId)
            .order('name', { ascending: true })
            .then(async ({ data }) => {
              if (data) {
                const resolved = await attachSignedAvatars(data as Contact[]);
                setContacts(resolved);
              }
            });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session, activeFamilyId, loadFamilyDetails]);

  const activeFamily = families.find((f) => f.id === activeFamilyId) ?? null;

  // Contact CRUD handlers
  const handleAddContact = async (values: ContactFormValues) => {
    if (!activeFamilyId || !session) throw new Error('No active family selected.');

    const primaryPhone = values.phones[0]?.number ?? '';
    let uploadedAvatarPath = '';
    let uploadedSignedUrl: string | undefined;

    if (values.avatarFile) {
      const uploaded = await uploadContactAvatar(activeFamilyId, values.avatarFile);
      uploadedAvatarPath = uploaded.path;
      uploadedSignedUrl = uploaded.signedUrl;
    }

    const { data, error } = await supabase
      .from('contacts')
      .insert({
        family_id: activeFamilyId,
        name: values.name,
        phone: primaryPhone,
        phones: values.phones,
        email: values.email,
        address: values.address,
        avatar_url: uploadedAvatarPath,
        created_by: session.user.id,
      })
      .select()
      .single();

    if (error) {
      if (uploadedAvatarPath) {
        await removeContactAvatar(uploadedAvatarPath);
      }
      throw new Error(error.message);
    }

    const createdContact: Contact = {
      ...(data as Contact),
      avatarSrc: uploadedSignedUrl,
    };

    setContacts((prev) =>
      [...prev, createdContact].sort((a, b) => a.name.localeCompare(b.name))
    );
    notify('success', `Added ${values.name} to contacts.`);
  };

  const handleUpdateContact = async (contactId: string, values: ContactFormValues) => {
    if (!activeFamilyId) throw new Error('No active family selected.');

    const existing = contacts.find((c) => c.id === contactId);
    const oldAvatarPath = existing?.avatar_url ?? '';
    const primaryPhone = values.phones[0]?.number ?? '';

    let nextAvatarPath = values.removeAvatar ? '' : oldAvatarPath;
    let nextAvatarSrc = values.removeAvatar ? undefined : existing?.avatarSrc;
    let newlyUploadedPath = '';

    if (values.avatarFile) {
      const uploaded = await uploadContactAvatar(activeFamilyId, values.avatarFile);
      nextAvatarPath = uploaded.path;
      nextAvatarSrc = uploaded.signedUrl;
      newlyUploadedPath = uploaded.path;
    }

    const { data, error } = await supabase
      .from('contacts')
      .update({
        name: values.name,
        phone: primaryPhone,
        phones: values.phones,
        email: values.email,
        address: values.address,
        avatar_url: nextAvatarPath,
      })
      .eq('id', contactId)
      .eq('family_id', activeFamilyId)
      .select()
      .single();

    if (error) {
      if (newlyUploadedPath) {
        await removeContactAvatar(newlyUploadedPath);
      }
      throw new Error(error.message);
    }

    if (oldAvatarPath && (values.removeAvatar || newlyUploadedPath)) {
      await removeContactAvatar(oldAvatarPath);
    }

    const updatedContact: Contact = {
      ...(data as Contact),
      avatarSrc: nextAvatarSrc,
    };

    setContacts((prev) =>
      prev
        .map((c) => (c.id === contactId ? updatedContact : c))
        .sort((a, b) => a.name.localeCompare(b.name))
    );
    notify('success', `Updated ${values.name}.`);
  };

  const handleDeleteContact = async (contactId: string) => {
    if (!activeFamilyId) throw new Error('No active family selected.');

    const target = contacts.find((c) => c.id === contactId);
    const { error } = await supabase
      .from('contacts')
      .delete()
      .eq('id', contactId)
      .eq('family_id', activeFamilyId);

    if (error) {
      notify('error', error.message);
      throw new Error(error.message);
    }

    if (target?.avatar_url) {
      await removeContactAvatar(target.avatar_url);
    }

    setContacts((prev) => prev.filter((c) => c.id !== contactId));
    notify('success', `Removed ${target?.name ?? 'contact'}.`);
  };

  // Family & invitation handlers
  const handleCreateFamily = async (name: string) => {
    const { data, error } = await supabase.rpc('create_family', {
      family_name: name,
    });
    if (error) {
      notify('error', error.message);
      throw new Error(error.message);
    }

    const created = data as Family;
    await loadFamiliesAndInvitations();
    setActiveFamilyId(created.id);
    notify('success', `Created "${created.name}".`);
  };

  const handleRenameFamily = async (name: string) => {
    if (!activeFamilyId) return;
    const { data, error } = await supabase
      .from('families')
      .update({ name })
      .eq('id', activeFamilyId)
      .select()
      .single();

    if (error) {
      notify('error', error.message);
      throw new Error(error.message);
    }

    setFamilies((prev) => prev.map((f) => (f.id === activeFamilyId ? (data as Family) : f)));
    notify('success', 'Family name updated.');
  };

  const handleInviteMember = async (email: string, role: FamilyRole) => {
    if (!activeFamilyId || !session) return;

    const cleanEmail = email.trim().toLowerCase();
    if (members.some((m) => m.email.toLowerCase() === cleanEmail)) {
      const msg = `${cleanEmail} is already a member of this family.`;
      notify('info', msg);
      return;
    }

    const { data, error } = await supabase
      .from('family_invitations')
      .insert({
        family_id: activeFamilyId,
        email: cleanEmail,
        role,
        invited_by: session.user.id,
      })
      .select()
      .single();

    if (error) {
      const message = error.message.includes('duplicate')
        ? `A pending invitation already exists for ${cleanEmail}.`
        : error.message;
      notify('error', message);
      throw new Error(message);
    }

    setFamilyInvitations((prev) => [data as FamilyInvitation, ...prev]);
    notify('success', `Invitation created for ${cleanEmail}. Share the invite link or have them sign in.`);
  };

  const handleRevokeInvitation = async (invitationId: string) => {
    const { error } = await supabase
      .from('family_invitations')
      .delete()
      .eq('id', invitationId);

    if (error) {
      notify('error', error.message);
      return;
    }

    setFamilyInvitations((prev) => prev.filter((inv) => inv.id !== invitationId));
    notify('success', 'Invitation revoked.');
  };

  const handleAcceptInvitation = async (invitationId: string) => {
    const { data, error } = await supabase.rpc('accept_family_invitation', {
      invitation_id: invitationId,
    });
    if (error) {
      notify('error', error.message);
      return;
    }

    const joinedFamilyId = data as string;
    await loadFamiliesAndInvitations();
    setActiveFamilyId(joinedFamilyId);
    notify('success', 'Joined family directory!');
  };

  const handleDeclineInvitation = async (invitationId: string) => {
    const { error } = await supabase.rpc('decline_family_invitation', {
      invitation_id: invitationId,
    });
    if (error) {
      notify('error', error.message);
      return;
    }

    setMyPendingInvitations((prev) => prev.filter((inv) => inv.id !== invitationId));
    notify('info', 'Invitation declined.');
  };

  const handleUpdateMemberRole = async (memberId: string, role: FamilyRole) => {
    const { error } = await supabase.rpc('update_family_member_role', {
      target_member_id: memberId,
      new_role: role,
    });

    if (error) {
      notify('error', error.message);
      return;
    }

    if (activeFamilyId) {
      await loadFamilyDetails(activeFamilyId);
    }
    notify('success', 'Member role updated.');
  };

  const handleRemoveMember = async (memberId: string) => {
    const target = members.find((m) => m.id === memberId);
    const isLeaving = target?.user_id === session?.user.id;

    const { error } = await supabase.rpc('remove_family_member', {
      target_member_id: memberId,
    });

    if (error) {
      notify('error', error.message);
      return;
    }

    if (isLeaving) {
      setIsFamilyModalOpen(false);
      await loadFamiliesAndInvitations();
      notify('info', 'You left the family directory.');
    } else if (activeFamilyId) {
      await loadFamilyDetails(activeFamilyId);
      notify('success', 'Member removed from family.');
    }
  };

  const handleProfileUpdated = async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      setSession((prev) => (prev ? { ...prev, user: data.user } : prev));
    }
    if (activeFamilyId) {
      await loadFamilyDetails(activeFamilyId);
    }
  };

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      notify('error', error.message);
      return;
    }
    setIsFamilyModalOpen(false);
    setIsProfileModalOpen(false);
    setIsPasswordRecovery(false);
    notify('info', 'Signed out.');
  };

  if (!isSupabaseConfigured) {
    return <SupabaseSetupScreen />;
  }

  if (isAuthLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-brand-canvas">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-brand-primary" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-600">Loading Family Contacts...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {!session ? (
        <AuthScreen inviteToken={inviteToken} onNotify={notify} />
      ) : isLoadingFamilies && families.length === 0 ? (
        <div className="flex min-h-dvh items-center justify-center bg-brand-canvas">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-7 w-7 animate-spin text-brand-primary" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-600">Loading your family directory...</p>
          </div>
        </div>
      ) : !activeFamily ? (
        <FamilyOnboarding
          userEmail={session.user.email ?? ''}
          pendingInvitations={myPendingInvitations}
          onCreateFamily={handleCreateFamily}
          onAcceptInvitation={handleAcceptInvitation}
          onDeclineInvitation={handleDeclineInvitation}
          onOpenProfile={() => {
            setIsPasswordRecovery(false);
            setIsProfileModalOpen(true);
          }}
          onSignOut={handleSignOut}
        />
      ) : (
        <div className="min-h-dvh bg-brand-canvas pb-12">
          <Header
            families={families}
            activeFamily={activeFamily}
            onSelectFamily={(id) => setActiveFamilyId(id)}
            userEmail={session.user.email ?? ''}
            userName={(session.user.user_metadata?.full_name as string | undefined) ?? ''}
            pendingInvitesCount={myPendingInvitations.length}
            onOpenFamilySettings={() => setIsFamilyModalOpen(true)}
            onOpenProfile={() => {
              setIsPasswordRecovery(false);
              setIsProfileModalOpen(true);
            }}
            onSignOut={handleSignOut}
          />

          <Dashboard
            activeFamily={activeFamily}
            contacts={contacts}
            memberCount={members.length}
            isLoadingContacts={isLoadingContacts}
            contactsError={contactsError}
            onRetryContacts={() => loadFamilyDetails(activeFamily.id)}
            onAddContact={handleAddContact}
            onUpdateContact={handleUpdateContact}
            onDeleteContact={handleDeleteContact}
            onOpenFamilySettings={() => setIsFamilyModalOpen(true)}
          />

          <FamilySettingsModal
            key={activeFamily.id}
            open={isFamilyModalOpen}
            onClose={() => setIsFamilyModalOpen(false)}
            family={activeFamily}
            currentUserId={session.user.id}
            members={members}
            invitations={familyInvitations}
            myPendingInvitations={myPendingInvitations}
            onRenameFamily={handleRenameFamily}
            onInviteMember={handleInviteMember}
            onRevokeInvitation={handleRevokeInvitation}
            onUpdateMemberRole={handleUpdateMemberRole}
            onRemoveMember={handleRemoveMember}
            onCreateAnotherFamily={handleCreateFamily}
            onAcceptPendingInvitation={handleAcceptInvitation}
            onNotify={notify}
          />
        </div>
      )}

      {session && (
        <ProfileModal
          open={isProfileModalOpen}
          onClose={() => {
            setIsProfileModalOpen(false);
            setIsPasswordRecovery(false);
          }}
          userEmail={session.user.email ?? ''}
          userName={(session.user.user_metadata?.full_name as string | undefined) ?? ''}
          userPhone={(session.user.user_metadata?.phone as string | undefined) ?? ''}
          createdAt={session.user.created_at}
          activeFamilyName={activeFamily?.name}
          activeFamilyRole={
            members.find((m) => m.user_id === session.user.id)?.role
          }
          isRecoveryMode={isPasswordRecovery}
          onProfileUpdated={handleProfileUpdated}
          onSignOut={handleSignOut}
          onNotify={notify}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default App;
