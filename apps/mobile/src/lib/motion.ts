import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { motion } from '../theme/motion';

export const easing = {
  enter: Easing.out(Easing.cubic),
  exit: Easing.in(Easing.cubic),
};

export function staggerDelay(index: number): number {
  return Math.min(Math.max(index, 0), motion.stagger.max) * motion.stagger.step;
}

function fire(run: () => Promise<unknown>): void {
  if (Platform.OS === 'web') return;
  try {
    run().catch(() => {});
  } catch {
    // titreşim desteklenmiyorsa sessizce geç
  }
}

export const haptic = {
  select: (): void => fire(() => Haptics.selectionAsync()),
  tap: (): void => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  success: (): void =>
    fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
};

export function usePressScale() {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return {
    style,
    onPressIn: () => {
      if (reduced) return;
      scale.value = withTiming(motion.scale.press, { duration: motion.duration.press });
    },
    onPressOut: () => {
      if (reduced) return;
      scale.value = withTiming(1, { duration: motion.duration.press });
    },
  };
}

export function useEnterStyle(index = 0) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    if (reduced) {
      progress.value = withTiming(1, { duration: motion.duration.reduced });
      return;
    }
    progress.value = withDelay(
      staggerDelay(index),
      withTiming(1, { duration: motion.duration.base, easing: easing.enter }),
    );
  }, [index, progress, reduced]);
  return useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: reduced ? 0 : (1 - progress.value) * motion.offset.enter }],
  }));
}

export function usePopStyle(active: boolean) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const previous = useRef(active);
  useEffect(() => {
    const wasActive = previous.current;
    previous.current = active;
    if (reduced || wasActive || !active) return;
    scale.value = withSequence(
      withTiming(motion.scale.pop, { duration: motion.duration.press }),
      withSpring(1, motion.spring.pop),
    );
  }, [active, reduced, scale]);
  return useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
}
