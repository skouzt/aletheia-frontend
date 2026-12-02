import { ConnectionRetry } from "@/components/ConnectionRetry";
import { Intro } from "@/components/entry/Intro";
import { useCheckOnboarding } from "@/hooks/useCheckOnboarding";
import { useSubscription } from "@/hooks/useSubscription";
import { useAuth } from "@/lib/auth";
import { Redirect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Linking } from "react-native";

// Plays once per launch; later visits to "/" (e.g. right after sign-in) skip it.
let introPlayed = false;

export default function Index() {
  const { isLoaded, isSignedIn } = useAuth();
  const { hasCompletedOnboarding, isLoading, unreachable, retry } = useCheckOnboarding();
  const { refresh } = useSubscription();

  const [introDone, setIntroDone] = useState(introPlayed);
  const [initialUrl, setInitialUrl] = useState<string | null>(null);

  useEffect(() => {
    Linking.getInitialURL().then(setInitialUrl);
    // Warm the subscription cache for later screens; launch doesn't wait on it.
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finishIntro = useCallback(() => {
    introPlayed = true;
    setIntroDone(true);
  }, []);

  // Checked before the loading gate below, which treats a null
  // hasCompletedOnboarding as "still working" — without this the splash would
  // sit there forever once the status check has given up.
  if (unreachable) {
    return <ConnectionRetry onRetry={retry} />;
  }

  const ready = isLoaded && !isLoading && hasCompletedOnboarding !== null;
  if (!introDone || !ready) {
    return <Intro ready={ready} onDone={finishIntro} />;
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