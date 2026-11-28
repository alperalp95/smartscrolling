import { act, fireEvent, render } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { AnimatedSplash } from '../animated-splash';

jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: jest.fn(() => false),
}));
jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: View };
});

// Açılış katmanı ekran okuyucudan gizli olduğu için sorgular gizli öğeleri de görür.
const HIDDEN = { includeHiddenElements: true };
const reduced = useReducedMotion as jest.Mock;

describe('AnimatedSplash', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    reduced.mockReturnValue(false);
  });
  afterEach(() => jest.useRealTimers());

  it('draws the mark and the wordmark under testID animated-splash', () => {
    const { getByTestId } = render(<AnimatedSplash onDone={jest.fn()} />);
    expect(getByTestId('animated-splash', HIDDEN)).toBeTruthy();
    expect(getByTestId('animated-splash-mark-card-2', HIDDEN)).toBeTruthy();
    expect(getByTestId('animated-splash-wordmark', HIDDEN)).toBeTruthy();
  });

  it('calls onDone once, not before the 1200 ms timeline ends', () => {
    const onDone = jest.fn();
    render(<AnimatedSplash onDone={onDone} />);
    act(() => jest.advanceTimersByTime(1100));
    expect(onDone).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(2000));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('with reduced motion fades out and calls onDone within 300 ms', () => {
    reduced.mockReturnValue(true);
    const onDone = jest.fn();
    render(<AnimatedSplash onDone={onDone} />);
    act(() => jest.advanceTimersByTime(300));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('calls onDone shortly after a touch, once', () => {
    const onDone = jest.fn();
    const { getByTestId } = render(<AnimatedSplash onDone={onDone} />);
    fireEvent.press(getByTestId('animated-splash', HIDDEN));
    fireEvent.press(getByTestId('animated-splash', HIDDEN));
    act(() => jest.advanceTimersByTime(200));
    expect(onDone).toHaveBeenCalledTimes(1);
    act(() => jest.advanceTimersByTime(3000));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
