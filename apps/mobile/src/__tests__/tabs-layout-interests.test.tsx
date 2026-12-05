import { render } from '@testing-library/react-native';
import TabLayout from '../../app/(tabs)/_layout';
import { useOnboardingStore } from '../store/onboardingStore';

jest.mock('expo-router', () => {
  const Tabs = Object.assign(() => null, { Screen: () => null });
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
  beforeEach(() => Redirect.mockClear());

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
});
