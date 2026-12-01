import { BreathingDot, Haze, Rise } from '@/components/entry/parts';
import { Thoughts } from '@/components/entry/Thoughts';
import { Lily2, LilyFonts } from '@/constants/lily';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import * as AuthSession from 'expo-auth-session';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import React, { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

export const useWarmUpBrowser = () => {
  useEffect(() => {
    WebBrowser.maybeCompleteAuthSession();

    if (Platform.OS !== 'android') return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);
};

// Must be listed under Auth → URL Configuration → Redirect URLs in Supabase.
const redirectUrl = AuthSession.makeRedirectUri({
  scheme: 'aletheia',
  path: 'auth',
});

const errMsg = (err: any, fallback = 'Something went wrong. Please try again.') =>
  err?.message || fallback;

const ErrorText = ({ msg }: { msg: string }) =>
  msg ? (
    <Text
      accessibilityLiveRegion="polite"
      style={{ fontSize: 12.5, lineHeight: 18, color: '#FF6B6B', fontFamily: LilyFonts.sans, marginBottom: 12 }}
    >
      {msg}
    </Text>
  ) : null;

const MiraWelcomeScreen = () => {
  useWarmUpBrowser();

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isLoaded, isSignedIn } = useAuth();

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      router.replace('/');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn]);


  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Google: Supabase's hosted OAuth in an auth browser session, PKCE code back
  // through the app's scheme. The session lands via onAuthStateChange, and the
  // isSignedIn effect above routes on.
  const onGooglePress = React.useCallback(async () => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: redirectUrl, skipBrowserRedirect: true },
      });
      if (error) throw error;
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);
      if (result.type !== 'success') return; // closed by the user
      const params = new URL(result.url).searchParams;
      const authCode = params.get('code');
      if (!authCode) throw new Error(params.get('error_description') || 'Google sign-in did not finish.');
      const { error: exErr } = await supabase.auth.exchangeCodeForSession(authCode);
      if (exErr) throw exErr;
    } catch (err: any) {
      setError(errMsg(err));
      console.error('Google sign-in failed:', err?.message);
    } finally {
      setBusy(false);
    }
  }, [busy]);

  return (
    <View style={{ flex: 1, backgroundColor: Lily2.ground, overflow: 'hidden' }}>
      <Haze />
      <View style={{ flex: 1 }}>
        <Rise duration={800} style={{ flex: 1 }}>
          {/* Top bar */}
          <View
            style={{
              paddingTop: insets.top + 22,
              paddingHorizontal: 26,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={{ fontFamily: LilyFonts.serif, fontSize: 24, letterSpacing: 0.2, color: Lily2.text }}>
              Lily
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <BreathingDot />
              <Text style={{ fontSize: 11.5, fontFamily: LilyFonts.sans, color: Lily2.textFaint }}>
                Here, whenever
              </Text>
            </View>
          </View>

          <Thoughts />

          <View style={{ paddingHorizontal: 28 }}>
            <Rise delay={200}>
              <Text style={{ fontFamily: LilyFonts.serif, fontSize: 44, lineHeight: 46, letterSpacing: -0.4, color: Lily2.text }}>
                Whenever you’re ready,
              </Text>
            </Rise>
            <Rise delay={450}>
              <Text style={{ fontFamily: LilyFonts.serifItalic, fontSize: 44, lineHeight: 48, letterSpacing: -0.4, color: Lily2.mint }}>
                I’m here.
              </Text>
            </Rise>
            <Rise delay={600}>
              <Text style={{ fontSize: 14.5, lineHeight: 22, color: Lily2.textMuted, marginTop: 14, maxWidth: 300, fontFamily: LilyFonts.sans }}>
                Say it messy. Lily will listen.
              </Text>
            </Rise>
          </View>

          <Rise
            delay={700}
            style={{ paddingHorizontal: 24, paddingTop: 26, paddingBottom: Math.max(insets.bottom, 0) + 22 }}
          >
            <Pressable
              onPress={onGooglePress}
              accessibilityRole="button"
              accessibilityLabel="Start talking"
              style={({ pressed }) => ({
                height: 54,
                borderRadius: 100,
                backgroundColor: pressed ? Lily2.ctaPressed : Lily2.cta,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingLeft: 24,
                paddingRight: 8,
                transform: [{ scale: pressed ? 0.98 : 1 }],
              })}
            >
              <Text style={{ fontSize: 15, fontFamily: LilyFonts.sansSemi, color: Lily2.ctaText }}>
                Start talking
              </Text>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: '#0A0A0A',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Svg width={16} height={9} viewBox="0 0 18 9" fill="none">
                  <Path
                    d="M1 4.5h15m0 0l-4-3.5m4 3.5l-4 3.5"
                    stroke={Lily2.cta}
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </View>
            </Pressable>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12 }}>
              <Text style={{ fontSize: 14, color: Lily2.textMuted, fontFamily: LilyFonts.sans }}>
                Been here before?
              </Text>
              <Pressable
                onPress={onGooglePress}
                accessibilityRole="button"
                accessibilityLabel="Log in"
                hitSlop={{ top: 14, bottom: 14, left: 10, right: 10 }}
                style={{ borderBottomWidth: 1, borderBottomColor: 'rgba(237,237,234,0.3)', paddingVertical: 1 }}
              >
                <Text style={{ fontSize: 14, fontFamily: LilyFonts.sansSemi, color: Lily2.text }}>Log in</Text>
              </Pressable>
            </View>

            <View style={{ marginTop: 12, alignItems: 'center' }}>
              <ErrorText msg={error} />
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 2 }}>
              <Svg width={9} height={11} viewBox="0 0 12 14" fill="none">
                <Rect x={1.5} y={6} width={9} height={7} rx={1.6} stroke="#52524F" strokeWidth={1.4} />
                <Path d="M3.5 6V4a2.5 2.5 0 0 1 5 0v2" stroke="#52524F" strokeWidth={1.4} />
              </Svg>
              <Text style={{ fontSize: 11.5, color: '#52524F', fontFamily: LilyFonts.sans }}>
                Private by design · Not a crisis service ·{' '}
                <Text
                  accessibilityRole="link"
                  onPress={() => router.push('/(privacy)')}
                  style={{ color: Lily2.textFaint, textDecorationLine: 'underline' }}
                >
                  Terms
                </Text>
              </Text>
            </View>
          </Rise>
        </Rise>
      </View>

    </View>
  );
};

export default MiraWelcomeScreen;
