import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import { Ionicons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppDialog } from '../components/app-dialog';
import { AuthPromptModal } from '../components/auth-prompt-modal';
import { AnimatedSplash } from '../components/brand/animated-splash';
import { PremiumPromptModal } from '../components/premium-prompt-modal';
import { initializeGoogleMobileAdsForDemoSmoke } from '../src/lib/adMob';
import {
  cancelSmartScrollingScheduledNotifications,
  reconcileDailyLocalReminder,
} from '../src/lib/notifications';
import { hydratePremiumEntitlement } from '../src/lib/premiumEntitlements';
import { refreshCurrentExpoPushTokenIfPermissionGranted } from '../src/lib/pushTokens';
import { mergeGuestProgress } from '../src/lib/series';
import { supabase } from '../src/lib/supabase';
import { fetchActivitySummary } from '../src/lib/userActivity';
import { fetchUserPreferences, updateUserInterests } from '../src/lib/userPreferences';
import { useAuthStore } from '../src/store/authStore';
import { useFeedStore } from '../src/store/feedStore';
import { useOnboardingStore, waitForInterestsHydration } from '../src/store/onboardingStore';
import { colors } from '../src/theme';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });
  // Font yüklenemezse sistem fontuyla açılır; açılış ekranında takılı kalmaz.
  const fontsReady = fontsLoaded || fontError != null;
  // Açılış animasyonu uygulama ağacının üstünde çizilir; bitince ağaçtan çıkar.
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    if (fontsReady) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsReady]);
  const finishInitializing = useAuthStore((state) => state.finishInitializing);
  const setHasPremium = useAuthStore((state) => state.setHasPremium);
  const setSession = useAuthStore((state) => state.setSession);
  const clearSavedFacts = useFeedStore((state) => state.clearSavedFacts);
  const syncSavedFacts = useFeedStore((state) => state.syncSavedFacts);
  const initialLoadSettled = useFeedStore((state) => state.initialLoadSettled);
  const hydrateDailyGoal = useOnboardingStore((state) => state.hydrateDailyGoal);
  const hydrateInterestPicker = useOnboardingStore((state) => state.hydrateInterestPicker);
  const hydrateNotificationPreference = useOnboardingStore(
    (state) => state.hydrateNotificationPreference,
  );
  const markAccountInterestsResolved = useOnboardingStore(
    (state) => state.markAccountInterestsResolved,
  );
  const resetOnboarding = useOnboardingStore((state) => state.resetOnboarding);

  useEffect(() => {
    void initializeGoogleMobileAdsForDemoSmoke();
  }, []);

  useEffect(() => {
    let mergedGuestSeriesFor: string | null = null;
    let mergedInterestsFor: string | null = null;

    async function syncSessionSideEffects(userId?: string) {
      if (!userId) {
        // Misafirde hesapla birleştirilecek bir şey yok; akış premium sorgusunu beklemesin.
        markAccountInterestsResolved();
      }
      setHasPremium(await hydratePremiumEntitlement(userId));

      if (userId && mergedGuestSeriesFor !== userId) {
        // Misafirken okunan serilerin ilerlemesi hesaba taşınır (oturum başına bir kez).
        mergedGuestSeriesFor = userId;
        void mergeGuestProgress(userId).catch((error) => {
          mergedGuestSeriesFor = null;
          console.warn('[Series] guest progress merge failed:', error);
        });
      }
      if (!userId) {
        mergedGuestSeriesFor = null;
        mergedInterestsFor = null;
      }

      if (userId) {
        const mergeInterests = mergedInterestsFor !== userId;
        mergedInterestsFor = userId;
        try {
          const prefs = await fetchUserPreferences(userId);
          hydrateDailyGoal(prefs.dailyGoal);
          if (mergeInterests) {
            // İlgi alanı birleştirmesi kullanıcı başına oturumda bir kez (token yenilemede değil).
            await waitForInterestsHydration();
            const localInterests = useOnboardingStore.getState().selectedInterests;
            if (prefs.interests.length > 0) {
              hydrateInterestPicker(prefs.interests);
              if (prefs.interests.join(',') !== localInterests.join(',')) {
                void useFeedStore.getState().applyInterestsChange();
              }
            } else if (localInterests.length > 0) {
              void updateUserInterests(userId, localInterests).catch((error) => {
                console.warn('[ProfilePrefs] interests upload failed:', error);
              });
            }
          }
          markAccountInterestsResolved();
          hydrateNotificationPreference(prefs.notificationsEnabled, prefs.notificationTime);

          if (prefs.notificationsEnabled) {
            const activitySummary = await fetchActivitySummary();
            await reconcileDailyLocalReminder({
              dailyGoalValue: prefs.dailyGoal?.value ?? null,
              enabled: prefs.notificationsEnabled,
              hour: prefs.notificationTime.hour,
              isStreakAtRiskToday: activitySummary.isStreakAtRiskToday,
              minute: prefs.notificationTime.minute,
              todayFactsRead: activitySummary.today.factsRead,
            });
            await refreshCurrentExpoPushTokenIfPermissionGranted(userId);
          }
        } catch (error) {
          console.warn('[ProfilePrefs] hydrate failed:', error);
          mergedInterestsFor = null;
          markAccountInterestsResolved();
        }

        await syncSavedFacts();
      } else {
        resetOnboarding();
        clearSavedFacts();
        await cancelSmartScrollingScheduledNotifications();
      }

      finishInitializing();
    }

    let isMounted = true;
    const initTimeout = setTimeout(() => {
      if (!isMounted) {
        return;
      }

      console.warn('[Auth] getSession timeout fallback triggered.');
      setSession(null);
      markAccountInterestsResolved();
      finishInitializing();
    }, 3500);

    void supabase.auth.getSession().then(async ({ data, error }) => {
      if (!isMounted) {
        return;
      }

      clearTimeout(initTimeout);

      if (error) {
        console.error('[Auth] getSession failed:', error.message);
      }

      setSession(data.session ?? null);
      await syncSessionSideEffects(data.session?.user?.id);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      void (async () => {
        await syncSessionSideEffects(session?.user?.id);
      })();
    });

    return () => {
      isMounted = false;
      clearTimeout(initTimeout);
      subscription.unsubscribe();
    };
  }, [
    clearSavedFacts,
    finishInitializing,
    hydrateDailyGoal,
    hydrateInterestPicker,
    hydrateNotificationPreference,
    markAccountInterestsResolved,
    resetOnboarding,
    setHasPremium,
    setSession,
    syncSavedFacts,
  ]);

  if (!fontsReady) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="auth/callback" options={{ presentation: 'card' }} />
        <Stack.Screen name="fact/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="series/[slug]" options={{ presentation: 'card' }} />
        <Stack.Screen name="series/[slug]/read" options={{ presentation: 'card' }} />
        <Stack.Screen name="saved" options={{ presentation: 'card' }} />
        <Stack.Screen name="saved-facts" options={{ presentation: 'card' }} />
        <Stack.Screen name="settings" options={{ presentation: 'card' }} />
        <Stack.Screen
          name="interests"
          options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }}
        />
      </Stack>
      <AuthPromptModal />
      <AppDialog />
      <PremiumPromptModal />
      <StatusBar style="light" backgroundColor={colors.bg} />
      {splashDone ? null : (
        <AnimatedSplash onDone={() => setSplashDone(true)} ready={initialLoadSettled} />
      )}
    </SafeAreaProvider>
  );
}
