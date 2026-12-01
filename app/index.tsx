import { ConnectionRetry } from "@/components/ConnectionRetry";
import { BreathingDot } from "@/components/entry/parts";
import { Lily2, LilyFonts } from "@/constants/lily";
import { useCheckOnboarding } from "@/hooks/useCheckOnboarding";
import { useSubscription } from "@/hooks/useSubscription";
import { useAuth } from "@clerk/clerk-expo";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Text, View } from "react-native";

export default function Index() {
  const { isLoaded, isSignedIn } = useAuth();
  const { hasCompletedOnboarding, isLoading, unreachable, retry } = useCheckOnboarding();
  const { plan, refresh, loading: subLoading } = useSubscription();

  const [delayDone, setDelayDone] = useState(false);
  const [initialUrl, setInitialUrl] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDelayDone(true);
    }, 2000);

    Linking.getInitialURL().then((url) => {
      setInitialUrl(url);
    });

    refresh(); 
    return () => clearTimeout(timer);
  }, []);

  // Checked before the loading gate below, which treats a null
  // hasCompletedOnboarding as "still working" — without this the splash would
  // sit there forever once the status check has given up.
  if (unreachable) {
    return <ConnectionRetry onRetry={retry} />;
  }

  // ✅ LOADING STATE
  if (
    !isLoaded ||
    isLoading ||
    subLoading ||
    !delayDone ||
    hasCompletedOnboarding === null
  ) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: Lily2.ground,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Text
          style={{
            fontFamily: LilyFonts.serif,
            fontSize: 40,
            color: Lily2.text,
            marginBottom: 18,
          }}
        >
          Lily
        </Text>
        <BreathingDot size={8} />
      </View>
    );
  }

  if (initialUrl?.includes("payment/result")) {
    return <Redirect href="/payment/result" />;
  }

  if (!isSignedIn) {
    return <Redirect href="/(auth)/auth" />;
  }

  if (!hasCompletedOnboarding) {
    return <Redirect href="/(onboarding_form)/personal" />;
  }

  // Chat is the landing surface — there is no separate home screen in the design.
  return <Redirect href="/(chat)" />;
}