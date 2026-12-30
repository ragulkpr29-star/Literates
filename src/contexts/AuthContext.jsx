import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const loadProfile = useCallback(async (authUser) => {
    if (!authUser || !supabase) {
      setProfile(null);
      return null;
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, phone, role, is_active, created_at')
      .eq('id', authUser.id)
      .maybeSingle();

    if (error || !data) {
      setProfile(null);
      return null;
    }
    setProfile(data);
    return data;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const currentSession = data?.session || null;
      setSession(currentSession);
      setUser(currentSession?.user || null);
      if (currentSession?.user) {
        await loadProfile(currentSession.user);
      }
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession || null);
      setUser(nextSession?.user || null);
      if (nextSession?.user) {
        await loadProfile(nextSession.user);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, [loadProfile]);

  const signUp = async ({ email, password, fullName, phone }) => {
    if (!supabase) throw new Error('Authentication requires Supabase to be configured in .env.');
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          phone: (phone || '').trim(),
        },
      },
    });
    if (error) throw new Error(error.message);
    return data;
  };

  const signIn = async ({ email, password }) => {
    if (!supabase) throw new Error('Authentication requires Supabase to be configured in .env.');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error(error.message);
    return data;
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    setUser(null);
    setSession(null);
  };

  const resetPassword = async (email) => {
    if (!supabase) throw new Error('Password recovery requires Supabase to be configured.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/account?mode=reset`,
    });
    if (error) throw new Error(error.message);
  };

  const updateProfile = async ({ fullName, phone }) => {
    if (!supabase || !user) throw new Error('Please sign in first.');
    const { data, error } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim(), phone: (phone || '').trim() })
      .eq('id', user.id)
      .select('id, full_name, email, phone, role, is_active, created_at')
      .single();
    if (error) throw new Error(error.message);
    setProfile(data);
    return data;
  };

  const isAdmin = Boolean(
    user
    && (user.app_metadata?.role === 'admin' || (profile?.role === 'admin' && profile?.is_active !== false))
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        isAdmin,
        signUp,
        signIn,
        signOut,
        resetPassword,
        updateProfile,
        refreshProfile: () => loadProfile(user),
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
