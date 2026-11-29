export type FamilyRole = 'admin' | 'member';

export interface Family {
  id: string;
  name: string;
  created_by: string;
  created_at: string;
}

export interface FamilyMemberProfile {
  id: string;
  family_id: string;
  user_id: string;
  role: FamilyRole;
  created_at: string;
  email: string;
  full_name: string;
}

export interface FamilyInvitation {
  id: string;
  family_id: string;
  email: string;
  role: FamilyRole;
  invited_by: string | null;
  status: 'pending' | 'accepted' | 'revoked';
  token: string;
  created_at: string;
  accepted_at: string | null;
}

export interface PendingUserInvitation {
  id: string;
  family_id: string;
  family_name: string;
  email: string;
  role: FamilyRole;
  token: string;
  created_at: string;
}

export interface PhoneEntry {
  label: string;
  number: string;
}

export interface Contact {
  id: string;
  family_id: string;
  name: string;
  phone: string;
  phones?: PhoneEntry[];
  email: string;
  address: string;
  avatar_url?: string;
  avatarSrc?: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ContactFormValues {
  name: string;
  phones: PhoneEntry[];
  email: string;
  address: string;
  avatarFile?: File | null;
  removeAvatar?: boolean;
}
