import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors, space } from '../../src/theme';
import { type BrandCard, brandMark } from '../../src/theme/brand';
import { BrandChevron, brandCardStyle } from './brand-mark';
import { BrandWordmark } from './brand-wordmark';

type AnimatedSplashProps = {
  // Solma bitince, dokunulunca ya da geri tuşuyla bir kez çağrılır.
  onDone: () => void;
  // İlk akış yüklemesi bitti mi. Giriş animasyonu bitince katman bunu bekler (en çok MAX_WAIT).
  ready: boolean;
};

// Sistem açılışı (app.json splash imageWidth) ve onun oranı (scripts/brand/render-icons.js:
// işaretin uzun kenarı görselin %80'i). Aynı ölçekte çizilir; sistem karesinden animasyona
// geçerken işaret yerinden oynamaz.
const SYSTEM_SPLASH_IMAGE_WIDTH = 200;
const SYSTEM_SPLASH_MARK_RATIO = 0.8;
const MARK_SIZE =
  (SYSTEM_SPLASH_IMAGE_WIDTH * SYSTEM_SPLASH_MARK_RATIO * brandMark.viewBox) / brandMark.bounds.h;
// Yazı boyu ve işaretle yazı arası boşluk.
const WORDMARK_SIZE = space.xxxl;
const WORDMARK_GAP = space.xl;
// Yazının belirirken yükseldiği mesafe (dp).
const WORDMARK_RISE = space.sm;
// Ok zıplaması (çizim birimi, yukarı).
const CHEVRON_HOP = 3;

// Zaman çizelgesi (ms). Giriş 0-750; solma en erken 900'de başlar, akış hazırsa.
const FAN_IN_END = 250; // arka kartlar ön kartın arkasına kayar
const SETTLE_CARD1 = [250, 475] as const; // kart 1 yerine döner
const SETTLE_CARD2 = [375, 600] as const; // kart 2 yerine döner
const HOP = [550, 700] as const; // ok zıplar
const WORDMARK_IN = [550, 750] as const; // yazı belirir
const FADE_START_MIN = 900; // solma bundan erken başlamaz
const FADE_DURATION = 300; // hazır olunca solma
const MAX_WAIT = 4000; // akış hazır olmasa da solma en geç açılıştan bu kadar sonra başlar
const HOP_LOOP = 800; // beklerken ok zıplamasının tekrar aralığı
const TOUCH_FADE = 150; // dokununca solma
const REDUCED_FADE = 200; // hareketi azalt solması

// 0..1 aralığına kısılmış, isteğe bağlı yavaşlayarak biten ilerleme.
function seg(t: number, from: number, to: number, easeOut: boolean) {
  'worklet';
  const p = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return easeOut ? 1 - (1 - p) ** 3 : p;
}

// Arka kartın katmanı: ön kartın arkasına kayar (ofset ön karta göre), sonra yerine döner.
function fanStyle(
  time: number,
  card: BrandCard,
  front: BrandCard,
  scale: number,
  settle: readonly [number, number],
  reduceMotion: boolean,
) {
  'worklet';
  if (reduceMotion)
    return { opacity: card.opacity, transform: [{ translateX: 0 }, { translateY: 0 }] };
  const fan = seg(time, 0, FAN_IN_END, false);
  const k = fan - seg(time, settle[0], settle[1], true);
  return {
    opacity: card.opacity * (1 - k),
    transform: [
      { translateX: (front.x - card.x) * scale * k },
      { translateY: (front.y - card.y) * scale * k },
    ],
  };
}

// smartscroll açılış katmanı: sistem açılışındaki sabit işaretle başlar, kartlar yelpazelenip
// yerine oturur, yazı belirir, katman solar. Uygulama ağacının üstünde, arkada yükleme sürerken çizilir.
export function AnimatedSplash({ onDone, ready }: AnimatedSplashProps) {
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);
  const dismiss = useSharedValue(1);
  const hop = useSharedValue(0);
  const doneRef = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const [dismissing, setDismissing] = useState(false);
  const [minElapsed, setMinElapsed] = useState(false);
  const [maxElapsed, setMaxElapsed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDoneRef.current();
  }, []);

  const fadeAndFinish = useCallback(
    (duration: number) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setDismissing(true);
      dismiss.value = withTiming(0, { duration });
      timerRef.current = setTimeout(finish, duration);
    },
    [dismiss, finish],
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      fadeAndFinish(TOUCH_FADE);
      return true;
    });
    return () => sub.remove();
  }, [fadeAndFinish]);

  // Giriş animasyonu ve bekleme sayaçları; solmayı aşağıdaki etki başlatır.
  // biome-ignore lint/correctness/useExhaustiveDependencies: paylaşılan değer kararlı; başlatma yalnız reduceMotion'a bağlı
  useEffect(() => {
    if (!reduceMotion) {
      t.value = withTiming(FADE_START_MIN, { duration: FADE_START_MIN, easing: Easing.linear });
    }
    const minTimer = setTimeout(() => setMinElapsed(true), FADE_START_MIN);
    const maxTimer = setTimeout(() => setMaxElapsed(true), MAX_WAIT);
    return () => {
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [reduceMotion]);

  // Solma: akış hazır ve en az 900 ms geçti ya da MAX_WAIT doldu. Hareketi azaltta bekleme yok.
  const startFade = reduceMotion ? ready || maxElapsed : (ready && minElapsed) || maxElapsed;
  // biome-ignore lint/correctness/useExhaustiveDependencies: fadeAndFinish kararlı; yalnız startFade değişince çalışır
  useEffect(() => {
    if (startFade) fadeAndFinish(reduceMotion ? REDUCED_FADE : FADE_DURATION);
  }, [startFade]);

  // Giriş bitti, akış hazır değil: ok her HOP_LOOP'ta bir zıplar.
  const waiting = !reduceMotion && minElapsed && !startFade;
  // biome-ignore lint/correctness/useExhaustiveDependencies: paylaşılan değer kararlı
  useEffect(() => {
    if (!waiting) return;
    const half = (HOP[1] - HOP[0]) / 2;
    hop.value = withRepeat(
      withSequence(
        withTiming(1, { duration: half, easing: Easing.linear }),
        withTiming(0, { duration: half, easing: Easing.linear }),
        withTiming(0, { duration: HOP_LOOP - 2 * half }),
      ),
      -1,
    );
    return () => {
      cancelAnimation(hop);
      hop.value = 0;
    };
  }, [waiting]);

  const scale = MARK_SIZE / brandMark.viewBox;
  const [back, middle, front] = brandMark.cards;

  const middleStyle = useAnimatedStyle(() =>
    fanStyle(t.value, middle, front, scale, SETTLE_CARD1, reduceMotion),
  );
  const backStyle = useAnimatedStyle(() =>
    fanStyle(t.value, back, front, scale, SETTLE_CARD2, reduceMotion),
  );

  const chevronStyle = useAnimatedStyle(() => {
    const p = seg(t.value, HOP[0], HOP[1], false);
    const tri = 1 - Math.abs(2 * p - 1);
    const lift = Math.max(tri, hop.value);
    return { transform: [{ translateY: reduceMotion ? 0 : -CHEVRON_HOP * scale * lift }] };
  });

  const wordmarkStyle = useAnimatedStyle(() => {
    if (reduceMotion) return { opacity: 1, transform: [{ translateY: 0 }] };
    const p = seg(t.value, WORDMARK_IN[0], WORDMARK_IN[1], true);
    return { opacity: p, transform: [{ translateY: WORDMARK_RISE * (1 - p) }] };
  });

  const layerStyle = useAnimatedStyle(() => {
    return { opacity: dismiss.value };
  });

  return (
    <Animated.View style={[s.layer, layerStyle]} pointerEvents={dismissing ? 'none' : 'auto'}>
      <Pressable
        testID="animated-splash"
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={s.fill}
        onPress={() => fadeAndFinish(TOUCH_FADE)}
      >
        <View style={s.center}>
          <View testID="animated-splash-mark" style={s.mark}>
            <Animated.View style={[s.fill, backStyle]}>
              <LinearGradient
                testID="animated-splash-mark-card-0"
                colors={brandMark.gradient}
                start={GRADIENT_START}
                end={GRADIENT_END}
                style={{ ...brandCardStyle(back, scale), opacity: 1 }}
              />
            </Animated.View>
            <Animated.View style={[s.fill, middleStyle]}>
              <LinearGradient
                testID="animated-splash-mark-card-1"
                colors={brandMark.gradient}
                start={GRADIENT_START}
                end={GRADIENT_END}
                style={{ ...brandCardStyle(middle, scale), opacity: 1 }}
              />
            </Animated.View>
            <LinearGradient
              testID="animated-splash-mark-card-2"
              colors={brandMark.gradient}
              start={GRADIENT_START}
              end={GRADIENT_END}
              style={brandCardStyle(front, scale)}
            />
            <Animated.View style={[s.fill, chevronStyle]}>
              <BrandChevron scale={scale} testID="animated-splash-mark" />
            </Animated.View>
          </View>
        </View>
        <Animated.View style={[s.wordmark, wordmarkStyle]}>
          <BrandWordmark size={WORDMARK_SIZE} mark={false} testID="animated-splash-wordmark" />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const GRADIENT_START = { x: 0, y: 0 };
const GRADIENT_END = { x: 1, y: 1 };

const s = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg },
  fill: { ...StyleSheet.absoluteFillObject },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  mark: { width: MARK_SIZE, height: MARK_SIZE },
  // İşaret ekranın ortasında; yazı onun hemen altında.
  wordmark: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    marginTop: MARK_SIZE / 2 + WORDMARK_GAP,
    alignItems: 'center',
  },
});
