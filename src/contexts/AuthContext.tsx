import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { canUserAccessPermission } from '../lib/permissions';
import type { Profile } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  profile: Profile | null;
  permissions: Set<string>;
  loading: boolean;
  isConfigured: boolean;
  isOwner: boolean;
  hasPermission: (perm: string) => boolean;
  hasAnyPermission: (perms: string[]) => boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [permissions, setPermissions] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  const loadUserContext = useCallback(async (userId: string) => {
    if (!supabase) return;
    const { data: prof } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (!prof || !prof.is_active || prof.suspended_at) {
      setProfile(prof ?? null);
      setPermissions(new Set());
      return;
    }

    setProfile(prof as Profile);

    if (prof.role === 'owner') {
      const { data: allDefs } = await supabase.from('permission_definitions').select('key');
      setPermissions(new Set((allDefs || []).map((d) => d.key)));
    } else {
      const { data: userPerms } = await supabase
        .from('user_permissions')
        .select('permission_key')
        .eq('user_id', userId);
      setPermissions(new Set((userPerms || []).map((p) => p.permission_key)));
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user?.id) {
      await loadUserContext(session.user.id);
    }
  }, [session?.user?.id, loadUserContext]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user?.id) {
        await loadUserContext(data.session.user.id);
      }
      if (mounted) setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user?.id) {
        await loadUserContext(nextSession.user.id);
      } else {
        setProfile(null);
        setPermissions(new Set());
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadUserContext]);

  // Realtime listener for live permission/suspension enforcement
  useEffect(() => {
    if (!supabase || !session?.user?.id) return;
    const uid = session.user.id;
    const channel = supabase
      .channel(`auth-rbac-${uid}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_permissions', filter: `user_id=eq.${uid}` },
        () => {
          loadUserContext(uid);
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${uid}` },
        () => {
          loadUserContext(uid);
        },
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [session?.user?.id, loadUserContext]);

  const signIn = async (email: string, password: string) => {
    if (!supabase) {
      throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (data.user) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('id, is_active, suspended_at')
        .eq('id', data.user.id)
        .maybeSingle();

      if (prof && (!prof.is_active || prof.suspended_at)) {
        await supabase.auth.signOut();
        throw new Error('This portal account is suspended or inactive.');
      }
    }
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    setPermissions(new Set());
  };

  const hasPermission = useCallback(
    (perm: string) => canUserAccessPermission(profile, permissions, perm),
    [profile, permissions],
  );

  const hasAnyPermission = useCallback(
    (perms: string[]) => perms.some((p) => canUserAccessPermission(profile, permissions, p)),
    [profile, permissions],
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        permissions,
        loading,
        isConfigured: isSupabaseConfigured,
        isOwner: Boolean(profile?.role === 'owner' && profile.is_active && !profile.suspended_at),
        hasPermission,
        hasAnyPermission,
        signIn,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
