import { BreathingDot, Haze, Rise } from '@/components/entry/parts';
import { Thoughts } from '@/components/entry/Thoughts';
import { Lily2, LilyFonts } from '@/constants/lily';
import { useAuth, useSSO, useSignIn, useSignUp } from '@clerk/clerk-expo';
import * as AuthSession from 'expo-auth-session';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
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

const redirectUrl = AuthSession.makeRedirectUri({
  scheme: 'aletheia',
  path: 'auth',
});
void redirectUrl;

const errMsg = (err: any, fallback = 'Something went wrong. Please try again.') =>
  err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || fallback;

function GoogleG() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
      <Path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z" />
      <Path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </Svg>
  );
}

function PillButton({
  label,
  onPress,
  icon,
  label2,
}: {
  label: string;
  onPress: () => void;
  icon?: React.ReactNode;
  label2?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label2 ?? label}
      style={({ pressed }) => ({
        height: 54,
        borderRadius: 100,
        backgroundColor: pressed ? Lily2.ctaPressed : Lily2.cta,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      {icon}
      <Text style={{ fontSize: 15, fontFamily: LilyFonts.sansSemi, color: Lily2.ctaText }}>
        {label}
      </Text>
    </Pressable>
  );
}

const inputStyle = {
  height: 54,
  backgroundColor: '#000',
  borderWidth: 1,
  borderColor: Lily2.hairlineStrong,
  borderRadius: 16,
  paddingHorizontal: 16,
  color: Lily2.text,
  fontFamily: LilyFonts.sans,
  fontSize: 15,
} as const;

/** Dark bottom sheet shared by sign-in, sign-up and verification. */
function Sheet({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      animationType="slide"
      transparent
      visible={visible}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityLabel="Close"
          onPress={onClose}
          style={{ flex: 1, backgroundColor: Lily2.scrim }}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 24, paddingBottom: Math.max(insets.bottom, 16) + 16 }}
          style={{
            flexGrow: 0,
            backgroundColor: Lily2.surface,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderTopWidth: 1,
            borderTopColor: Lily2.hairline,
            maxHeight: '90%',
          }}
        >
          <View
            style={{
              width: 40,
              height: 4,
              borderRadius: 2,
              backgroundColor: 'rgba(255,255,255,0.18)',
              alignSelf: 'center',
              marginBottom: 20,
            }}
          />
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const Title = ({ children }: { children: string }) => (
  <Text style={{ fontSize: 28, fontFamily: LilyFonts.serif, color: Lily2.text, marginBottom: 20 }}>
    {children}
  </Text>
);

const ErrorText = ({ msg }: { msg: string }) =>
  msg ? (
    <Text
      accessibilityLiveRegion="polite"
      style={{ fontSize: 12.5, lineHeight: 18, color: '#FF6B6B', fontFamily: LilyFonts.sans, marginBottom: 12 }}
    >
      {msg}
    </Text>
  ) : null;

const OrDivider = () => (
  <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 18 }}>
    <View style={{ flex: 1, height: 1, backgroundColor: Lily2.hairline }} />
    <Text style={{ marginHorizontal: 14, fontFamily: LilyFonts.sans, fontSize: 12, color: Lily2.textGhost }}>
      or
    </Text>
    <View style={{ flex: 1, height: 1, backgroundColor: Lily2.hairline }} />
  </View>
);

const SwitchLink = ({ q, a, onPress }: { q: string; a: string; onPress: () => void }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 18 }}>
    <Text style={{ fontFamily: LilyFonts.sans, fontSize: 14, color: Lily2.textMuted }}>{q}</Text>
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={12}>
      <Text style={{ fontFamily: LilyFonts.sansSemi, fontSize: 14, color: Lily2.text }}>{a}</Text>
    </Pressable>
  </View>
);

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

  // Modal states
  const [signInModalVisible, setSignInModalVisible] = useState(false);
  const [signUpModalVisible, setSignUpModalVisible] = useState(false);

  // Sign In Logic
  const { signIn, setActive: setSignInActive, isLoaded: signInLoaded } = useSignIn();
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');

  // Sign Up Logic
  const { isLoaded: signUpLoaded, signUp, setActive: setSignUpActive } = useSignUp();
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [pendingVerification, setPendingVerification] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  // SSO (Google)
  const { startSSOFlow } = useSSO();

  const onGooglePress = React.useCallback(async () => {
    try {
      const { createdSessionId, signIn, signUp, setActive } = await startSSOFlow({
        strategy: 'oauth_google',
      });

      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
        router.replace('/');
        return;
      }

      if (signUp?.verifications?.externalAccount?.status === 'transferable') {
        await signUp.create({ transfer: true });
        await setActive?.({ session: signUp.createdSessionId });
        router.replace('/');
        return;
      }

      if (signIn?.firstFactorVerification?.status === 'transferable') {
        await signIn.create({ transfer: true });
        await setActive?.({ session: signIn.createdSessionId });
        router.replace('/');
        return;
      }
    } catch (err: any) {
      setError(errMsg(err));
      console.error('❌ Google OAuth failed:', err);
      console.error('Error details:', {
        message: err.message,
        errors: err.errors,
        clerkError: err.clerkError,
      });
    }
  }, [startSSOFlow, router]);

  // Email Sign In
  const onSignInPress = async () => {
    if (!signInLoaded) {
      return;
    }

    setError('');
    try {
      const signInAttempt = await signIn.create({
        identifier: emailAddress,
        password,
      });

      if (signInAttempt.status === 'complete') {
        await setSignInActive({ session: signInAttempt.createdSessionId });
        router.replace('/');
      } else {
        setError('Sign in could not be completed. Please try again.');
      }
    } catch (err) {
      setError(errMsg(err));
      console.error('Sign in error:', err);
    }
  };

  // Email/Password Sign Up
  const onSignUpPress = async () => {
    if (!signUpLoaded) {
      return;
    }

    setError('');
    try {
      await signUp.create({
        emailAddress: signUpEmail,
        password: signUpPassword,
      });

      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setPendingVerification(true);
    } catch (err: any) {
      console.error('Sign up error:', JSON.stringify(err, null, 2));
      setError(errMsg(err));
    }
  };

  // Email Verification
  const onVerifyPress = async () => {
    if (!signUpLoaded) {
      return;
    }

    setError('');
    try {
      const signUpAttempt = await signUp.attemptEmailAddressVerification({ code });

      if (signUpAttempt.status === 'complete') {
        await setSignUpActive({ session: signUpAttempt.createdSessionId });

        setSignUpModalVisible(false);
        setPendingVerification(false);
        router.replace('/');
      } else {
        setError('Verification is not complete yet. Check the code and try again.');
      }
    } catch (err: any) {
      setError(errMsg(err));
    }
  };

  const openSheet = (kind: 'in' | 'up') => {
    setError('');
    setSignInModalVisible(kind === 'in');
    setSignUpModalVisible(kind === 'up');
  };
  const closeUp = () => {
    setSignUpModalVisible(false);
    setPendingVerification(false);
    setError('');
  };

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
              onPress={() => openSheet('up')}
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
                onPress={() => openSheet('in')}
                accessibilityRole="button"
                accessibilityLabel="Log in"
                hitSlop={{ top: 14, bottom: 14, left: 10, right: 10 }}
                style={{ borderBottomWidth: 1, borderBottomColor: 'rgba(237,237,234,0.3)', paddingVertical: 1 }}
              >
                <Text style={{ fontSize: 14, fontFamily: LilyFonts.sansSemi, color: Lily2.text }}>Log in</Text>
              </Pressable>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 14 }}>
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

      {/* Log in */}
      <Sheet visible={signInModalVisible} onClose={() => setSignInModalVisible(false)}>
        <Title>Welcome back</Title>
        <PillButton icon={<GoogleG />} label="Continue with Google" onPress={onGooglePress} />
        <OrDivider />
        <TextInput
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          accessibilityLabel="Email"
          value={emailAddress}
          placeholder="Email"
          placeholderTextColor={Lily2.textGhost}
          onChangeText={setEmailAddress}
          style={[inputStyle, { marginBottom: 12 }]}
        />
        <TextInput
          value={password}
          accessibilityLabel="Password"
          placeholder="Password"
          placeholderTextColor={Lily2.textGhost}
          secureTextEntry
          onChangeText={setPassword}
          style={[inputStyle, { marginBottom: 16 }]}
        />
        <ErrorText msg={error} />
        <PillButton label="Log in" onPress={onSignInPress} />
        <SwitchLink q="New here?" a="Sign up" onPress={() => openSheet('up')} />
      </Sheet>

      {/* Sign up / verify */}
      <Sheet visible={signUpModalVisible} onClose={closeUp}>
        {pendingVerification ? (
          <>
            <Title>Check your email</Title>
            <Text style={{ fontFamily: LilyFonts.sans, fontSize: 14, lineHeight: 22, color: Lily2.textMuted, marginTop: -8, marginBottom: 20 }}>
              Enter the verification code we sent you.
            </Text>
            <TextInput
              value={code}
              accessibilityLabel="Verification code"
              placeholder="Code"
              placeholderTextColor={Lily2.textGhost}
              onChangeText={setCode}
              keyboardType="number-pad"
              style={[inputStyle, { marginBottom: 16, textAlign: 'center', fontSize: 18, letterSpacing: 4 }]}
            />
            <ErrorText msg={error} />
            <PillButton label="Verify" onPress={onVerifyPress} />
          </>
        ) : (
          <>
            <Title>Start talking</Title>
            <PillButton icon={<GoogleG />} label="Continue with Google" onPress={onGooglePress} />
            <OrDivider />
            <TextInput
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              accessibilityLabel="Email"
              value={signUpEmail}
              placeholder="Email"
              placeholderTextColor={Lily2.textGhost}
              onChangeText={setSignUpEmail}
              style={[inputStyle, { marginBottom: 12 }]}
            />
            <TextInput
              value={signUpPassword}
              accessibilityLabel="Password"
              placeholder="Password"
              placeholderTextColor={Lily2.textGhost}
              secureTextEntry
              onChangeText={setSignUpPassword}
              style={[inputStyle, { marginBottom: 16 }]}
            />
            <ErrorText msg={error} />
            <PillButton label="Continue" onPress={onSignUpPress} />
            <SwitchLink q="Already have an account?" a="Log in" onPress={() => openSheet('in')} />
          </>
        )}
      </Sheet>
    </View>
  );
};

export default MiraWelcomeScreen;
