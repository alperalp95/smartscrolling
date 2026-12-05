import { render } from '@testing-library/react-native';
import TabLayout from '../../app/(tabs)/_layout';
import { useOnboardingStore } from '../store/onboardingStore';

const mockTabs = jest.fn((_props?: unknown) => null);
jest.mock('expo-router', () => {
  const Tabs = Object.assign((props: unknown) => mockTabs(props), { Screen: () => null });
  return { Tabs, Redirect: jest.fn(() => null) };
});
jest.mock('../../components/ui/tab-bar', () => ({ TabBar: () => null }));
jest.mock('../store/feedStore', () => ({
  useFeedStore: (sel: (s: unknown) => unknown) =>
    sel({ refreshFacts: jest.fn(), bumpFeedRotation: jest.fn() }),
}));

const { Redirect } = jest.requireMock('expo-router') as { Redirect: jest.Mock };

function setState(patch: {
  hasSeenInterestPicker: boolean;
  hasHydratedInterests: boolean;
  hasResolvedAccountInterests: boolean;
}) {
  useOnboardingStore.setState(patch);
}

describe('TabLayout ilk açılış yönlendirmesi', () => {
  beforeEach(() => {
    Redirect.mockClear();
    mockTabs.mockClear();
  });

  it('görülmedi + okundu + hesap çözüldü: /interests', () => {
    setState({
      hasSeenInterestPicker: false,
      hasHydratedInterests: true,
      hasResolvedAccountInterests: true,
    });
    render(<TabLayout />);
    expect(Redirect).toHaveBeenCalledWith(
      expect.objectContaining({ href: '/interests' }),
      undefined,
    );
  });

  it('depo okunmadıysa yönlendirmez', () => {
    setState({
      hasSeenInterestPicker: false,
      hasHydratedInterests: false,
      hasResolvedAccountInterests: true,
    });
    render(<TabLayout />);
    expect(Redirect).not.toHaveBeenCalled();
  });

  it('hesap çözülmediyse yönlendirmez', () => {
    setState({
      hasSeenInterestPicker: false,
      hasHydratedInterests: true,
      hasResolvedAccountInterests: false,
    });
    render(<TabLayout />);
    expect(Redirect).not.toHaveBeenCalled();
  });

  it('görüldüyse yönlendirmez', () => {
    setState({
      hasSeenInterestPicker: true,
      hasHydratedInterests: true,
      hasResolvedAccountInterests: true,
    });
    render(<TabLayout />);
    expect(Redirect).not.toHaveBeenCalled();
  });

  it('depo okunmadıysa hiçbir şey çizmez', () => {
    setState({
      hasSeenInterestPicker: false,
      hasHydratedInterests: false,
      hasResolvedAccountInterests: true,
    });
    render(<TabLayout />);
    expect(mockTabs).not.toHaveBeenCalled();
    expect(Redirect).not.toHaveBeenCalled();
  });

  it('görülmedi + hesap çözülmedi: hiçbir şey çizmez', () => {
    setState({
      hasSeenInterestPicker: false,
      hasHydratedInterests: true,
      hasResolvedAccountInterests: false,
    });
    render(<TabLayout />);
    expect(mockTabs).not.toHaveBeenCalled();
    expect(Redirect).not.toHaveBeenCalled();
  });

  it('görüldüyse hesap çözülmese de sekmeler çizilir', () => {
    setState({
      hasSeenInterestPicker: true,
      hasHydratedInterests: true,
      hasResolvedAccountInterests: false,
    });
    render(<TabLayout />);
    expect(mockTabs).toHaveBeenCalled();
  });
});
