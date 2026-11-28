import { render } from '@testing-library/react-native';
import { BrandWordmark } from '../brand-wordmark';

jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: View };
});
jest.mock('@react-native-masked-view/masked-view', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: View };
});

describe('BrandWordmark', () => {
  it('shows smart and scroll with the mark by default', () => {
    const { getByText, getByTestId } = render(<BrandWordmark size={22} />);
    expect(getByText('smart')).toBeTruthy();
    expect(getByText('scroll')).toBeTruthy();
    expect(getByTestId('brand-wordmark')).toBeTruthy();
    expect(getByTestId('brand-mark')).toBeTruthy();
  });

  it('omits the mark when mark is false', () => {
    const { queryByTestId, getByText } = render(<BrandWordmark size={22} mark={false} />);
    expect(queryByTestId('brand-mark')).toBeNull();
    expect(getByText('smart')).toBeTruthy();
  });

  it('is announced as smartscroll', () => {
    const { getByLabelText } = render(<BrandWordmark size={22} />);
    expect(getByLabelText('smartscroll')).toBeTruthy();
  });
});
