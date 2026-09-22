import { useAuth } from '@clerk/clerk-expo';
import { useCallback, useEffect, useRef } from 'react';

import { trackOnboardingCheckUnreachable } from '@/services/analytics';
import { useOnboardingStatus } from '@/state/onboardingStatus';

const ATTEMPTS = 3;
const BACKOFF_MS = 600;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type GetToken = (options: { template: string }) => Promise<string | null>;

/**
 * The launch check, shared.
 *
 * Three components ask whether this user has onboarded — the root navigator's
 * gate, the splash, and the auth layout — and each used to run its own effect
 * and its own request for the same answer, so a launch cost three round trips.
 * The answer already lives in one store, so the request belongs beside it:
 * whoever asks first fetches, and anyone who arrives while that is in flight,
 * or after it has landed, reads the result.
 */
let inFlight: { userId: string; promise: Promise<void> } | null = null;

async function runCheck(userId: string, getToken: GetToken) {
  const { setCompleted } = useOnboardingStatus.getState();
  useOnboardingStatus.setState({ loading: true, unreachable: false });

  let lastError: unknown = null;

  for (let i = 0; i < ATTEMPTS; i++) {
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

      // Keyed by the id this check was started for. If the account changed
      // mid-flight the write lands under the old id, where the keyed read
      // ignores it rather than answering for the wrong person.
      setCompleted(userId, Boolean(completed));
      return;
    } catch (err) {
      lastError = err;
      if (i < ATTEMPTS - 1) await sleep(BACKOFF_MS * 2 ** i);
    }
  }

  trackOnboardingCheckUnreachable();
  console.error('Onboarding check failed after retries:', lastError);
  setCompleted(userId, null);
  useOnboardingStatus.setState({ unreachable: true });
}

function check(userId: string, getToken: GetToken) {
  const { userId: storedUserId, completed } = useOnboardingStatus.getState();

  // Answered for this account already. A failed check stores null, so this does
  // not swallow a retry.
  if (storedUserId === userId && completed !== null) return;
  if (inFlight?.userId === userId) return;

  const promise = runCheck(userId, getToken).finally(() => {
    // Only if nobody else has taken the slot since.
    if (inFlight?.userId === userId) inFlight = null;
  });

  inFlight = { userId, promise };
}

/**
 * Whether this user has finished onboarding.
 *
 * The server is the only source of truth, and it is asked once per launch.
 * There is no cached answer: a stored `true` outlived the row it described and
 * sent people past onboarding into an app with no profile behind it.
 *
 * Three states. `true`, `false`, and `null` for "not known yet" — which callers
 * must treat as "wait", never as a pass. A failed check retries, then reports
 * `unreachable` so the caller can offer a retry rather than guess.
 */
export function useCheckOnboarding() {
  const { userId, isLoaded, isSignedIn, getToken } = useAuth();

  // clerk-expo rebuilds getToken on every render without memoising it, so it
  // cannot sit in a dependency array: the effect re-ran on every render, and its
  // own cleanup cancelled the check it had just started. isLoading never settled
  // and the status endpoint was called in a loop. Same ref trick as useSubscription.
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const storedUserId = useOnboardingStatus((s) => s.userId);
  const storedCompleted = useOnboardingStatus((s) => s.completed);
  const isLoading = useOnboardingStatus((s) => s.loading);
  const unreachable = useOnboardingStatus((s) => s.unreachable);
  const clear = useOnboardingStatus((s) => s.clear);

  // Signed out is a known answer, not an unknown one. clear() leaves
  // storedUserId null, which matches the null userId Clerk reports when signed
  // out — so this read as `null`, and index.tsx holds the splash on null. Nobody
  // reached the sign-in screen.
  //
  // Otherwise: a value belonging to a different account is not an answer about
  // this one.
  const hasCompletedOnboarding =
    isLoaded && !isSignedIn ? false : storedUserId === userId ? storedCompleted : null;

  /** Ask again after a failure. Wired to the retry button on the splash. */
  const retry = useCallback(() => {
    if (userId) check(userId, getTokenRef.current);
  }, [userId]);

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !userId) {
      clear();
      return;
    }

    check(userId, getTokenRef.current);
  }, [userId, isLoaded, isSignedIn, clear]);

  return { hasCompletedOnboarding, isLoading, unreachable, retry };
}
