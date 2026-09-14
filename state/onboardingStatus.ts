import { create } from 'zustand';

/**
 * Whether the signed-in user has finished onboarding.
 *
 * Keyed by user id, and that is the whole point. This was a bare boolean, which
 * survived a sign-out: the next account inherited the previous one's `true` and
 * went straight to chat without onboarding. A value that does not say who it is
 * about cannot be trusted by the screen that reads it.
 *
 * Held in memory only. There is no persistence here on purpose — a stored
 * answer is a second source of truth that goes stale the moment the row is
 * removed server-side.
 */
interface OnboardingStatus {
  userId: string | null;
  completed: boolean | null;
  setCompleted: (userId: string, completed: boolean | null) => void;
  clear: () => void;
}

export const useOnboardingStatus = create<OnboardingStatus>((set) => ({
  userId: null,
  completed: null,
  setCompleted: (userId, completed) => set({ userId, completed }),
  clear: () => set({ userId: null, completed: null }),
}));
