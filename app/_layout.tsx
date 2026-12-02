import { AuthProvider } from "@/lib/auth";
import { DarkTheme, ThemeProvider } from "@react-navigation/native";
import { InstrumentSerif_400Regular, InstrumentSerif_400Regular_Italic } from "@expo-google-fonts/instrument-serif";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { useFonts } from "expo-font";
import * as Linking from "expo-linking";
import { SplashScreen, Stack, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect } from "react";
import { LogBox } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { useCheckOnboarding } from "@/hooks/useCheckOnboarding";
import { usePushRegistration } from "@/hooks/usePushRegistration";


// NativeWind's react-native-css-interop touches `SafeAreaView` off the react-native
// root at import time to register its className handler, which trips RN's deprecation
// getter. Nothing in this app imports the deprecated component — every screen uses
// react-native-safe-area-context — so the warning is third-party noise.
LogBox.ignoreLogs(["SafeAreaView has been deprecated"]);

WebBrowser.maybeCompleteAuthSession();

SplashScreen.preventAutoHideAsync();

// Registration needs the auth session, so it cannot run in RootLayout — that
// component renders the provider and sits outside it. A leaf inside AuthProvider
// is the first place the hook can see whether anyone is signed in.
function PushRegistration() {
  usePushRegistration();
  return null;
}

/**
 * The navigator, with chat gated on having finished onboarding.
 *
 * Stack.Protected removes those routes from the navigator entirely when the
 * guard is false, so a `router.push("/(chat)")` — from a notification tap, its
 * cold-start equivalent, or the return from checkout — simply has nowhere to
 * land. Checking inside each destination only bounced people back out after
 * they had already arrived.
 *
 * Lives here rather than in RootLayout because the hook needs the auth session,
 * and RootLayout renders the provider it would have to be inside.
 */
function RootNavigator() {
  const { hasCompletedOnboarding } = useCheckOnboarding();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // Every route group lives in this stack, so this is the transition
        // people see moving between chat, days, settings and onboarding.
        animation: "fade",
        animationDuration: 280,
        contentStyle: { backgroundColor: "#000" },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(onboarding_form)" />
      <Stack.Screen name="payment/result" />

      {/* Strictly true: while the answer is still unknown these stay closed,
          and index.tsx holds the splash until it knows. */}
      <Stack.Protected guard={hasCompletedOnboarding === true}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(chat)" />
      </Stack.Protected>

      <Stack.Screen
        name="(modal)"
        options={{
          presentation: "transparentModal",
          animation: "slide_from_bottom",
        }}
      />
    </Stack>
  );
}

const LILY_NAV_THEME = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: "#000", card: "#000" },
};

export default function RootLayout() {
  const router = useRouter();
  const [fontsLoaded, error] = useFonts({
    "LibreCaslonText-Bold": require("../assets/fonts/LibreCaslonText-Bold.ttf"),
    "LibreCaslonText-Italic": require("../assets/fonts/LibreCaslonText-Italic.ttf"),
    "LibreCaslonText-Regular": require("../assets/fonts/LibreCaslonText-Regular.ttf"),
    // Lily design system: Instrument Serif is her voice, Plus Jakarta Sans the interface.
    InstrumentSerif_400Regular,
    InstrumentSerif_400Regular_Italic,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  useEffect(() => {
    if (error) throw error;
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded, error]);

  useEffect(() => {
    const handleCheckoutReturn = (url?: string | null) => {
      if (!url) return;

      if (url.includes("payment/result")) {
        router.replace("/payment/result");
      }
    };

    Linking.getInitialURL().then(handleCheckoutReturn);

    const subscription = Linking.addEventListener("url", ({ url }) => {
      handleCheckoutReturn(url);
    });

    return () => subscription.remove();
  }, [router]);

  if (!fontsLoaded) return null;

  return (
    <AuthProvider>
      <PushRegistration />
      {/* Black navigator background everywhere: the default theme is white,
          and it showed as a flash between screens. */}
      <ThemeProvider value={LILY_NAV_THEME}>
        <SafeAreaProvider>
          <RootNavigator />
        </SafeAreaProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}
