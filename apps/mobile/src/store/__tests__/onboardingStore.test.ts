import AsyncStorage from '@react-native-async-storage/async-storage';
import { useOnboardingStore, waitForInterestsHydration } from '../onboardingStore';

const KEY = 'smartscrolling-onboarding-interests';

describe('onboardingStore ilgi alanları', () => {
  beforeEach(() => {
    useOnboardingStore.setState({
      selectedInterests: [],
      hasSeenInterestPicker: false,
      hasResolvedAccountInterests: false,
    });
  });

  it('5 alan seçilebilir (sınır yok)', () => {
    useOnboardingStore
      .getState()
      .setSelectedInterests(['bilim', 'tarih', 'spor', 'saglik', 'sanat-kultur']);
    expect(useOnboardingStore.getState().selectedInterests).toHaveLength(5);

    useOnboardingStore.setState({ selectedInterests: [] });
    for (const key of ['bilim', 'tarih', 'spor', 'saglik', 'felsefe'] as const) {
      useOnboardingStore.getState().toggleInterest(key);
    }
    expect(useOnboardingStore.getState().selectedInterests).toHaveLength(5);
    useOnboardingStore.getState().toggleInterest('bilim');
    expect(useOnboardingStore.getState().selectedInterests).not.toContain('bilim');
  });

  it('completeInterestPicker görüldü olarak işaretler', () => {
    useOnboardingStore.getState().completeInterestPicker();
    expect(useOnboardingStore.getState().hasSeenInterestPicker).toBe(true);
  });

  it('resetOnboarding seçimi ve görüldü bilgisini korur', () => {
    useOnboardingStore.setState({ selectedInterests: ['bilim'], hasSeenInterestPicker: true });
    useOnboardingStore.getState().resetOnboarding();
    expect(useOnboardingStore.getState().selectedInterests).toEqual(['bilim']);
    expect(useOnboardingStore.getState().hasSeenInterestPicker).toBe(true);
  });

  it('hydrateInterestPicker([]) hiçbir şeyi değiştirmez', () => {
    useOnboardingStore.setState({ selectedInterests: ['spor'], hasSeenInterestPicker: false });
    useOnboardingStore.getState().hydrateInterestPicker([]);
    expect(useOnboardingStore.getState().selectedInterests).toEqual(['spor']);
    expect(useOnboardingStore.getState().hasSeenInterestPicker).toBe(false);
  });

  it("hydrateInterestPicker(['tarih']) seçimi yazar ve görüldü yapar", () => {
    useOnboardingStore.getState().hydrateInterestPicker(['tarih']);
    expect(useOnboardingStore.getState().selectedInterests).toEqual(['tarih']);
    expect(useOnboardingStore.getState().hasSeenInterestPicker).toBe(true);
  });

  it('markAccountInterestsResolved bayrağı açar', () => {
    expect(useOnboardingStore.getState().hasResolvedAccountInterests).toBe(false);
    useOnboardingStore.getState().markAccountInterestsResolved();
    expect(useOnboardingStore.getState().hasResolvedAccountInterests).toBe(true);
  });

  it('eski yazımlı depo yeniden yüklemede dönüştürülür', async () => {
    await AsyncStorage.setItem(
      KEY,
      JSON.stringify({
        state: { selectedInterests: ['Saglik', 'Psikoloji'], hasSeenInterestPicker: true },
        version: 0,
      }),
    );
    await useOnboardingStore.persist.rehydrate();
    const state = useOnboardingStore.getState();
    expect(state.selectedInterests).toEqual(['saglik']);
    expect(state.hasSeenInterestPicker).toBe(true);
    expect(state.hasHydratedInterests).toBe(true);
  });

  it('yalnız seçim ve görüldü bilgisi saklanır', async () => {
    useOnboardingStore.getState().setSelectedInterests(['bilim']);
    useOnboardingStore.getState().markAccountInterestsResolved();
    await new Promise((r) => setTimeout(r, 0));
    const raw = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}');
    expect(Object.keys(raw.state).sort()).toEqual(['hasSeenInterestPicker', 'selectedInterests']);
  });

  it('waitForInterestsHydration telefon kaydı okunana kadar bekler', async () => {
    useOnboardingStore.setState({ hasHydratedInterests: false });
    let done = false;
    const wait = waitForInterestsHydration().then(() => {
      done = true;
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(done).toBe(false);
    useOnboardingStore.setState({ hasHydratedInterests: true });
    await wait;
    expect(done).toBe(true);
    await expect(waitForInterestsHydration()).resolves.toBeUndefined();
  });
});
