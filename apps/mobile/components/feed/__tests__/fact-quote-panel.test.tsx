import { render } from '@testing-library/react-native';
import { FactQuotePanel } from '../fact-quote-panel';

jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: View };
});
jest.mock('@react-native-masked-view/masked-view', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: View };
});

describe('FactQuotePanel', () => {
  it('renders the meta line and the title', () => {
    const { getByText, getByTestId } = render(
      <FactQuotePanel meta="BİLİM · 1 dk" title="Bir başlık" />,
    );
    expect(getByTestId('feed-quote-panel')).toBeTruthy();
    expect(getByText('BİLİM · 1 dk')).toBeTruthy();
    expect(getByTestId('feed-quote-title').props.children).toBe('Bir başlık');
  });

  it('hides the decorative quote mark from accessibility', () => {
    const { getByText, queryByText } = render(<FactQuotePanel meta="m" title="t" />);
    expect(queryByText('“')).toBeNull();
    expect(getByText('“', { includeHiddenElements: true })).toBeTruthy();
  });
});
