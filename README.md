# Family Contacts

A responsive, minimal, and secure shared contact directory built for families. Family members can authenticate with Supabase, invite relatives by email, and securely store, search, call, email, and navigate to shared contacts from any desktop or mobile device.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite
- **Styling:** Tailwind CSS v4 (mobile-first, minimal neutral palette with teal accents)
- **Icons:** Lucide React
- **Backend & Database:** Supabase (PostgreSQL + Authentication + Row Level Security + Realtime)
- **Testing:** Vitest, Testing Library, jsdom

## Features

- **Shared Family Directory:** Create a family group, invite family members by email (or shareable invite link), and manage `admin` / `member` roles.
- **Full Contact CRUD:** Add, edit, and delete contacts (`Name`, `Phone Number`, `Email ID`, `Address / Location`) persisted directly in Supabase PostgreSQL with duplicate-submission protection and delete confirmation dialogs.
- **Instant Multi-Field Search:** Live case-insensitive partial search across name, phone number (including raw digits), email, and address.
- **One-Tap Actions:**
  - **Call:** Uses `tel:` links (e.g., `tel:+919876543210`) to open the native phone dialer.
  - **Email:** Uses `mailto:` links to open the default email client.
  - **Directions:** Opens the URL-encoded address in Google Maps (`https://www.google.com/maps/search/?api=1&query=...`), deep-linking directly into the Google Maps mobile app on iOS and Android.
- **Strict Row Level Security (RLS):** Unauthenticated requests are blocked; authenticated users can only read/write contacts and invitations belonging to families they are members of.
- **Real-Time Sync:** Changes made by one family member appear automatically for other signed-in members via Supabase Realtime.

---

## Project Structure

```text
├── supabase/
│   └── schema.sql                  # Tables, indexes, triggers, RPCs, and RLS policies
├── src/
│   ├── components/
│   │   ├── auth/
│   │   │   └── AuthScreen.tsx      # Sign in & create account UI
│   │   ├── contacts/
│   │   │   ├── ContactCard.tsx     # Contact card with Call, Email, Directions
│   │   │   ├── ContactFormModal.tsx# Add/Edit contact modal with validation
│   │   │   └── DeleteContactModal.tsx # Delete confirmation modal
│   │   ├── dashboard/
│   │   │   ├── Dashboard.tsx       # Search bar, contact count, responsive grid
│   │   │   └── Header.tsx          # Logo, family switcher, account controls
│   │   ├── family/
│   │   │   ├── FamilyOnboarding.tsx    # Create family / accept initial invites
│   │   │   └── FamilySettingsModal.tsx # Members, roles, email invitations
│   │   └── ui/
│   │       ├── ModalDialog.tsx     # Accessible native <dialog> wrapper
│   │       ├── SupabaseSetupScreen.tsx
│   │       └── ToastContainer.tsx
│   ├── lib/
│   │   ├── contactUtils.ts         # URI builders, search filter, validation
│   │   └── supabase.ts             # Supabase client initialization
│   ├── test/                       # Unit & component tests
│   └── types/
│       └── database.ts             # TypeScript interfaces
├── .env.example
└── README.md
```

---

## Step-by-Step Setup

### 1. Create a Supabase Project

1. Sign in to [Supabase](https://supabase.com) and create a new project.
2. Wait for the database to finish provisioning.

### 2. Apply the Database Schema & RLS Policies

1. In your Supabase Dashboard, open **SQL Editor** → **New query**.
2. Copy the entire contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
3. This creates:
   - Tables: `families`, `family_members`, `family_invitations`, `contacts`
   - Indexes for fast family and contact lookups
   - `SECURITY DEFINER` helper functions (`is_family_member`, `is_family_admin`, `create_family`, `accept_family_invitation`, `accept_family_invitation_by_token`, `get_family_members_with_profiles`, etc.)
   - Row Level Security (RLS) policies restricting all data access to authenticated members of each family
   - Realtime publication for `public.contacts`

### 3. Configure Supabase Authentication

1. In Supabase Dashboard, go to **Authentication** → **Providers** → **Email**.
2. Ensure **Email** provider is enabled.
3. Under **Authentication** → **URL Configuration**:
   - Set **Site URL** to `http://localhost:5173` for local development (or your production URL when deployed).
   - Add your local and production URLs to **Redirect URLs** (e.g., `http://localhost:5173/**`, `https://your-domain.vercel.app/**`).

### 4. Configure Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Fill in your project credentials from **Supabase Dashboard** → **Project Settings** → **API**:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> **Security Note:** Never put your `service_role` key in `.env` or frontend code. Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` belong in the client app; all access control is enforced by Supabase RLS.

### 5. Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### 6. Run Tests & Production Build

```bash
# Type check
npm run typecheck

# Run unit & component tests
npm test

# Build production bundle
npm run build
```

---

## Inviting Family Members

1. Sign in and create your family directory (e.g., **Sharma Family**). You are assigned the `admin` role automatically.
2. Click **Family** in the header (or **Manage & invite**).
3. Enter your relative's email address, select `Member` or `Admin`, and click **Send Invite**.
4. You can either:
   - Have them register/sign in with that email address — the pending invitation will appear automatically for them to click **Accept & Join**, **or**
   - Click **Copy link** next to the pending invitation and send them the `?invite=<token>` URL directly.

---

## Deploying to Production

You can deploy the static Vite bundle (`dist/`) to **Vercel**, **Netlify**, or **Cloudflare Pages**:

### Vercel / Netlify

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the project in Vercel or Netlify:
   - **Build command:** `npm run build`
   - **Output directory:** `dist`
3. Add environment variables in the hosting dashboard:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Update **Site URL** and **Redirect URLs** in **Supabase Dashboard → Authentication → URL Configuration** to match your deployed HTTPS URL.
