import { BreathingDot, Haze, Rise } from '@/components/entry/parts';
import { Thoughts } from '@/components/entry/Thoughts';
import { Lily2, LilyFonts } from '@/constants/lily';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'expo-router';
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';

import React, { useEffect, useState } from 'react';
import {
  Pressable,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

// Native Google sign-in: the account picker opens inside the app, no browser.
// The ID token it returns is for the Lily *web* client, which Supabase lists
// under the Google provider's Client IDs. The Android OAuth client (package +
// SHA-1) only has to exist in the same Google Cloud project for this to work.
GoogleSignin.configure({
  webClientId: '751562187454-mt6v10o8nog2nuiit4vtqe7ha41jdrhi.apps.googleusercontent.com',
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

  const onGooglePress = React.useCallback(async () => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const res = await GoogleSignin.signIn();
      if (!isSuccessResponse(res)) return; // closed the picker
      const idToken = res.data.idToken;
      if (!idToken) throw new Error('Google did not return a sign-in token.');
      // The session lands via onAuthStateChange; the isSignedIn effect routes on.
      const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken });
      if (error) throw error;
    } catch (err: any) {
      if (isErrorWithCode(err) && (err.code === statusCodes.SIGN_IN_CANCELLED || err.code === statusCodes.IN_PROGRESS)) return;
      setError(errMsg(err));
      console.error('Google sign-in failed:', err?.code ?? '', err?.message);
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
