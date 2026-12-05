import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { type InterestKey, normalizeStoredInterests } from '../lib/interests';

export type DailyGoalPreference = {
  type: 'facts';
  value: 3 | 5;
} | null;

export type NotificationTimePreference = {
  hour: number;
  minute: number;
};

const DEFAULT_NOTIFICATION_TIME: NotificationTimePreference = {
  hour: 20,
  minute: 0,
};

type OnboardingState = {
  dailyGoal: DailyGoalPreference;
  ftueEntryPath: 'feed' | null;
  hasCompletedDailyGoal: boolean;
  hasHydratedInterests: boolean;
  hasResolvedAccountInterests: boolean;
  hasSeenInterestPicker: boolean;
  hasCompletedNotificationPreference: boolean;
  notificationsEnabled: boolean;
  notificationTime: NotificationTimePreference;
  selectedInterests: InterestKey[];
  completeInterestPicker: () => void;
  markAccountInterestsResolved: () => void;
  completeDailyGoal: () => void;
  completeNotificationPreference: () => void;
  hydrateDailyGoal: (goal: DailyGoalPreference) => void;
  hydrateInterestPicker: (interests: InterestKey[]) => void;
  hydrateNotificationPreference: (enabled: boolean, time?: NotificationTimePreference) => void;
  resetOnboarding: () => void;
  setDailyGoal: (goal: DailyGoalPreference) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setNotificationTime: (time: NotificationTimePreference) => void;
  setSelectedInterests: (interests: InterestKey[]) => void;
  setFtueEntryPath: (path: 'feed') => void;
  toggleInterest: (interest: InterestKey) => void;
};

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      dailyGoal: null,
      ftueEntryPath: null,
      selectedInterests: [],
      hasCompletedDailyGoal: false,
      hasHydratedInterests: false,
      hasResolvedAccountInterests: false,
      hasSeenInterestPicker: false,
      hasCompletedNotificationPreference: false,
      notificationsEnabled: false,
      notificationTime: DEFAULT_NOTIFICATION_TIME,
      setFtueEntryPath: (path) => set({ ftueEntryPath: path }),
      setDailyGoal: (goal) => set({ dailyGoal: goal }),
      setNotificationsEnabled: (enabled) => set({ notificationsEnabled: enabled }),
      setNotificationTime: (time) => set({ notificationTime: time }),
      setSelectedInterests: (interests) => set({ selectedInterests: interests }),
      toggleInterest: (interest) =>
        set((state) => ({
          selectedInterests: state.selectedInterests.includes(interest)
            ? state.selectedInterests.filter((item) => item !== interest)
            : [...state.selectedInterests, interest],
        })),
      completeInterestPicker: () => set({ hasSeenInterestPicker: true }),
      markAccountInterestsResolved: () => set({ hasResolvedAccountInterests: true }),
      completeDailyGoal: () => set({ hasCompletedDailyGoal: true }),
      completeNotificationPreference: () => set({ hasCompletedNotificationPreference: true }),
      hydrateDailyGoal: (goal) =>
        set({
          dailyGoal: goal,
          hasCompletedDailyGoal: Boolean(goal),
        }),
      hydrateInterestPicker: (interests) => {
        if (interests.length === 0) {
          return;
        }

        set({ selectedInterests: interests, hasSeenInterestPicker: true });
      },
      hydrateNotificationPreference: (enabled, time) =>
        set({
          notificationsEnabled: enabled,
          notificationTime: time ?? DEFAULT_NOTIFICATION_TIME,
          hasCompletedNotificationPreference: enabled,
        }),
      resetOnboarding: () =>
        set({
          dailyGoal: null,
          ftueEntryPath: null,
          hasCompletedDailyGoal: false,
          hasCompletedNotificationPreference: false,
          notificationsEnabled: false,
          notificationTime: DEFAULT_NOTIFICATION_TIME,
        }),
    }),
    {
      name: 'smartscrolling-onboarding-interests',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        selectedInterests: state.selectedInterests,
        hasSeenInterestPicker: state.hasSeenInterestPicker,
      }),
      onRehydrateStorage: () => (state, error) => {
        // Not: hesapla birleştirme bunu bekler (waitForInterestsHydration); yoksa sonradan okunan
        // telefon kaydı hesaptan gelen seçimin üzerine yazardı.
        if (error || !state) {
          useOnboardingStore.setState({ hasHydratedInterests: true });
          return;
        }

        useOnboardingStore.setState({
          selectedInterests: normalizeStoredInterests(state.selectedInterests),
          hasHydratedInterests: true,
        });
      },
    },
  ),
);

/** Telefondaki ilgi alanı kaydı okunana kadar bekler (okunduysa hemen döner). */
export function waitForInterestsHydration(): Promise<void> {
  if (useOnboardingStore.getState().hasHydratedInterests) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const unsubscribe = useOnboardingStore.subscribe((state) => {
      if (state.hasHydratedInterests) {
        unsubscribe();
        resolve();
      }
    });
  });
}
