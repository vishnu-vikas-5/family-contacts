import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2, MailCheck, ShieldCheck, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface AuthScreenProps {
  inviteToken: string | null;
  onNotify: (variant: 'success' | 'error' | 'info', message: string) => void;
}

export function AuthScreen({ inviteToken, onNotify }: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [resetSentEmail, setResetSentEmail] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanEmail = email.trim();
    const cleanName = fullName.trim();

    if (mode === 'reset') {
      if (!cleanEmail) {
        setErrorMessage('Please enter your email address.');
        return;
      }

      setErrorMessage(null);
      setIsSubmitting(true);
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
        setResetSentEmail(cleanEmail);
        onNotify('info', `Password reset email sent to ${cleanEmail}.`);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to send password reset email.';
        setErrorMessage(msg);
        onNotify('error', msg);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!cleanEmail || !password) {
      setErrorMessage('Please enter your email address and password.');
      return;
    }

    if (mode === 'signup' && !cleanName) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) throw error;
        onNotify('success', 'Signed in successfully.');
      } else {
        const redirectUrl = inviteToken
          ? `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(inviteToken)}`
          : window.location.origin;

        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: redirectUrl,
            data: {
              full_name: cleanName,
            },
          },
        });
        if (error) throw error;

        if (!data.session) {
          setConfirmationEmail(cleanEmail);
          onNotify('info', 'Account created. Check your email to confirm your address.');
        } else {
          onNotify('success', 'Welcome to Family Contacts!');
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed. Please try again.';
      setErrorMessage(msg);
      onNotify('error', msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col justify-center bg-brand-canvas px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-primary text-white shadow-sm">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Family Contacts
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            A private, shared contact directory for your family.
          </p>
        </div>

        {inviteToken && (
          <div className="mb-4 flex items-start gap-3 rounded-2xl border border-brand-steel/60 bg-brand-cream/75 px-4 py-3 text-sm text-slate-800">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-primary-deep" aria-hidden="true" />
            <p>
              You have a family invitation waiting. Sign in or create an account with the invited
              email address to join.
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-brand-steel/45 bg-white p-6 shadow-sm sm:p-8">
          {confirmationEmail || resetSentEmail ? (
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand-mint/45 text-brand-primary-deep">
                <MailCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900">Check your inbox</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {resetSentEmail ? (
                  <>
                    We sent a password reset link to{' '}
                    <span className="font-medium text-slate-900">{resetSentEmail}</span>. Open the
                    link in your email to choose a new password.
                  </>
                ) : (
                  <>
                    We sent a confirmation link to{' '}
                    <span className="font-medium text-slate-900">{confirmationEmail}</span>. Confirm
                    your email, then return here to sign in.
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setConfirmationEmail(null);
                  setResetSentEmail(null);
                  setMode('signin');
                }}
                className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
              >
                Back to Sign In
              </button>
            </div>
          ) : mode === 'reset' ? (
            <>
              <div className="mb-5">
                <h2 className="text-lg font-semibold text-slate-900">Reset your password</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Enter your account email and we will send you a password reset link.
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="mb-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                >
                  {errorMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="reset-email"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Email address <span aria-hidden="true" className="text-red-600">*</span>
                  </label>
                  <input
                    id="reset-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="username"
                    spellCheck={false}
                    autoCapitalize="none"
                    autoCorrect="off"
                    enterKeyHint="done"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="field-control min-h-12 w-full rounded-xl border border-brand-steel/60 bg-white px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Send Reset Link
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMessage(null);
                  }}
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-xl text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                >
                  Back to Sign In
                </button>
              </form>
            </>
          ) : (
            <>
              <div
                className="mb-6 grid grid-cols-2 rounded-xl bg-brand-mint/25 p-1"
                role="tablist"
                aria-label="Authentication mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signin'}
                  onClick={() => {
                    setMode('signin');
                    setErrorMessage(null);
                  }}
                  className={`min-h-10 rounded-lg text-sm font-medium transition-colors ${
                    mode === 'signin'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => {
                    setMode('signup');
                    setErrorMessage(null);
                  }}
                  className={`min-h-10 rounded-lg text-sm font-medium transition-colors ${
                    mode === 'signup'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="mb-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                >
                  {errorMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-full-name"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Full name <span aria-hidden="true" className="text-red-600">*</span>
                    </label>
                    <input
                      id="auth-full-name"
                      name="full_name"
                      type="text"
                      required
                      autoComplete="name"
                      enterKeyHint="next"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Aarav Sharma"
                      className="field-control min-h-12 w-full rounded-xl border border-brand-steel/60 bg-white px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Email address <span aria-hidden="true" className="text-red-600">*</span>
                  </label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="username"
                    spellCheck={false}
                    autoCapitalize="none"
                    autoCorrect="off"
                    enterKeyHint="next"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="field-control min-h-12 w-full rounded-xl border border-brand-steel/60 bg-white px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-password"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Password <span aria-hidden="true" className="text-red-600">*</span>
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('reset');
                          setErrorMessage(null);
                        }}
                        className="text-xs font-medium text-brand-primary-deep hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  {mode === 'signup' && (
                    <p id="auth-password-hint" className="mb-1.5 text-xs text-slate-500">
                      Use at least 6 characters.
                    </p>
                  )}
                  <div className="relative">
                    <input
                      id="auth-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      enterKeyHint="done"
                      aria-describedby={mode === 'signup' ? 'auth-password-hint' : undefined}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="field-control min-h-12 w-full rounded-xl border border-brand-steel/60 bg-white py-2.5 pr-12 pl-3.5 text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-3 focus:ring-brand-primary/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-pressed={showPassword}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-1 my-auto inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-brand-mint/30 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-brand-primary"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="mt-2 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {mode === 'signin' ? 'Sign In' : 'Create Account'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
