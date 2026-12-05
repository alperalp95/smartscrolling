import { Redirect, Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { TabBar } from '../../components/ui/tab-bar';
import { useFeedStore } from '../../src/store/feedStore';
import { useOnboardingStore } from '../../src/store/onboardingStore';

export default function TabLayout() {
  const refreshFacts = useFeedStore((state) => state.refreshFacts);
  const bumpFeedRotation = useFeedStore((state) => state.bumpFeedRotation);
  const hasHydratedInterests = useOnboardingStore((state) => state.hasHydratedInterests);
  const hasResolvedAccountInterests = useOnboardingStore(
    (state) => state.hasResolvedAccountInterests,
  );
  const hasSeenInterestPicker = useOnboardingStore((state) => state.hasSeenInterestPicker);

  // Karar verilene kadar sekmeler ve akış hiç çizilmez (bir an görünüp kaybolmasın).
  if (!hasHydratedInterests || (!hasSeenInterestPicker && !hasResolvedAccountInterests)) {
    return null;
  }

  if (!hasSeenInterestPicker) {
    return <Redirect href="/interests" />;
  }

  return (
    <Tabs
      detachInactiveScreens={Platform.OS === 'web'}
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={() => ({
        headerShown: false,
        unmountOnBlur: Platform.OS === 'web',
        tabBarHideOnKeyboard: true,
      })}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Akış' }}
        listeners={{
          tabPress: () => {
            bumpFeedRotation();
            void refreshFacts();
          },
        }}
      />
      <Tabs.Screen name="series" options={{ title: 'Seriler' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil' }} />
    </Tabs>
  );
}
