import { Database, KeyRound, Terminal } from 'lucide-react';

export function SupabaseSetupScreen() {
  return (
    <div className="min-h-dvh bg-brand-canvas px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-xl rounded-2xl border border-brand-steel/45 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-mint/50 text-brand-primary-deep">
          <Database className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Connect your Supabase project
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          <strong>Family Contacts</strong> requires a Supabase project URL and anonymous key in
          your environment configuration before users can sign in and store contacts.
        </p>

        <ol className="mt-6 space-y-4 text-sm text-slate-700">
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-primary text-xs font-semibold text-white">
              1
            </span>
            <div>
              <p className="font-medium text-slate-900">Run the database schema</p>
              <p className="mt-0.5 text-slate-500">
                Open your Supabase SQL Editor and run the contents of{' '}
                <code className="rounded bg-brand-cream px-1.5 py-0.5 text-xs text-slate-800">
                  supabase/schema.sql
                </code>
                .
              </p>
            </div>
          </li>

          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-primary text-xs font-semibold text-white">
              2
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-slate-900">Configure environment variables</p>
              <p className="mt-0.5 text-slate-500">
                Copy <code className="rounded bg-brand-cream px-1.5 py-0.5 text-xs">.env.example</code>{' '}
                to <code className="rounded bg-brand-cream px-1.5 py-0.5 text-xs">.env</code> and add
                your project credentials:
              </p>
              <pre className="mt-2 overflow-x-auto rounded-xl border border-brand-steel/40 bg-slate-900 p-3 text-xs text-slate-100">
{`VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key`}
              </pre>
            </div>
          </li>

          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-primary text-xs font-semibold text-white">
              3
            </span>
            <div>
              <p className="font-medium text-slate-900">Restart the development server</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-slate-500">
                <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                Run <code className="rounded bg-brand-cream px-1.5 py-0.5 text-xs">npm run dev</code>{' '}
                to load the new <KeyRound className="inline h-3.5 w-3.5" aria-hidden="true" /> keys.
              </p>
            </div>
          </li>
        </ol>
      </div>
    </div>
  );
}
