import { useAuth } from '@clerk/clerk-expo';
import { useCallback, useEffect, useState } from 'react';

import { trackOnboardingCheckUnreachable } from '@/services/analytics';
import { useOnboardingStatus } from '@/state/onboardingStatus';

const ATTEMPTS = 3;
const BACKOFF_MS = 600;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Whether this user has finished onboarding.
 *
 * The server is the only source of truth, and it is asked on every launch.
 * There is no cached answer: a stored `true` outlived the row it described and
 * sent people past onboarding into an app with no profile behind it.
 *
 * Three states. `true`, `false`, and `null` for "not known yet" — which callers
 * must treat as "wait", never as a pass. A failed check retries, then reports
 * `unreachable` so the caller can offer a retry rather than guess.
 */
export function useCheckOnboarding() {
  const { userId, isLoaded, isSignedIn, getToken } = useAuth();

  const storedUserId = useOnboardingStatus((s) => s.userId);
  const storedCompleted = useOnboardingStatus((s) => s.completed);
  const setCompleted = useOnboardingStatus((s) => s.setCompleted);
  const clear = useOnboardingStatus((s) => s.clear);

  // A value belonging to a different account is not an answer about this one.
  const hasCompletedOnboarding = storedUserId === userId ? storedCompleted : null;

  const [isLoading, setIsLoading] = useState(true);
  const [unreachable, setUnreachable] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    setUnreachable(false);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !userId) {
      clear();
      setUnreachable(false);
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    const checkUser = async () => {
      setIsLoading(true);
      setUnreachable(false);

      let lastError: unknown = null;

      for (let i = 0; i < ATTEMPTS; i++) {
        if (cancelled) return;
        try {
          const token = await getToken({ template: 'backend-api' });
          const response = await fetch(
            `${process.env.EXPO_PUBLIC_API_URL}/api/v1/users/onboarding-status`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
            },
          );

          if (!response.ok) throw new Error(`HTTP ${response.status}`);

          const { completed } = await response.json();
          if (cancelled) return;

          setCompleted(userId, Boolean(completed));
          setIsLoading(false);
          return;
        } catch (err) {
          lastError = err;
          if (i < ATTEMPTS - 1) await sleep(BACKOFF_MS * 2 ** i);
        }
      }

      if (cancelled) return;
      trackOnboardingCheckUnreachable();
      console.error('Onboarding check failed after retries:', lastError);
      setCompleted(userId, null);
      setUnreachable(true);
      setIsLoading(false);
    };

    checkUser();

    return () => {
      cancelled = true;
    };
  }, [userId, isLoaded, isSignedIn, attempt, getToken, setCompleted, clear]);

  return { hasCompletedOnboarding, isLoading, unreachable, retry };
}
