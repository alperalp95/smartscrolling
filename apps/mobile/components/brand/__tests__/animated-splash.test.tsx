import { act, fireEvent, render } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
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

// Zamanı 50 ms'lik adımlarla ilerletir; her adımda durum güncellemeleri işlenir (gerçek çizim döngüsü gibi).
function advance(ms: number) {
  for (let done = 0; done < ms; done += 50) act(() => jest.advanceTimersByTime(50));
}

describe('AnimatedSplash', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    reduced.mockReturnValue(false);
  });
  afterEach(() => jest.useRealTimers());

  it('draws the mark and the wordmark under testID animated-splash', () => {
    const { getByTestId } = render(<AnimatedSplash onDone={jest.fn()} ready />);
    expect(getByTestId('animated-splash', HIDDEN)).toBeTruthy();
    expect(getByTestId('animated-splash-mark-card-2', HIDDEN)).toBeTruthy();
    expect(getByTestId('animated-splash-wordmark', HIDDEN)).toBeTruthy();
  });

  it('with ready true from the start, calls onDone once, not before 1200 ms', () => {
    const onDone = jest.fn();
    render(<AnimatedSplash onDone={onDone} ready />);
    advance(1100);
    expect(onDone).not.toHaveBeenCalled();
    advance(200);
    expect(onDone).toHaveBeenCalledTimes(1);
    advance(5000);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('waits for ready: not done before it, done about 300 ms after it', () => {
    const onDone = jest.fn();
    const { rerender } = render(<AnimatedSplash onDone={onDone} ready={false} />);
    advance(2500);
    expect(onDone).not.toHaveBeenCalled();
    rerender(<AnimatedSplash onDone={onDone} ready />);
    advance(250);
    expect(onDone).not.toHaveBeenCalled();
    advance(100);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('gives up waiting at 4000 ms and finishes about 4300 ms', () => {
    const onDone = jest.fn();
    render(<AnimatedSplash onDone={onDone} ready={false} />);
    advance(4200);
    expect(onDone).not.toHaveBeenCalled();
    advance(150);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('a touch cuts the wait short', () => {
    const onDone = jest.fn();
    const { getByTestId } = render(<AnimatedSplash onDone={onDone} ready={false} />);
    advance(1500);
    fireEvent.press(getByTestId('animated-splash', HIDDEN));
    advance(200);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('with reduced motion and ready, fades out and calls onDone within 300 ms', () => {
    reduced.mockReturnValue(true);
    const onDone = jest.fn();
    render(<AnimatedSplash onDone={onDone} ready />);
    advance(300);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('with reduced motion waits for ready, then finishes in about 200 ms', () => {
    reduced.mockReturnValue(true);
    const onDone = jest.fn();
    const { rerender } = render(<AnimatedSplash onDone={onDone} ready={false} />);
    advance(1000);
    expect(onDone).not.toHaveBeenCalled();
    rerender(<AnimatedSplash onDone={onDone} ready />);
    advance(250);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('calls onDone shortly after a touch, once', () => {
    const onDone = jest.fn();
    const { getByTestId } = render(<AnimatedSplash onDone={onDone} ready />);
    fireEvent.press(getByTestId('animated-splash', HIDDEN));
    fireEvent.press(getByTestId('animated-splash', HIDDEN));
    advance(200);
    expect(onDone).toHaveBeenCalledTimes(1);
    advance(3000);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('keeps the timeline when onDone identity changes on re-render', () => {
    const first = jest.fn();
    const second = jest.fn();
    const { rerender } = render(<AnimatedSplash onDone={first} ready />);
    advance(800);
    rerender(<AnimatedSplash onDone={second} ready />);
    advance(350);
    expect(second).not.toHaveBeenCalled();
    advance(100);
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
  });

  it('back button is swallowed and finishes the splash', () => {
    const handlers: Array<() => boolean> = [];
    const remove = jest.fn();
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((
      _: string,
      h: () => boolean,
    ) => {
      handlers.push(h);
      return { remove };
    }) as never);
    const onDone = jest.fn();
    const { unmount } = render(<AnimatedSplash onDone={onDone} ready />);
    let handled = false;
    act(() => {
      handled = handlers[0]();
    });
    expect(handled).toBe(true);
    advance(200);
    expect(onDone).toHaveBeenCalledTimes(1);
    unmount();
    expect(remove).toHaveBeenCalled();
  });
});
