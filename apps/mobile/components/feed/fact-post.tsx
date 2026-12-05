import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  type LayoutChangeEvent,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Reanimated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { failedRemoteImageUrls, resolveFactMedia } from '../../src/lib/factMedia';
import { haptic } from '../../src/lib/motion';
import { useShareFact } from '../../src/lib/useShareFact';
import { colors, radius, space, type } from '../../src/theme';
import type { FactType } from '../../src/types';
import { Button } from '../ui/button';
import { GradientButton, GradientText } from '../ui/gradient';
import { IconButton } from '../ui/icon-button';
import { Media } from '../ui/media';
import { ReportIconButton } from '../ui/report-icon-button';
import { FactQuotePanel } from './fact-quote-panel';

export type FactReviewVerdict = 'good' | 'bad' | 'unsure';

export type FactPostProps = {
  item: FactType;
  isActive: boolean;
  height: number;
  onFinish: () => void;
  onReadQualified: (factId: string) => void;
  toggleLike: (id: string) => void;
  toggleSave: (id: string) => void;
  isLiked: boolean;
  isSaved: boolean;
  tabBarHeight: number;
  bottomInset: number;
  topInset: number;
  onExpandedChange: (expanded: boolean) => void;
  isReviewMode: boolean;
  reviewVerdict: FactReviewVerdict | null;
  onOpenReview: (fact: FactType) => void;
  onAsk: (fact: FactType) => void;
  onReport: (fact: FactType) => void;
};

const READ_QUALIFICATION_RATIO = 0.35;
const READ_QUALIFICATION_MIN_MS = 2000;
const READ_QUALIFICATION_MAX_MS = 5000;
const TOP_BAR_ALLOWANCE = 56;
// Görsel kalan alanı doldurur (yazı bloğu alt menüye yaslanır); en az bu oran kadar yer kaplar.
const MEDIA_MIN_RATIO = 0.3;
const PROGRESS_LINE_HEIGHT = 2;
const EXPAND_DURATION_MS = 320;
// "devamı" açılınca görsel kaybolmaz, kapalı yüksekliğinin bu oranına kadar küçülür.
const MEDIA_EXPANDED_RATIO = 0.35;
const MEDIA_UNBOUNDED = 100000;

function getReadQualificationProgress(durationMs: number) {
  const qualifiedMs = Math.min(
    READ_QUALIFICATION_MAX_MS,
    Math.max(READ_QUALIFICATION_MIN_MS, durationMs * READ_QUALIFICATION_RATIO),
  );

  return Math.min(qualifiedMs / durationMs, 1);
}

export function FactPost({
  item,
  isActive,
  height,
  onFinish,
  onReadQualified,
  toggleLike,
  toggleSave,
  isLiked,
  isSaved,
  topInset,
  onExpandedChange,
  isReviewMode,
  reviewVerdict,
  onOpenReview,
  onAsk,
  onReport,
}: FactPostProps) {
  const progress = useRef(new Animated.Value(0)).current;
  const progressValue = useRef(0);
  const qualifiedReadFactId = useRef<string | null>(null);
  const duration = (item.read_time_sq || 15) * 1000;
  const readQualificationProgress = getReadQualificationProgress(duration);
  const isTightCard = height < 680;
  const isCompactCard = height < 760;
  const previewLineCount = isTightCard ? 3 : isCompactCard ? 4 : 5;
  const [isExpanded, setIsExpanded] = useState(false);
  const [isCollapsing, setIsCollapsing] = useState(false);
  const [isPressing, setIsPressing] = useState(false);
  const isAnimating = isExpanded || isCollapsing;
  const isAnimatingRef = useRef(false);
  isAnimatingRef.current = isAnimating;
  const expand = useSharedValue(0);
  const mediaHeight = useSharedValue(0);
  // 1 iken görselin boyu doğrudan animasyondan gelir (flex payından değil).
  const mediaPinned = useSharedValue(0);
  const reduceMotionRef = useRef(false);
  const scrollRef = useRef<ScrollView>(null);
  const isPaused = isExpanded || isPressing;

  const [, setMediaErrorTick] = useState(0);
  const [fullLineCount, setFullLineCount] = useState(0);
  const media = resolveFactMedia(item);
  const hasImage = !!(media.uri || media.localSource);
  const minutes = Math.max(1, Math.round((item.read_time_sq || 15) / 60));
  const meta = `${item.category.toLocaleUpperCase('tr-TR')} · ${minutes} dk`;
  const hasMore = fullLineCount > previewLineCount;

  useEffect(() => {
    const listenerId = progress.addListener(({ value }) => {
      progressValue.current = value;

      if (
        isActive &&
        qualifiedReadFactId.current !== item.id &&
        value >= readQualificationProgress
      ) {
        qualifiedReadFactId.current = item.id;
        onReadQualified(item.id);
      }
    });

    return () => {
      progress.removeListener(listenerId);
    };
  }, [isActive, item.id, onReadQualified, progress, readQualificationProgress]);

  useEffect(() => {
    if (!isActive) {
      progress.stopAnimation();
      progress.setValue(0);
      progressValue.current = 0;
      setIsExpanded(false);
      setIsPressing(false);
      onExpandedChange(false);
      return;
    }

    progress.stopAnimation((value) => {
      progressValue.current = value;

      if (isPaused) {
        return;
      }

      const remainingDuration = Math.max(duration - duration * value, 0);

      Animated.timing(progress, {
        toValue: 1,
        duration: remainingDuration,
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (finished && progressValue.current === 1) {
          onFinish();
        }
      });
    });
  }, [duration, isActive, isPaused, onExpandedChange, onFinish, progress]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.()
      ?.then((enabled) => {
        reduceMotionRef.current = enabled;
      })
      .catch(() => {});
  }, []);

  const finishCollapse = useCallback(() => {
    setIsCollapsing(false);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);

  const mounted = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: animasyon yalnızca isExpanded değişince başlar
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const config = {
      duration: reduceMotionRef.current ? 0 : EXPAND_DURATION_MS,
      easing: Easing.out(Easing.cubic),
    };
    if (isExpanded) {
      expand.value = withTiming(1, config);
    } else {
      expand.value = withTiming(0, config, (finished) => {
        'worklet';
        if (finished) runOnJS(finishCollapse)();
      });
    }
  }, [isExpanded]);

  useEffect(() => {
    if (!isActive) {
      expand.value = 0;
      setIsCollapsing(false);
    }
  }, [isActive, expand]);

  // Stil her zaman bağlı (sonradan eklenen animasyonlu stil uygulanmıyor). Kapalıyken görsel
  // kalan alanı doldurur. Açma/kapama boyunca boyu ölçülen boydan oran kadarına doğrudan
  // animasyonla iner; metin bloğu kalanı alır. (maxHeight + flex payı ilk karelerde sıçrama ve
  // donma yapıyordu.)
  // Sabitken min = max = animasyon değeri (flexBasis Reanimated'da uygulanmadı, boy 0'a düştü).
  const collapsedMinHeight = height * MEDIA_MIN_RATIO;
  const mediaAnimatedStyle = useAnimatedStyle(() => {
    if (mediaPinned.value === 0) {
      return { minHeight: collapsedMinHeight, maxHeight: MEDIA_UNBOUNDED };
    }
    const pinned = interpolate(
      expand.value,
      [0, 1],
      [mediaHeight.value, mediaHeight.value * MEDIA_EXPANDED_RATIO],
    );
    return { minHeight: pinned, maxHeight: pinned };
  });

  // Kapanış React'te işlendikten sonra (metin bloğu yeniden kısaldıktan sonra) görsel flex'e döner.
  useEffect(() => {
    if (!isAnimating) mediaPinned.value = 0;
  }, [isAnimating, mediaPinned]);

  const onMediaLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (!isAnimatingRef.current && h > 0) mediaHeight.value = h;
  };

  const expandPost = () => {
    // Ölçüm gelmediyse görsel sıfıra inmesin: en az oran kadar yükseklik varsay.
    if (mediaHeight.value <= 0) mediaHeight.value = height * MEDIA_MIN_RATIO;
    // Metin bloğu flex almadan önce görselin boyu sabitlenir: ilk karede sıçrama olmaz.
    mediaPinned.value = 1;
    setIsExpanded(true);
  };
  const collapsePost = () => {
    setIsCollapsing(true);
    setIsExpanded(false);
  };

  useEffect(() => {
    onExpandedChange(isExpanded);
  }, [isExpanded, onExpandedChange]);

  const openSource = () => {
    if (item.source_url) Linking.openURL(item.source_url);
  };

  const { shareFact, isSharing, shareHost } = useShareFact();

  const source = item.source_url ? (
    <Pressable onPress={openSource} accessibilityRole="link">
      <Text style={s.source}>Kaynak: {item.source_label} ›</Text>
    </Pressable>
  ) : (
    <Text style={s.source}>Kaynak: {item.source_label}</Text>
  );

  const reviewToolbar = isReviewMode ? (
    <View style={s.reviewRow}>
      <Button label="Review" onPress={() => onOpenReview(item)} />
      <Text style={s.source}>{item.visual_key ?? 'no-key'}</Text>
      {reviewVerdict ? (
        <Text
          style={[
            s.reviewVerdict,
            reviewVerdict === 'good' && s.verdictGood,
            reviewVerdict === 'bad' && s.verdictBad,
          ]}
        >
          {reviewVerdict}
        </Text>
      ) : null}
    </View>
  ) : null;

  const progressFill = (
    <Animated.View
      style={[
        s.progressFill,
        {
          width: progress.interpolate({
            inputRange: [0, 1],
            outputRange: ['0%', '100%'],
          }),
        },
      ]}
    />
  );

  return (
    <View
      testID="feed-fact-card"
      style={[
        s.post,
        {
          height,
          paddingTop: topInset + TOP_BAR_ALLOWANCE,
          paddingBottom: space.lg,
        },
      ]}
      onTouchStart={() => setIsPressing(true)}
      onTouchEnd={() => setIsPressing(false)}
      onTouchCancel={() => setIsPressing(false)}
    >
      <Reanimated.View style={[s.media, mediaAnimatedStyle]}>
        {/* Ölçüm düz View'de: animasyonlu kapta onLayout güvenilir gelmiyor. */}
        <View style={s.mediaFill} onLayout={onMediaLayout}>
          {hasImage ? (
            <Media
              uri={media.uri}
              localSource={media.localSource ?? undefined}
              category={item.category}
              style={s.mediaFill}
              onError={() => {
                if (media.uri) {
                  failedRemoteImageUrls.add(media.uri);
                  setMediaErrorTick((n) => n + 1);
                }
              }}
            />
          ) : (
            <FactQuotePanel meta={meta} title={item.title} />
          )}
        </View>
        <View style={s.progressTrack}>{progressFill}</View>
        {/* Açıkken görsele dokunmak kartı eski haline döndürür (Kapat butonu yok). */}
        {isExpanded ? (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={collapsePost}
            accessibilityRole="button"
            accessibilityLabel="Kapat"
            testID="feed-collapse-area"
          />
        ) : null}
      </Reanimated.View>

      <View style={s.actions}>
        <IconButton
          name="heart-outline"
          active={isLiked}
          popOnActive
          color={isLiked ? colors.like : colors.text}
          onPress={() => {
            haptic.tap();
            toggleLike(item.id);
          }}
          accessibilityLabel="Beğen"
          testID="feed-like-button"
        />
        <GradientButton
          size="pill"
          icon="sparkles"
          label="Sor"
          testID="card-ask-button"
          onPress={() => onAsk(item)}
        />
        <IconButton
          name="paper-plane-outline"
          onPress={() => {
            if (!isSharing) void shareFact(item);
          }}
          accessibilityLabel="Paylaş"
          testID="feed-share-button"
        />
        <View style={s.spacer} />
        <ReportIconButton onPress={() => onReport(item)} testID="feed-report-button" />
        <IconButton
          name="bookmark-outline"
          active={isSaved}
          popOnActive
          onPress={() => {
            haptic.tap();
            toggleSave(item.id);
          }}
          accessibilityLabel="Kaydet"
          testID="feed-save-button"
        />
      </View>

      <View style={[s.text, isAnimating && s.textGrow]}>
        {hasImage ? <GradientText style={type.meta}>{meta}</GradientText> : null}
        {reviewToolbar}
        <ScrollView
          ref={scrollRef}
          style={isAnimating ? s.expandedScroll : s.collapsedScroll}
          scrollEnabled={isExpanded}
          nestedScrollEnabled
          onMoveShouldSetResponder={() => isExpanded}
          onStartShouldSetResponder={() => isExpanded}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[s.expandedContent, isExpanded && s.expandedContentFill]}
        >
          {hasImage ? (
            <Text style={s.title} numberOfLines={isAnimating ? undefined : 3}>
              {item.title}
            </Text>
          ) : null}
          <Pressable
            onPress={expandPost}
            disabled={isAnimating}
            accessibilityRole="button"
            accessibilityLabel="Devamını oku"
          >
            <Text style={s.body} numberOfLines={isAnimating ? undefined : previewLineCount}>
              {item.content}
            </Text>
            <Text
              style={[s.body, s.measure]}
              onTextLayout={(e) => setFullLineCount(e.nativeEvent.lines.length)}
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {item.content}
            </Text>
            {hasMore && !isAnimating ? <Text style={s.more}>devamı</Text> : null}
          </Pressable>
          {source}
          {/* Metnin altındaki boş alana dokunmak da kartı kapatır. */}
          {isExpanded ? (
            <Pressable
              style={s.collapseFiller}
              onPress={collapsePost}
              accessibilityElementsHidden
              importantForAccessibility="no"
              testID="feed-collapse-filler"
            />
          ) : null}
        </ScrollView>
      </View>
      {shareHost}
    </View>
  );
}

const s = StyleSheet.create({
  post: { backgroundColor: colors.bg },
  media: {
    flex: 1,
    marginHorizontal: space.screen,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  mediaFill: { flex: 1, width: '100%' },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: PROGRESS_LINE_HEIGHT,
    backgroundColor: colors.scrim,
  },
  hidden: { display: 'none' },
  textGrow: { flex: 1 },
  collapsedScroll: { flexGrow: 0 },
  progressFill: { height: PROGRESS_LINE_HEIGHT, backgroundColor: colors.text },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: space.screen,
    paddingVertical: space.sm,
  },
  spacer: { flex: 1 },
  text: { paddingHorizontal: space.screen, gap: space.xs },
  title: { ...type.cardTitle, color: colors.text },
  body: { ...type.body, color: colors.text },
  measure: { position: 'absolute', left: 0, right: 0, opacity: 0 },
  more: { ...type.body, color: colors.textSecondary },
  source: { ...type.caption, color: colors.textSecondary },
  expandedScroll: { flex: 1 },
  expandedContent: { gap: space.md, paddingBottom: space.xxl },
  expandedContentFill: { flexGrow: 1 },
  collapseFiller: { flexGrow: 1, minHeight: space.xxxl },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  reviewVerdict: { ...type.chip, color: colors.textSecondary },
  verdictGood: { color: colors.success },
  verdictBad: { color: colors.danger },
});
