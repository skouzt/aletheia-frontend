// Supabase Auth behind the same hook shapes the app used with Clerk, so screens
// only change their import. getToken ignores Clerk's `{ template }` argument.
import type { Session } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { supabase } from './supabase';

export type GetToken = (opts?: unknown) => Promise<string | null>;

const AuthContext = createContext<{ session: Session | null; isLoaded: boolean }>({
  session: null,
  isLoaded: false,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoaded, setLoaded] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoaded(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo(() => ({ session, isLoaded }), [session, isLoaded]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Stable identity: several effects list getToken as a dependency.
const getToken: GetToken = async () => {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
};
// Also forget the Google account, so the next sign-in shows the account picker.
const signOut = async () => {
  await GoogleSignin.signOut().catch(() => {});
  return supabase.auth.signOut();
};

export function useAuth() {
  const { session, isLoaded } = useContext(AuthContext);
  return {
    isLoaded,
    isSignedIn: !!session,
    userId: session?.user.id ?? null,
    getToken: useCallback(getToken, []),
    signOut,
  };
}

export function useUser() {
  const { session, isLoaded } = useContext(AuthContext);
  const user = useMemo(() => {
    const u = session?.user;
    if (!u) return null;
    const meta = u.user_metadata ?? {};
    const fullName: string | null = meta.full_name || meta.name || null;
    const email = u.email ?? null;
    return {
      id: u.id,
      fullName,
      firstName: (meta.given_name as string | undefined) || fullName?.split(' ')[0] || null,
      // Google puts the photo in both; avatar_url is Supabase's normalised copy.
      imageUrl: (meta.avatar_url as string | undefined) || (meta.picture as string | undefined) || null,
      primaryEmailAddress: email ? { emailAddress: email } : null,
      emailAddresses: email ? [{ emailAddress: email }] : [],
    };
  }, [session]);
  return { isLoaded, isSignedIn: !!user, user };
}
