import { fireEvent, render, waitFor } from '@testing-library/react-native';
import SettingsScreen from '../../app/settings';
import * as dialogModule from '../lib/dialog';
import { useOnboardingStore } from '../store/onboardingStore';

let mockUser: { id: string } | null = null;

const mockBack = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack, push: mockPush }) }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('@react-native-masked-view/masked-view', () => 'MaskedView');
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../store/authStore', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) => sel({ user: mockUser, hasPremium: false }),
}));
jest.mock('../lib/supabase', () => ({
  supabase: { auth: { signOut: jest.fn(() => Promise.resolve({ error: null })) } },
}));
jest.mock('../lib/accountDeletion', () => ({ deleteCurrentAccount: jest.fn() }));
jest.mock('../lib/notifications', () => ({
  cancelSmartScrollingScheduledNotifications: jest.fn(),
  getLocalNotificationPermissionStatus: jest.fn(),
  reconcileDailyLocalReminder: jest.fn(),
  requestLocalNotificationPermission: jest.fn(),
}));
jest.mock('../lib/premiumPrompt', () => ({ promptForPremium: jest.fn() }));
jest.mock('../lib/purchases', () => ({ presentCustomerCenterSafe: jest.fn() }));
jest.mock('../lib/pushTokens', () => ({
  disableCurrentExpoPushToken: jest.fn(),
  disableUserPushTokens: jest.fn(),
  refreshCurrentExpoPushTokenIfPermissionGranted: jest.fn(),
  upsertCurrentExpoPushToken: jest.fn(),
}));
jest.mock('../lib/userActivity', () => ({ fetchActivitySummary: jest.fn() }));
jest.mock('../lib/userPreferences', () => ({
  updateNotificationPreference: jest.fn(),
  updateNotificationTimePreference: jest.fn(),
  updateUserDailyGoal: jest.fn(),
  updateUserInterests: jest.fn(),
}));

describe('SettingsScreen', () => {
  it('giriş yokken "Hesabını bağla" görünür, silme girişi görünmez', () => {
    mockUser = null;
    const { getByText, queryByTestId, getByTestId } = render(<SettingsScreen />);
    expect(getByTestId('settings-screen')).toBeTruthy();
    expect(getByText('Hesabını bağla')).toBeTruthy();
    expect(queryByTestId('account-delete-entry')).toBeNull();
  });

  it('giriş varken silme girişi görünür ve basınca onay paneli açılır', () => {
    mockUser = { id: 'u1' };
    const { getByTestId, queryByText, getByText } = render(<SettingsScreen />);
    expect(queryByText('Hesap kalıcı olarak silinsin mi?')).toBeNull();
    fireEvent.press(getByTestId('account-delete-entry'));
    expect(getByText('Hesap kalıcı olarak silinsin mi?')).toBeTruthy();
    expect(getByTestId('account-delete-confirm')).toBeTruthy();
  });

  it('çıkış başarılı olunca router.back çağrılır', async () => {
    mockUser = { id: 'u1' };
    mockBack.mockClear();
    const dialogSpy = jest.spyOn(dialogModule, 'showDialog').mockImplementation((opts) => {
      if (opts.title === 'Çıkış yapılsın mı?') opts.actions?.[1]?.onPress?.();
    });
    const { getByTestId } = render(<SettingsScreen />);
    fireEvent.press(getByTestId('settings-sign-out'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    dialogSpy.mockRestore();
  });

  describe('ilgi alanları satırı', () => {
    beforeEach(() => {
      mockPush.mockClear();
      useOnboardingStore.setState({ selectedInterests: [] });
    });

    it('misafirde satır ve "Seçilmedi" görünür, günlük hedef görünmez', () => {
      mockUser = null;
      const { getByTestId, getByText, queryByTestId } = render(<SettingsScreen />);
      expect(getByTestId('settings-interests')).toBeTruthy();
      expect(getByText('Seçilmedi')).toBeTruthy();
      expect(queryByTestId('settings-daily-goal')).toBeNull();
    });

    it('seçim varsa özet gösterilir', () => {
      mockUser = null;
      useOnboardingStore.setState({ selectedInterests: ['bilim', 'tarih'] });
      const { getByText } = render(<SettingsScreen />);
      expect(getByText('Bilim, Tarih')).toBeTruthy();
    });

    it('dokununca seçim ekranı ayarlar modunda açılır, alt pencere yoktur', () => {
      mockUser = { id: 'u1' };
      const { getByTestId, queryByTestId } = render(<SettingsScreen />);
      fireEvent.press(getByTestId('settings-interests'));
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/interests',
        params: { mode: 'settings' },
      });
      expect(queryByTestId('settings-interests-sheet')).toBeNull();
    });
  });
});
