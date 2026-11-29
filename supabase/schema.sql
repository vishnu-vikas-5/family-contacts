-- ============================================================================
-- Family Contacts - Supabase PostgreSQL Schema, Indexes, Functions & RLS
-- Run this script in the Supabase SQL Editor (Dashboard -> SQL Editor).
-- ============================================================================

-- Enable pgcrypto for gen_random_uuid() if not already enabled
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Tables
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.families (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  created_by UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.family_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT family_members_unique_user UNIQUE (family_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.family_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  email TEXT NOT NULL CHECK (char_length(trim(email)) BETWEEN 3 AND 254),
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked')),
  token UUID NOT NULL DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 150),
  phone TEXT NOT NULL CHECK (char_length(trim(phone)) BETWEEN 1 AND 40),
  phones JSONB NOT NULL DEFAULT '[]'::jsonb,
  email TEXT NOT NULL DEFAULT '' CHECK (char_length(email) <= 254),
  address TEXT NOT NULL DEFAULT '' CHECK (char_length(address) <= 500),
  avatar_url TEXT NOT NULL DEFAULT '',
  created_by UUID DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Idempotent migration for existing deployments
ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS phones JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT '';

UPDATE public.contacts
SET phones = jsonb_build_array(jsonb_build_object('label', 'Mobile', 'number', phone))
WHERE phones = '[]'::jsonb
  AND char_length(trim(phone)) > 0;

-- ----------------------------------------------------------------------------
-- 2. Indexes
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_family_members_user_id
  ON public.family_members (user_id);

CREATE INDEX IF NOT EXISTS idx_family_members_family_id
  ON public.family_members (family_id);

CREATE INDEX IF NOT EXISTS idx_contacts_family_id
  ON public.contacts (family_id);

CREATE INDEX IF NOT EXISTS idx_contacts_family_name
  ON public.contacts (family_id, lower(name));

CREATE INDEX IF NOT EXISTS idx_family_invitations_family_id
  ON public.family_invitations (family_id);

CREATE INDEX IF NOT EXISTS idx_family_invitations_email_status
  ON public.family_invitations (lower(email), status);

CREATE UNIQUE INDEX IF NOT EXISTS idx_family_invitations_unique_pending
  ON public.family_invitations (family_id, lower(email))
  WHERE status = 'pending';

CREATE UNIQUE INDEX IF NOT EXISTS idx_family_invitations_token
  ON public.family_invitations (token);

-- ----------------------------------------------------------------------------
-- 3. Helper Functions & Triggers (SECURITY DEFINER to avoid RLS recursion)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_family_member(target_family_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.family_members
    WHERE family_id = target_family_id
      AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_family_admin(target_family_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.family_members
    WHERE family_id = target_family_id
      AND user_id = auth.uid()
      AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_contacts_updated_at ON public.contacts;
CREATE TRIGGER trg_contacts_updated_at
  BEFORE UPDATE ON public.contacts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_family_creator()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.created_by IS NOT NULL THEN
    INSERT INTO public.family_members (family_id, user_id, role)
    VALUES (NEW.id, NEW.created_by, 'admin')
    ON CONFLICT (family_id, user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_families_add_creator ON public.families;
CREATE TRIGGER trg_families_add_creator
  AFTER INSERT ON public.families
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_family_creator();

-- Normalize invitation email to lowercase trimmed format
CREATE OR REPLACE FUNCTION public.normalize_invitation_email()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.email = lower(trim(NEW.email));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_invitation_email ON public.family_invitations;
CREATE TRIGGER trg_normalize_invitation_email
  BEFORE INSERT OR UPDATE ON public.family_invitations
  FOR EACH ROW
  EXECUTE FUNCTION public.normalize_invitation_email();

-- ----------------------------------------------------------------------------
-- 4. RPCs for Family Creation, Member Directory & Secure Invitations
-- ----------------------------------------------------------------------------

-- Create a new family and automatically assign the caller as admin
CREATE OR REPLACE FUNCTION public.create_family(family_name TEXT)
RETURNS public.families
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_clean_name TEXT := trim(coalesce(family_name, ''));
  v_family public.families;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF char_length(v_clean_name) < 1 OR char_length(v_clean_name) > 120 THEN
    RAISE EXCEPTION 'Family name must be between 1 and 120 characters';
  END IF;

  INSERT INTO public.families (name, created_by)
  VALUES (v_clean_name, v_user_id)
  RETURNING * INTO v_family;

  INSERT INTO public.family_members (family_id, user_id, role)
  VALUES (v_family.id, v_user_id, 'admin')
  ON CONFLICT (family_id, user_id) DO NOTHING;

  RETURN v_family;
END;
$$;

-- Return family members along with display name and email (only for members of that family)
CREATE OR REPLACE FUNCTION public.get_family_members_with_profiles(target_family_id UUID)
RETURNS TABLE (
  id UUID,
  family_id UUID,
  user_id UUID,
  role TEXT,
  created_at TIMESTAMPTZ,
  email TEXT,
  full_name TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.is_family_member(target_family_id) THEN
    RAISE EXCEPTION 'Access denied: you are not a member of this family';
  END IF;

  RETURN QUERY
  SELECT
    fm.id,
    fm.family_id,
    fm.user_id,
    fm.role,
    fm.created_at,
    coalesce(u.email, '')::TEXT AS email,
    coalesce(u.raw_user_meta_data ->> 'full_name', split_part(coalesce(u.email, ''), '@', 1))::TEXT AS full_name
  FROM public.family_members fm
  JOIN auth.users u ON u.id = fm.user_id
  WHERE fm.family_id = target_family_id
  ORDER BY
    CASE WHEN fm.role = 'admin' THEN 0 ELSE 1 END,
    fm.created_at ASC;
END;
$$;

-- Return pending invitations for the currently signed-in user's email
CREATE OR REPLACE FUNCTION public.get_my_pending_invitations()
RETURNS TABLE (
  id UUID,
  family_id UUID,
  family_name TEXT,
  email TEXT,
  role TEXT,
  token UUID,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
BEGIN
  IF auth.uid() IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  RETURN QUERY
  SELECT
    fi.id,
    fi.family_id,
    f.name AS family_name,
    fi.email,
    fi.role,
    fi.token,
    fi.created_at
  FROM public.family_invitations fi
  JOIN public.families f ON f.id = fi.family_id
  WHERE fi.status = 'pending'
    AND lower(fi.email) = v_email
  ORDER BY fi.created_at DESC;
END;
$$;

-- Accept an invitation by ID (verifies caller's verified JWT email matches the invite)
CREATE OR REPLACE FUNCTION public.accept_family_invitation(invitation_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email TEXT := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_invite public.family_invitations;
BEGIN
  IF v_user_id IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT *
  INTO v_invite
  FROM public.family_invitations
  WHERE id = invitation_id
    AND status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found or no longer pending';
  END IF;

  IF lower(v_invite.email) <> v_email THEN
    RAISE EXCEPTION 'This invitation was sent to a different email address (%)', v_invite.email;
  END IF;

  INSERT INTO public.family_members (family_id, user_id, role)
  VALUES (v_invite.family_id, v_user_id, v_invite.role)
  ON CONFLICT (family_id, user_id) DO NOTHING;

  UPDATE public.family_invitations
  SET status = 'accepted',
      accepted_at = now()
  WHERE id = v_invite.id;

  RETURN v_invite.family_id;
END;
$$;

-- Accept an invitation via shareable invite token link
CREATE OR REPLACE FUNCTION public.accept_family_invitation_by_token(invite_token UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email TEXT := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_invite public.family_invitations;
BEGIN
  IF v_user_id IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT *
  INTO v_invite
  FROM public.family_invitations
  WHERE token = invite_token
    AND status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation link is invalid, expired, or already used';
  END IF;

  IF lower(v_invite.email) <> v_email THEN
    RAISE EXCEPTION 'Please sign in with % to accept this invitation', v_invite.email;
  END IF;

  INSERT INTO public.family_members (family_id, user_id, role)
  VALUES (v_invite.family_id, v_user_id, v_invite.role)
  ON CONFLICT (family_id, user_id) DO NOTHING;

  UPDATE public.family_invitations
  SET status = 'accepted',
      accepted_at = now()
  WHERE id = v_invite.id;

  RETURN v_invite.family_id;
END;
$$;

-- Decline a pending invitation addressed to the caller's email
CREATE OR REPLACE FUNCTION public.decline_family_invitation(invitation_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
BEGIN
  IF auth.uid() IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  UPDATE public.family_invitations
  SET status = 'revoked'
  WHERE id = invitation_id
    AND status = 'pending'
    AND lower(email) = v_email;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pending invitation not found';
  END IF;
END;
$$;

-- Update a member's role (admin only, cannot demote the last admin)
CREATE OR REPLACE FUNCTION public.update_family_member_role(target_member_id UUID, new_role TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.family_members;
  v_admin_count INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF new_role NOT IN ('admin', 'member') THEN
    RAISE EXCEPTION 'Invalid role';
  END IF;

  SELECT * INTO v_member FROM public.family_members WHERE id = target_member_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Family member not found';
  END IF;

  IF NOT public.is_family_admin(v_member.family_id) THEN
    RAISE EXCEPTION 'Only family admins can change roles';
  END IF;

  IF v_member.role = 'admin' AND new_role = 'member' THEN
    SELECT count(*) INTO v_admin_count
    FROM public.family_members
    WHERE family_id = v_member.family_id AND role = 'admin';

    IF v_admin_count <= 1 THEN
      RAISE EXCEPTION 'A family must have at least one admin';
    END IF;
  END IF;

  UPDATE public.family_members
  SET role = new_role
  WHERE id = target_member_id;
END;
$$;

-- Remove a member or leave a family (prevents leaving remaining members without an admin)
CREATE OR REPLACE FUNCTION public.remove_family_member(target_member_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.family_members;
  v_admin_count INTEGER;
  v_total_count INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_member FROM public.family_members WHERE id = target_member_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Family member not found';
  END IF;

  IF v_member.user_id <> auth.uid() AND NOT public.is_family_admin(v_member.family_id) THEN
    RAISE EXCEPTION 'Only family admins can remove other members';
  END IF;

  SELECT count(*) INTO v_total_count
  FROM public.family_members
  WHERE family_id = v_member.family_id;

  IF v_member.role = 'admin' AND v_total_count > 1 THEN
    SELECT count(*) INTO v_admin_count
    FROM public.family_members
    WHERE family_id = v_member.family_id AND role = 'admin';

    IF v_admin_count <= 1 THEN
      RAISE EXCEPTION 'Promote another member to admin before removing the last admin';
    END IF;
  END IF;

  DELETE FROM public.family_members WHERE id = target_member_id;

  -- If the last member left, remove the now-empty family
  IF v_total_count = 1 THEN
    DELETE FROM public.families WHERE id = v_member.family_id;
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Row Level Security (RLS)
-- ----------------------------------------------------------------------------

ALTER TABLE public.families ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;

-- families policies
DROP POLICY IF EXISTS "families_select_members" ON public.families;
CREATE POLICY "families_select_members"
  ON public.families
  FOR SELECT
  TO authenticated
  USING (public.is_family_member(id) OR created_by = auth.uid());

DROP POLICY IF EXISTS "families_insert_authenticated" ON public.families;
CREATE POLICY "families_insert_authenticated"
  ON public.families
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND created_by = auth.uid());

DROP POLICY IF EXISTS "families_update_admins" ON public.families;
CREATE POLICY "families_update_admins"
  ON public.families
  FOR UPDATE
  TO authenticated
  USING (public.is_family_admin(id))
  WITH CHECK (public.is_family_admin(id));

DROP POLICY IF EXISTS "families_delete_admins" ON public.families;
CREATE POLICY "families_delete_admins"
  ON public.families
  FOR DELETE
  TO authenticated
  USING (public.is_family_admin(id));

-- family_members policies
DROP POLICY IF EXISTS "family_members_select_members" ON public.family_members;
CREATE POLICY "family_members_select_members"
  ON public.family_members
  FOR SELECT
  TO authenticated
  USING (public.is_family_member(family_id));

DROP POLICY IF EXISTS "family_members_insert_admins" ON public.family_members;
CREATE POLICY "family_members_insert_admins"
  ON public.family_members
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_family_admin(family_id));

DROP POLICY IF EXISTS "family_members_update_admins" ON public.family_members;
CREATE POLICY "family_members_update_admins"
  ON public.family_members
  FOR UPDATE
  TO authenticated
  USING (public.is_family_admin(family_id))
  WITH CHECK (public.is_family_admin(family_id));

DROP POLICY IF EXISTS "family_members_delete_admins_or_self" ON public.family_members;
CREATE POLICY "family_members_delete_admins_or_self"
  ON public.family_members
  FOR DELETE
  TO authenticated
  USING (public.is_family_admin(family_id) OR user_id = auth.uid());

-- family_invitations policies
DROP POLICY IF EXISTS "family_invitations_select_admins_or_invitee" ON public.family_invitations;
CREATE POLICY "family_invitations_select_admins_or_invitee"
  ON public.family_invitations
  FOR SELECT
  TO authenticated
  USING (
    public.is_family_admin(family_id)
    OR lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

DROP POLICY IF EXISTS "family_invitations_insert_admins" ON public.family_invitations;
CREATE POLICY "family_invitations_insert_admins"
  ON public.family_invitations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_family_admin(family_id)
    AND invited_by = auth.uid()
  );

DROP POLICY IF EXISTS "family_invitations_update_admins" ON public.family_invitations;
CREATE POLICY "family_invitations_update_admins"
  ON public.family_invitations
  FOR UPDATE
  TO authenticated
  USING (public.is_family_admin(family_id))
  WITH CHECK (public.is_family_admin(family_id));

DROP POLICY IF EXISTS "family_invitations_delete_admins" ON public.family_invitations;
CREATE POLICY "family_invitations_delete_admins"
  ON public.family_invitations
  FOR DELETE
  TO authenticated
  USING (public.is_family_admin(family_id));

-- contacts policies (strictly restricted to members of that family)
DROP POLICY IF EXISTS "contacts_select_family_members" ON public.contacts;
CREATE POLICY "contacts_select_family_members"
  ON public.contacts
  FOR SELECT
  TO authenticated
  USING (public.is_family_member(family_id));

DROP POLICY IF EXISTS "contacts_insert_family_members" ON public.contacts;
CREATE POLICY "contacts_insert_family_members"
  ON public.contacts
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_family_member(family_id));

DROP POLICY IF EXISTS "contacts_update_family_members" ON public.contacts;
CREATE POLICY "contacts_update_family_members"
  ON public.contacts
  FOR UPDATE
  TO authenticated
  USING (public.is_family_member(family_id))
  WITH CHECK (public.is_family_member(family_id));

DROP POLICY IF EXISTS "contacts_delete_family_members" ON public.contacts;
CREATE POLICY "contacts_delete_family_members"
  ON public.contacts
  FOR DELETE
  TO authenticated
  USING (public.is_family_member(family_id));

-- ----------------------------------------------------------------------------
-- 6. Table, Schema & Function Permissions + Realtime Publication
-- ----------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public TO authenticated;

REVOKE ALL ON TABLE
  public.families,
  public.family_members,
  public.family_invitations,
  public.contacts
FROM anon, PUBLIC;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.families,
  public.family_members,
  public.family_invitations,
  public.contacts
TO authenticated;

REVOKE ALL ON FUNCTION public.is_family_member(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_family_admin(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_family(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_family_members_with_profiles(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_pending_invitations() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_family_invitation(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_family_invitation_by_token(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.decline_family_invitation(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_family_member_role(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.remove_family_member(UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_family_member(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_family_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_family(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_family_members_with_profiles(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_pending_invitations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_family_invitation(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_family_invitation_by_token(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decline_family_invitation(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_family_member_role(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_family_member(UUID) TO authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.contacts;
    EXCEPTION
      WHEN duplicate_object THEN NULL;
    END;
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. Storage Bucket & RLS for Contact Profile Pictures
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.try_parse_uuid(input_text TEXT)
RETURNS UUID
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  RETURN input_text::UUID;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.try_parse_uuid(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.try_parse_uuid(TEXT) TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'contact-avatars',
  'contact-avatars',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "contact_avatars_select_family" ON storage.objects;
CREATE POLICY "contact_avatars_select_family"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'contact-avatars'
    AND public.is_family_member(public.try_parse_uuid((storage.foldername(name))[1]))
  );

DROP POLICY IF EXISTS "contact_avatars_insert_family" ON storage.objects;
CREATE POLICY "contact_avatars_insert_family"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'contact-avatars'
    AND public.is_family_member(public.try_parse_uuid((storage.foldername(name))[1]))
  );

DROP POLICY IF EXISTS "contact_avatars_update_family" ON storage.objects;
CREATE POLICY "contact_avatars_update_family"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'contact-avatars'
    AND public.is_family_member(public.try_parse_uuid((storage.foldername(name))[1]))
  )
  WITH CHECK (
    bucket_id = 'contact-avatars'
    AND public.is_family_member(public.try_parse_uuid((storage.foldername(name))[1]))
  );

DROP POLICY IF EXISTS "contact_avatars_delete_family" ON storage.objects;
CREATE POLICY "contact_avatars_delete_family"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'contact-avatars'
    AND public.is_family_member(public.try_parse_uuid((storage.foldername(name))[1]))
  );
