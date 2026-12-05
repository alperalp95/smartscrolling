import { act, render } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { createElement } from 'react';
import { Platform, View } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import { haptic, staggerDelay, useEnterStyle, usePopStyle, usePressScale } from '../motion';

jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: jest.fn(() => false),
}));

const mockHaptics = Haptics as jest.Mocked<typeof Haptics>;

describe('staggerDelay', () => {
  it.each([
    [0, 0],
    [3, 120],
    [8, 320],
    [20, 320],
    [-1, 0],
  ])('index %i -> %i ms', (index, expected) => {
    expect(staggerDelay(index)).toBe(expected);
  });
});

describe('haptic', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('select calls selectionAsync', () => {
    haptic.select();
    expect(mockHaptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  it('tap calls impactAsync with Light', () => {
    haptic.tap();
    expect(mockHaptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
  });

  it('success calls notificationAsync with Success', () => {
    haptic.success();
    expect(mockHaptics.notificationAsync).toHaveBeenCalledWith(
      Haptics.NotificationFeedbackType.Success,
    );
  });

  it('swallows rejected promises', async () => {
    mockHaptics.selectionAsync.mockImplementationOnce(() => Promise.reject(new Error('no')));
    expect(() => haptic.select()).not.toThrow();
    await Promise.resolve();
  });

  it('does nothing on web', () => {
    const original = Platform.OS;
    Platform.OS = 'web';
    try {
      haptic.select();
      haptic.tap();
      haptic.success();
    } finally {
      Platform.OS = original;
    }
    expect(mockHaptics.selectionAsync).not.toHaveBeenCalled();
    expect(mockHaptics.impactAsync).not.toHaveBeenCalled();
    expect(mockHaptics.notificationAsync).not.toHaveBeenCalled();
  });
});

type Captured = {
  press?: ReturnType<typeof usePressScale>;
  enter?: ReturnType<typeof useEnterStyle>;
  pop?: ReturnType<typeof usePopStyle>;
};

function renderHooks(active: boolean) {
  const captured: Captured = {};
  function Probe({ on }: { on: boolean }) {
    captured.press = usePressScale();
    captured.enter = useEnterStyle(2);
    captured.pop = usePopStyle(on);
    return createElement(View);
  }
  const utils = render(createElement(Probe, { on: active }));
  return { captured, rerender: (on: boolean) => utils.rerender(createElement(Probe, { on })) };
}

describe.each([false, true])('motion hooks (reduced motion = %s)', (reduced) => {
  beforeEach(() => {
    (Reanimated.useReducedMotion as jest.Mock).mockReturnValue(reduced);
  });
  it('returns styles and press handlers that do not throw', () => {
    const { captured } = renderHooks(false);
    expect(captured.press?.style).toBeDefined();
    expect(captured.enter).toBeDefined();
    expect(captured.pop).toBeDefined();
    expect(() => {
      act(() => {
        captured.press?.onPressIn();
        captured.press?.onPressOut();
      });
    }).not.toThrow();
  });

  it('pop false -> true does not throw', () => {
    const { rerender } = renderHooks(false);
    expect(() => act(() => rerender(true))).not.toThrow();
  });
});
