import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/FormFields';
import { SupabaseConfigNotice } from '../../components/ui/SupabaseConfigNotice';
import { useAuth } from '../../contexts/AuthContext';
import { useBusiness } from '../../contexts/BusinessContext';
import { useToast } from '../../contexts/ToastContext';
import { usePageSeo } from '../../lib/seo';
import { supabase } from '../../lib/supabase';

export function AdminLoginPage() {
  const { isConfigured, session, profile, loading, signIn, refreshProfile } = useAuth();
  const { settings } = useBusiness();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetMode, setResetMode] = useState(false);

  // First-time Owner bootstrap when an auth user signs in before profiles exist
  const [ownerFullName, setOwnerFullName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');

  usePageSeo({
    title: `Portal Sign In | ${settings?.company_name?.trim() || 'Management Portal'}`,
    description: 'Authorized management portal sign in.',
    noIndex: true,
  });

  if (!loading && session && profile?.is_active && !profile.suspended_at) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      showToast('Signed in successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-in failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !email.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/admin/login`,
      });
      if (error) throw error;
      showToast('Password recovery email sent if the account exists.', 'success');
      setResetMode(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not send reset email.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleOwnerBootstrap = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !ownerFullName.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc('bootstrap_first_owner', {
        p_full_name: ownerFullName.trim(),
        p_phone: ownerPhone.trim() || null,
      });
      if (error) throw error;
      await refreshProfile();
      showToast('Owner account initialized.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Owner initialization failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-lg bg-[#315B7D] text-white flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-bold text-[#1E293B]">
            {settings?.company_name?.trim() || 'Management Portal'}
          </h1>
          <p className="text-xs text-[#64748B]">
            Authorized Owner &amp; Senior Employee Access Only. Ordinary staff and customers do not log in here.
          </p>
        </div>

        {!isConfigured ? (
          <div className="space-y-4">
            <SupabaseConfigNotice context="Management portal authentication uses Supabase Auth." />
            <div className="text-center">
              <Link to="/" className="text-xs font-medium text-[#315B7D] hover:underline">
                Return to Website
              </Link>
            </div>
          </div>
        ) : session && !profile ? (
          <form
            onSubmit={handleOwnerBootstrap}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-[#1E293B]">Initialize First Owner Account</h2>
            <p className="text-xs text-[#64748B]">
              Signed in as <strong>{session.user.email}</strong>. If no Owner has been initialized yet, complete this one-time setup.
            </p>
            <Input
              label="Owner Full Name"
              required
              value={ownerFullName}
              onChange={(e) => setOwnerFullName(e.target.value)}
            />
            <Input
              label="Contact Phone"
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
            />
            <Button type="submit" className="w-full" loading={busy}>
              Complete Owner Setup
            </Button>
          </form>
        ) : resetMode ? (
          <form
            onSubmit={handlePasswordReset}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-[#1E293B]">Password Recovery</h2>
            <Input
              label="Portal Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" className="w-full" loading={busy}>
              Send Recovery Email
            </Button>
            <button
              type="button"
              onClick={() => setResetMode(false)}
              className="w-full text-xs text-[#315B7D] hover:underline"
            >
              Back to Sign In
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleLogin}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
          >
            <Input
              label="Email Address"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" className="w-full" loading={busy}>
              Sign In to Portal
            </Button>
            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => setResetMode(true)}
                className="text-[#315B7D] hover:underline"
              >
                Forgot password?
              </button>
              <Link to="/" className="text-[#64748B] hover:text-[#1E293B]">
                Return to Website
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
