import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { clearLocalData, getMeta, setMeta } from '../lib/db';
import { sync } from '../lib/sync';
import type { Profile } from '../lib/types';

interface AuthState {
  loading: boolean;
  session: Session | null;
  userId: string | null;
  profile: Profile | null;
  familyId: string | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

const PROFILE_CACHE = 'perfil';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null);
      return;
    }
    // Usa o perfil guardado no aparelho primeiro (abre rápido e funciona offline)...
    const cached = await getMeta(PROFILE_CACHE);
    if (cached) {
      const p = JSON.parse(cached) as Profile;
      if (p.user_id === s.user.id) setProfile(p);
    }
    // ...e depois confirma com o servidor.
    const { data, error } = await supabase
      .from('profiles')
      .select('user_id, family_id, display_name')
      .eq('user_id', s.user.id)
      .maybeSingle();
    if (!error && data) {
      setProfile(data as Profile);
      await setMeta(PROFILE_CACHE, JSON.stringify(data));
    }
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      await loadProfile(data.session);
      if (active) setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'SIGNED_OUT') {
        // Fora do callback, como recomenda o Supabase.
        setTimeout(() => void loadProfile(s), 0);
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  // Liga a sincronização quando a pessoa já está numa família.
  useEffect(() => {
    if (profile?.family_id) void sync.start(profile.family_id);
    else void sync.stop();
  }, [profile?.family_id]);

  const refreshProfile = useCallback(() => loadProfile(session), [loadProfile, session]);

  const signOut = useCallback(async () => {
    await sync.stop();
    await supabase.auth.signOut();
    await clearLocalData();
    setProfile(null);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      loading,
      session,
      userId: session?.user.id ?? null,
      profile,
      familyId: profile?.family_id ?? null,
      refreshProfile,
      signOut,
    }),
    [loading, session, profile, refreshProfile, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth fora do AuthProvider');
  return ctx;
}

/** Para telas que só aparecem com família: garante os IDs como string. */
export function useFamily() {
  const { userId, familyId, profile } = useAuth();
  if (!userId || !familyId || !profile) throw new Error('Sem família');
  return { userId, familyId, profile };
}

