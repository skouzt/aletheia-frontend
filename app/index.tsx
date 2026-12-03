import { ConnectionRetry } from "@/components/ConnectionRetry";
import { Intro } from "@/components/entry/Intro";
import { useCheckOnboarding } from "@/hooks/useCheckOnboarding";
import { useSubscription } from "@/hooks/useSubscription";
import { useAuth } from "@/lib/auth";
import { Redirect } from "expo-router";
import { useCallback, useEffect, useState } from "react";

// Plays once per launch; later visits to "/" (e.g. right after sign-in) skip it.
let introPlayed = false;

export default function Index() {
  const { isLoaded, isSignedIn } = useAuth();
  const { hasCompletedOnboarding, isLoading, unreachable, retry } = useCheckOnboarding();
  const { refresh, canStartSession, unknown: planUnknown, loading: subLoading } = useSubscription();

  const [introDone, setIntroDone] = useState(introPlayed);

  useEffect(() => {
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

  // Signed-in, onboarded people also need their plan status before routing:
  // without a plan or trial they go to the paywall, not chat.
  const needsPlanCheck = isSignedIn && hasCompletedOnboarding === true;
  const ready = isLoaded && !isLoading && hasCompletedOnboarding !== null && (!needsPlanCheck || !subLoading);
  if (!introDone || !ready) {
    return <Intro ready={ready} onDone={finishIntro} />;
  }

  if (!isSignedIn) {
    return <Redirect href="/(auth)/auth" />;
  }

  if (!hasCompletedOnboarding) {
    return <Redirect href="/(onboarding_form)/personal" />;
  }

  // No plan and no free trial: the paywall is the only way in. If the status
  // couldn't be fetched (offline), go to chat — the backend still answers 402
  // for anyone without a plan, which opens the paywall from there.
  if (!canStartSession && !planUnknown) {
    return <Redirect href="/paywall" />;
  }

  // Chat is the landing surface — there is no separate home screen in the design.
  return <Redirect href="/(chat)" />;
}