import { create } from 'zustand';

/**
 * Whether the signed-in user has finished onboarding.
 *
 * Keyed by user id, and that is the whole point. This was a bare boolean, which
 * survived a sign-out: the next account inherited the previous one's `true` and
 * went straight to chat without onboarding. A value that does not say who it is
 * about cannot be trusted by the screen that reads it.
 *
 * `loading` and `unreachable` live here rather than in the hook because three
 * components ask the same question on launch and must see the same answer —
 * including the same one request. See useCheckOnboarding.
 *
 * Held in memory only. There is no persistence here on purpose — a stored
 * answer is a second source of truth that goes stale the moment the row is
 * removed server-side.
 */
interface OnboardingStatus {
  userId: string | null;
  completed: boolean | null;
  loading: boolean;
  unreachable: boolean;
  setCompleted: (userId: string, completed: boolean | null) => void;
  clear: () => void;
}

export const useOnboardingStatus = create<OnboardingStatus>((set) => ({
  userId: null,
  completed: null,
  // Starts true so the splash holds rather than flashing the sign-in screen at
  // someone who is already signed in.
  loading: true,
  unreachable: false,
  setCompleted: (userId, completed) => set({ userId, completed, loading: false }),
  clear: () => set({ userId: null, completed: null, loading: false, unreachable: false }),
}));
