import { render, waitFor } from '@testing-library/react-native';
import RootLayout from '../../app/_layout';
import { supabase } from '../lib/supabase';
import { fetchUserPreferences, updateUserInterests } from '../lib/userPreferences';
import { useOnboardingStore } from '../store/onboardingStore';

const mockApplyInterestsChange = jest.fn(() => Promise.resolve());

jest.mock('expo-font', () => ({ useFonts: jest.fn(() => [false]) }));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
  hideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-router', () => {
  const Stack = () => null;
  Stack.Screen = () => null;
  return { Stack };
});
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: jest.fn(() => false),
}));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaProvider: () => null }));
jest.mock('../../components/auth-prompt-modal', () => ({ AuthPromptModal: () => null }));
jest.mock('../../components/premium-prompt-modal', () => ({ PremiumPromptModal: () => null }));
jest.mock('../lib/adMob', () => ({
  initializeGoogleMobileAdsForDemoSmoke: jest.fn(() => Promise.resolve()),
}));
jest.mock('../lib/notifications', () => ({
  cancelSmartScrollingScheduledNotifications: jest.fn(),
  reconcileDailyLocalReminder: jest.fn(),
}));
jest.mock('../lib/premiumEntitlements', () => ({
  hydratePremiumEntitlement: jest.fn(() => Promise.resolve(false)),
}));
jest.mock('../lib/pushTokens', () => ({
  refreshCurrentExpoPushTokenIfPermissionGranted: jest.fn(),
}));
jest.mock('../lib/series', () => ({ mergeGuestProgress: jest.fn(() => Promise.resolve()) }));
jest.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(() => new Promise(() => {})),
      onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe: jest.fn() } } })),
    },
  },
}));
jest.mock('../lib/userActivity', () => ({ fetchActivitySummary: jest.fn() }));
jest.mock('../lib/userPreferences', () => ({
  fetchUserPreferences: jest.fn(),
  updateUserInterests: jest.fn(() => Promise.resolve([])),
}));
jest.mock('../store/feedStore', () => ({
  useFeedStore: Object.assign(
    (sel: (s: unknown) => unknown) =>
      sel({
        clearSavedFacts: jest.fn(),
        syncSavedFacts: jest.fn(() => Promise.resolve()),
        applyInterestsChange: mockApplyInterestsChange,
      }),
    { getState: () => ({ applyInterestsChange: mockApplyInterestsChange }) },
  ),
}));

const authChange = () =>
  (supabase.auth.onAuthStateChange as jest.Mock).mock.calls[0][0] as (
    event: string,
    session: unknown,
  ) => void;

const prefs = (interests: string[]) => ({
  dailyGoal: null,
  interests,
  notificationsEnabled: false,
  notificationTime: { hour: 20, minute: 0 },
});

describe('RootLayout ilgi alanı birleştirme', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.clearAllMocks();
    (supabase.auth.onAuthStateChange as jest.Mock).mockClear();
    useOnboardingStore.setState({
      selectedInterests: [],
      hasSeenInterestPicker: false,
      hasResolvedAccountInterests: false,
    });
  });

  it('hesap seçimi yerelden farklıysa hesap kazanır, yazma yapılmaz', async () => {
    useOnboardingStore.setState({ selectedInterests: ['tarih'] });
    (fetchUserPreferences as jest.Mock).mockResolvedValue(prefs(['bilim']));
    render(<RootLayout />);
    authChange()('SIGNED_IN', { user: { id: 'u1' } });

    await waitFor(() => expect(useOnboardingStore.getState().selectedInterests).toEqual(['bilim']));
    await waitFor(() => expect(mockApplyInterestsChange).toHaveBeenCalled());
    expect(updateUserInterests).not.toHaveBeenCalled();
    expect(useOnboardingStore.getState().hasSeenInterestPicker).toBe(true);
    expect(useOnboardingStore.getState().hasResolvedAccountInterests).toBe(true);
  });

  it('hesap boş, yerel doluysa yerel hesaba yazılır', async () => {
    useOnboardingStore.setState({ selectedInterests: ['tarih'] });
    (fetchUserPreferences as jest.Mock).mockResolvedValue(prefs([]));
    render(<RootLayout />);
    authChange()('SIGNED_IN', { user: { id: 'u1' } });

    await waitFor(() => expect(updateUserInterests).toHaveBeenCalledWith('u1', ['tarih']));
    expect(useOnboardingStore.getState().selectedInterests).toEqual(['tarih']);
    expect(useOnboardingStore.getState().hasResolvedAccountInterests).toBe(true);
  });

  it('çıkışta seçim ve görüldü bilgisi silinmez; misafirde çözüldü olur', async () => {
    useOnboardingStore.setState({ selectedInterests: ['bilim'], hasSeenInterestPicker: true });
    render(<RootLayout />);
    authChange()('SIGNED_OUT', null);

    await waitFor(() =>
      expect(useOnboardingStore.getState().hasResolvedAccountInterests).toBe(true),
    );
    expect(useOnboardingStore.getState().selectedInterests).toEqual(['bilim']);
    expect(useOnboardingStore.getState().hasSeenInterestPicker).toBe(true);
  });

  it('tercih okuma hatasında da çözüldü olur', async () => {
    (fetchUserPreferences as jest.Mock).mockRejectedValue(new Error('yok'));
    render(<RootLayout />);
    authChange()('SIGNED_IN', { user: { id: 'u1' } });

    await waitFor(() =>
      expect(useOnboardingStore.getState().hasResolvedAccountInterests).toBe(true),
    );
  });

  it('aynı kullanıcı için ikinci oturum olayında birleştirme tekrarlanmaz', async () => {
    (fetchUserPreferences as jest.Mock).mockResolvedValue(prefs(['bilim']));
    useOnboardingStore.setState({ selectedInterests: ['tarih'] });
    render(<RootLayout />);
    authChange()('SIGNED_IN', { user: { id: 'u1' } });
    await waitFor(() => expect(useOnboardingStore.getState().selectedInterests).toEqual(['bilim']));

    useOnboardingStore.setState({ selectedInterests: ['spor'] });
    authChange()('TOKEN_REFRESHED', { user: { id: 'u1' } });
    await waitFor(() => expect(fetchUserPreferences).toHaveBeenCalledTimes(2));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(useOnboardingStore.getState().selectedInterests).toEqual(['spor']);
  });

  it('misafirde çözüldü, premium sorgusunu beklemeden olur', async () => {
    const { hydratePremiumEntitlement } = jest.requireMock('../lib/premiumEntitlements') as {
      hydratePremiumEntitlement: jest.Mock;
    };
    hydratePremiumEntitlement.mockImplementationOnce(() => new Promise(() => {}));
    render(<RootLayout />);
    authChange()('SIGNED_OUT', null);
    await waitFor(() =>
      expect(useOnboardingStore.getState().hasResolvedAccountInterests).toBe(true),
    );
  });

  it('getSession zaman aşımında çözüldü olur', async () => {
    jest.useFakeTimers();
    try {
      render(<RootLayout />);
      jest.advanceTimersByTime(3600);
      expect(useOnboardingStore.getState().hasResolvedAccountInterests).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });
});
