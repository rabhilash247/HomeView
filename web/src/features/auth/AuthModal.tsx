import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

interface AuthModalProps {
  open: boolean;
  onClose?: () => void;
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg width="15" height="16" viewBox="0 0 170 170" fill="currentColor" aria-hidden="true">
      <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.13-1.9-14.34-6.08-3.69-3.03-7.61-7.82-11.77-14.37-5.93-9.28-10.72-20.08-14.37-32.42-3.65-12.34-5.48-24.16-5.48-35.46 0-13.21 3.31-24.18 9.94-32.91 6.63-8.73 14.95-13.21 24.96-13.44 4.91 0 10.67 1.52 17.28 4.55 6.6 3.03 10.84 4.57 12.74 4.62 1.56 0 6.19-1.79 13.89-5.37 7.7-3.58 14.18-5.06 19.44-4.45 14.35 1.16 25.13 6.84 32.33 17.04-12.82 7.78-19.12 18.67-18.9 32.67.22 10.91 4.16 20 11.83 27.27 5.36 5.09 11.51 8.1 18.46 9.03-1.48 4.35-3.09 8.46-4.82 12.32zM119.22 31.01c0 8.53-3.12 16.51-9.36 23.94-7.53 8.81-16.65 13.89-26.55 13.09-.13-1.06-.2-2.18-.2-3.36 0-8.19 3.55-16.95 10.65-24.64 3.39-3.77 7.68-6.9 12.88-9.39 5.2-2.49 10.12-3.87 14.76-4.13.18 1.53.26 3.03.26 4.49z" />
    </svg>
  );
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const isSignUp = mode === 'signup';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!supabase || !isSupabaseConfigured) {
      setError('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in web/.env.');
      return;
    }
    setSubmitting(true);
    const result = isSignUp
      ? await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName.trim() } },
        })
      : await supabase.auth.signInWithPassword({ email, password });
    setSubmitting(false);

    if (result.error) {
      setError(result.error.message);
    } else if (onClose) {
      onClose();
    }
  };

  const handleOAuth = async (provider: 'google' | 'apple') => {
    if (!supabase) return;
    await supabase.auth.signInWithOAuth({ provider });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div
        className="relative w-full max-w-[420px] rounded-[32px] bg-[#12151d]/85 border border-white/10 p-8 backdrop-blur-2xl"
        style={{
          boxShadow:
            '0 30px 80px -15px rgba(0,0,0,0.95), inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -1px 0 rgba(255,255,255,0.05)',
        }}
      >
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-5 right-5 p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center mb-3 shadow-inner">
            <Logo showWordmark={false} size={22} />
          </div>
          <span className="text-sm font-semibold text-white mb-2">HomeView</span>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            {isSignUp ? 'Create Your Account' : 'Hey Viewer!'}
          </h1>
          <p className="text-xs text-neutral-400 mt-1.5 max-w-[260px]">
            {isSignUp
              ? 'Register to access Smart Home intelligence and EnergyShare.'
              : 'Sign in to access Smart Home intelligence and EnergyShare.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {isSignUp && (
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full Name (optional)"
              className="w-full h-11 px-4 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-white/30"
            />
          )}

          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full h-11 px-4 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-white/30"
          />

          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full h-11 px-4 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-white/30"
          />

          {!isSignUp && (
            <div className="flex justify-end">
              <span className="text-[11px] text-neutral-500">Forgot Password?</span>
            </div>
          )}

          {error && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 mt-1 rounded-xl bg-white hover:bg-neutral-100 text-black text-sm font-semibold shadow-[0_6px_24px_rgba(255,255,255,0.2)] transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting
              ? 'Please wait...'
              : isSignUp
                ? 'Start register'
                : 'Sign in to Dashboard'}
          </button>
        </form>

        <div className="flex items-center gap-3 my-4">
          <div className="flex-1 h-px bg-white/10" />
          <span className="text-[10px] font-medium text-neutral-500 uppercase">OR</span>
          <div className="flex-1 h-px bg-white/10" />
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => handleOAuth('google')}
            className="w-full h-11 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-sm font-medium text-white inline-flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <GoogleIcon />
            <span>Continue with Google</span>
          </button>
          <button
            type="button"
            onClick={() => handleOAuth('apple')}
            className="w-full h-11 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-sm font-medium text-white inline-flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <AppleIcon />
            <span>Continue with Apple</span>
          </button>
        </div>

        <p className="text-center text-xs text-neutral-400 mt-5">
          {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
          <button
            type="button"
            onClick={() => {
              setError(null);
              setMode(isSignUp ? 'signin' : 'signup');
            }}
            className="text-white font-semibold hover:underline cursor-pointer"
          >
            {isSignUp ? 'Login' : 'Sign up'}
          </button>
        </p>
      </div>
    </div>
  );
}
