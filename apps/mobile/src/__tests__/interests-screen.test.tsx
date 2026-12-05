import { fireEvent, render, waitFor } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import InterestsScreen from '../../app/interests';
import * as dialogModule from '../lib/dialog';
import { INTEREST_CATEGORIES } from '../lib/interests';
import { updateUserInterests } from '../lib/userPreferences';

let mockUser: { id: string } | null = null;
let mockParams: { mode?: string } = {};
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockSetSelected = jest.fn();
const mockComplete = jest.fn();
const mockApply = jest.fn(() => Promise.resolve());
let mockStoredSelection: string[] = [];

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: jest.fn(() => false),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../store/authStore', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) => sel({ user: mockUser }),
}));
jest.mock('../store/onboardingStore', () => ({
  useOnboardingStore: (sel: (s: unknown) => unknown) =>
    sel({
      selectedInterests: mockStoredSelection,
      setSelectedInterests: mockSetSelected,
      completeInterestPicker: mockComplete,
    }),
}));
jest.mock('../store/feedStore', () => ({
  useFeedStore: { getState: () => ({ applyInterestsChange: mockApply }) },
}));
jest.mock('../lib/userPreferences', () => ({ updateUserInterests: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = null;
  mockParams = {};
  mockStoredSelection = [];
  (updateUserInterests as jest.Mock).mockResolvedValue([]);
});

describe('InterestsScreen', () => {
  it('8 kutucuk görünür; "Başla" başta kapalı, kutucuğa dokununca açılır', () => {
    const { getByTestId } = render(<InterestsScreen />);
    expect(getByTestId('interests-screen')).toBeTruthy();
    for (const c of INTEREST_CATEGORIES) {
      expect(getByTestId(`interest-tile-${c.key}`)).toBeTruthy();
    }
    expect(getByTestId('interests-start').props.accessibilityState.disabled).toBe(true);
    fireEvent.press(getByTestId('interest-tile-bilim'));
    expect(getByTestId('interests-start').props.accessibilityState.disabled).toBe(false);
  });

  it('alt yazı seçime göre değişir', () => {
    const { getByTestId, getByText } = render(<InterestsScreen />);
    expect(getByText('En az bir alan seç')).toBeTruthy();
    fireEvent.press(getByTestId('interest-tile-bilim'));
    expect(getByText('1 alan seçildi')).toBeTruthy();
  });

  it('"Başla" seçimi kaydeder, akışı yeniler ve ana sayfaya gider', async () => {
    const { getByTestId } = render(<InterestsScreen />);
    fireEvent.press(getByTestId('interest-tile-bilim'));
    fireEvent.press(getByTestId('interests-start'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
    expect(mockSetSelected).toHaveBeenCalledWith(['bilim']);
    expect(mockComplete).toHaveBeenCalled();
    expect(mockApply).toHaveBeenCalled();
    expect(updateUserInterests).not.toHaveBeenCalled();
  });

  it('girişli kullanıcıda "Başla" hesaba da yazar; hata kullanıcıyı bekletmez', async () => {
    mockUser = { id: 'u1' };
    (updateUserInterests as jest.Mock).mockRejectedValue(new Error('x'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { getByTestId } = render(<InterestsScreen />);
    fireEvent.press(getByTestId('interest-tile-tarih'));
    fireEvent.press(getByTestId('interests-start'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
    expect(updateUserInterests).toHaveBeenCalledWith('u1', ['tarih']);
    await waitFor(() => expect(warn).toHaveBeenCalled());
    warn.mockRestore();
  });

  it('"Atla" seçimi değiştirmez', () => {
    const { getByTestId } = render(<InterestsScreen />);
    fireEvent.press(getByTestId('interests-skip'));
    expect(mockComplete).toHaveBeenCalled();
    expect(mockSetSelected).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('mode=settings: "Atla" yok, geri oku ve "Kaydet" var; geri kaydetmeden döner', () => {
    mockParams = { mode: 'settings' };
    const { getByTestId, queryByTestId } = render(<InterestsScreen />);
    expect(queryByTestId('interests-skip')).toBeNull();
    expect(getByTestId('interests-save')).toBeTruthy();
    fireEvent.press(getByTestId('interests-back'));
    expect(mockBack).toHaveBeenCalled();
    expect(mockSetSelected).not.toHaveBeenCalled();
  });

  it('mode=settings: başarılı kayıt router.back çağırır', async () => {
    mockParams = { mode: 'settings' };
    mockUser = { id: 'u1' };
    mockStoredSelection = ['spor'];
    const { getByTestId } = render(<InterestsScreen />);
    fireEvent.press(getByTestId('interest-tile-bilim'));
    fireEvent.press(getByTestId('interests-save'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(updateUserInterests).toHaveBeenCalledWith('u1', ['spor', 'bilim']);
    expect(mockSetSelected).toHaveBeenCalledWith(['spor', 'bilim']);
    expect(mockApply).toHaveBeenCalled();
  });

  it('mode=settings: seçim değişmediyse akış yeniden kurulmaz (sırasız karşılaştırma)', async () => {
    mockParams = { mode: 'settings' };
    mockStoredSelection = ['spor', 'bilim'];
    const { getByTestId } = render(<InterestsScreen />);
    // Sırayı değiştirerek aynı kümeye dön.
    fireEvent.press(getByTestId('interest-tile-spor'));
    fireEvent.press(getByTestId('interest-tile-spor'));
    fireEvent.press(getByTestId('interests-save'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(mockApply).not.toHaveBeenCalled();
  });

  it('mode=settings: kayıt hatasında showDialog çağrılır, router.back çağrılmaz', async () => {
    mockParams = { mode: 'settings' };
    mockUser = { id: 'u1' };
    mockStoredSelection = ['spor'];
    (updateUserInterests as jest.Mock).mockRejectedValue(new Error('ağ yok'));
    const dialogSpy = jest.spyOn(dialogModule, 'showDialog').mockImplementation(() => {});
    const { getByTestId } = render(<InterestsScreen />);
    fireEvent.press(getByTestId('interests-save'));
    await waitFor(() => expect(dialogSpy).toHaveBeenCalled());
    expect(dialogSpy.mock.calls[0][0].title).toBe('Kaydedilemedi');
    expect(mockBack).not.toHaveBeenCalled();
    dialogSpy.mockRestore();
  });

  it('"Başla" ile kaydedince başarı titreşimi verir; "Atla"da vermez', async () => {
    const { getByTestId } = render(<InterestsScreen />);
    fireEvent.press(getByTestId('interests-skip'));
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    fireEvent.press(getByTestId('interest-tile-bilim'));
    fireEvent.press(getByTestId('interests-start'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(2));
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
  });
});
