import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View, type ViewToken } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PremiumUpsellCard } from '../../../components/premium-upsell-card';
import { SeriesReaderCard } from '../../../components/series/series-card';
import { Button } from '../../../components/ui/button';
import { IconButton } from '../../../components/ui/icon-button';
import { TopBar } from '../../../components/ui/top-bar';
import { SERIES_CONFIG } from '../../../src/config/series';
import { fetchSeriesBySlug, fetchSeriesCards, saveProgress } from '../../../src/lib/series';
import { supabase } from '../../../src/lib/supabase';
import { useAuthStore } from '../../../src/store/authStore';
import { colors, space, type } from '../../../src/theme';
import type { SeriesCard, SeriesDetail, SeriesSection } from '../../../src/types';

// fact-post.tsx'teki PROGRESS_LINE_HEIGHT ile aynı değer; biri değişirse diğeri de değişmeli.
const PROGRESS_LINE_HEIGHT = 2;
// Bir sayfanın "görünür" sayılması için gereken oran (akışla aynı).
const VIEWABLE_PERCENT = 60;
// Sabit boylu sayfalar: bellekte tutulan sayfa penceresi ve parti başına çizilen sayfa sayısı.
const LIST_WINDOW_SIZE = 5;
const LIST_RENDER_BATCH = 3;
const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: VIEWABLE_PERCENT };
const GRADIENT_START = { x: 0, y: 0 };
const GRADIENT_END = { x: 1, y: 0 };
// Premium kartlar eksikse arka planda deneme gecikmeleri (ms); ilk deneme hemen.
const PENDING_RETRY_DELAYS_MS = [0, 3000, 6000, 12000];

// 'lock': premium değil; 'pending': premium görünüyor ama kartlar henüz gelmedi.
type LockItem = { lock: 'lock' | 'pending' };
type ListItem = SeriesCard | LockItem;
type Status = 'loading' | 'ready' | 'missing' | 'error';

const LOCK_ITEM: LockItem = { lock: 'lock' };
const PENDING_ITEM: LockItem = { lock: 'pending' };
const isLock = (item: ListItem): item is LockItem => 'lock' in item;

/** Kartın bölüm içi sırası ve (yalnız bölümün son kartında) sonraki bölümün adı. */
function sectionProgress(position: number, sections: SeriesSection[]) {
  const index = sections.findLastIndex((section) => section.firstPosition <= position);
  const section = sections[index];
  if (!section) {
    return {
      sectionIndex: 1,
      sectionCount: 1,
      sectionNumber: 0,
      sectionTotal: 0,
      nextSectionTitle: null,
    };
  }
  const sectionIndex = position - section.firstPosition + 1;
  const isLast = sectionIndex >= section.cardCount;
  return {
    sectionIndex,
    sectionCount: section.cardCount,
    sectionNumber: index + 1,
    sectionTotal: sections.length,
    nextSectionTitle: isLast ? (sections[index + 1]?.title ?? null) : null,
  };
}

export default function SeriesReaderScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ slug?: string; from?: string }>();
  const slug = params.slug;
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const hasPremium = useAuthStore((state) => state.hasPremium);

  const [status, setStatus] = useState<Status>('loading');
  const [series, setSeries] = useState<SeriesDetail | null>(null);
  const [cards, setCards] = useState<SeriesCard[]>([]);
  const [position, setPosition] = useState(() =>
    Math.max(1, Number.parseInt(params.from ?? '', 10) || 1),
  );
  const [reloadTick, setReloadTick] = useState(0);
  const [measuredListHeight, setMeasuredListHeight] = useState(0);

  const listRef = useRef<FlatList<ListItem>>(null);
  // Listenin en son hizalandığı yükseklik (0: henüz hizalanmadı).
  const alignedHeight = useRef(0);
  const loadedOnce = useRef(false);
  const fillScroll = useRef(false);
  const [retryTick, setRetryTick] = useState(0);
  const [retriesExhausted, setRetriesExhausted] = useState(false);
  const startIndex = useRef(0);
  // Kartlar eksik gelirken istenen konumun gerisine ilerleme yazılmaz.
  const saveFloor = useRef(0);
  const requestedFrom = useRef(position);
  const [pending, setPending] = useState(false);
  const seriesRef = useRef<SeriesDetail | null>(null);
  const userIdRef = useRef<string | null>(userId);
  seriesRef.current = series;
  userIdRef.current = userId;

  // biome-ignore lint/correctness/useExhaustiveDependencies: konum yalnızca ilk yüklemede başlangıç için okunur
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!loadedOnce.current) setStatus('loading');
      try {
        const detail = slug ? await fetchSeriesBySlug(slug) : null;
        if (cancelled) return;
        if (!detail) {
          setStatus('missing');
          return;
        }
        const premiumSeries = !detail.isFree;
        const fetched = await fetchSeriesCards(detail.id);
        if (cancelled) return;
        const locked = premiumSeries && !hasPremium;
        const incomplete = premiumSeries && hasPremium && fetched.length < detail.cardCount;
        saveFloor.current = incomplete ? requestedFrom.current : 0;
        setPending(incomplete);
        const visible = locked
          ? fetched.filter((card) => card.position <= SERIES_CONFIG.previewCards)
          : fetched;
        if (!loadedOnce.current) {
          const total = visible.length + (locked || incomplete ? 1 : 0);
          startIndex.current = Math.max(0, Math.min(position - 1, total - 1));
          const first = visible[startIndex.current];
          if (incomplete) setPosition(Math.min(requestedFrom.current, detail.cardCount));
          else if (first) setPosition(first.position);
          else if (visible.length > 0) setPosition(visible[visible.length - 1].position);
        }
        loadedOnce.current = true;
        setSeries(detail);
        setCards(visible);
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus(loadedOnce.current ? 'ready' : 'error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, hasPremium, reloadTick]);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken<ListItem>[] }) => {
      const item = viewableItems[0]?.item;
      if (!item || isLock(item)) return;
      setPosition(item.position);
      const detail = seriesRef.current;
      if (detail && item.position >= saveFloor.current) {
        void saveProgress(detail.id, item.position, detail.cardCount, userIdRef.current).catch(
          () => {},
        );
      }
    },
  ).current;

  const locked = !!series && !series.isFree && !hasPremium && series.cardCount > cards.length;
  const items: ListItem[] = locked
    ? [...cards, LOCK_ITEM]
    : pending
      ? [...cards, PENDING_ITEM]
      : cards;
  const retryAccess = () => {
    setRetriesExhausted(false);
    setRetryTick((n) => n + 1);
  };

  // Kartlar eksikken arka planda: oturumu yenile, kartları yeniden çek; tamamlanınca durur.
  // biome-ignore lint/correctness/useExhaustiveDependencies: retryTick döngüyü baştan başlatmak için tetikleyicidir
  useEffect(() => {
    if (!pending || !series) return;
    const detail = series;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setRetriesExhausted(false);
    const schedule = (attemptIndex: number) => {
      timer = setTimeout(() => void attempt(attemptIndex), PENDING_RETRY_DELAYS_MS[attemptIndex]);
    };
    const attempt = async (attemptIndex: number) => {
      try {
        await supabase.auth.refreshSession();
      } catch {
        // Yenilenemezse yalnız kartlar yeniden çekilir.
      }
      if (cancelled) return;
      let fetched: SeriesCard[] | null = null;
      try {
        fetched = await fetchSeriesCards(detail.id);
      } catch {
        // Sonraki denemede yeniden çekilir.
      }
      if (cancelled) return;
      if (fetched && fetched.length >= detail.cardCount) {
        // saveFloor korunur: kartlar dolduğu an liste bir an eski bekleme sırasındaki karttadır
        // (istenen konumun gerisi); oraya ilerleme yazılmasın.
        fillScroll.current = true;
        setCards(fetched);
        setPending(false);
        return;
      }
      if (attemptIndex + 1 < PENDING_RETRY_DELAYS_MS.length) schedule(attemptIndex + 1);
      else setRetriesExhausted(true);
    };
    schedule(0);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [pending, series, retryTick]);

  // Kartlar sonradan tamamlanınca liste istenen konuma gider.
  useEffect(() => {
    if (!fillScroll.current) return;
    fillScroll.current = false;
    const index = Math.max(0, Math.min(requestedFrom.current - 1, cards.length - 1));
    const target = cards[index];
    if (target) setPosition(target.position);
    listRef.current?.scrollToIndex({ index, animated: false });
  }, [cards]);
  const listHeight = measuredListHeight;
  // Liste yüksekliği ilk ölçümden sonra değişirse (klavye, döndürme) sayfa hizası geçerli karta göre
  // yeniden kurulur. İlk konumu initialScrollIndex + getItemLayout zaten kesin verir.
  // biome-ignore lint/correctness/useExhaustiveDependencies: konum ve kartlar yalnızca hizalama anında okunur
  useEffect(() => {
    if (status !== 'ready' || listHeight <= 0 || alignedHeight.current === listHeight) return;
    const first = alignedHeight.current === 0;
    alignedHeight.current = listHeight;
    if (first) return;
    const current = items.findIndex((item) => !isLock(item) && item.position === position);
    listRef.current?.scrollToIndex({ index: Math.max(0, current), animated: false });
  }, [status, listHeight]);
  const total = series?.cardCount ?? 0;
  const fraction = total > 0 ? Math.min(1, position / total) : 0;

  const renderBody = () => {
    // Liste, gerçek (ölçülmüş) yükseklik bilinmeden çizilmez: ilk kaydırma ofseti yanlış boya göre kalmasın.
    if (status === 'loading' || (status === 'ready' && listHeight <= 0)) {
      return (
        <View style={s.center} testID="series-loading">
          <ActivityIndicator size="large" color={colors.text} />
          <Text style={s.centerText}>Seri yükleniyor…</Text>
        </View>
      );
    }
    if (status === 'missing' || status === 'error' || !series) {
      return (
        <View style={s.center}>
          <Text style={s.centerText}>
            {status === 'error' ? 'Seri yüklenemedi.' : 'Seri bulunamadı.'}
          </Text>
          {status === 'error' ? (
            <Button label="Yeniden dene" onPress={() => setReloadTick((n) => n + 1)} />
          ) : null}
        </View>
      );
    }
    return (
      <FlatList
        ref={listRef}
        testID="series-reader"
        data={items}
        keyExtractor={(item) => (isLock(item) ? item.lock : `card-${item.position}`)}
        initialScrollIndex={startIndex.current > 0 ? startIndex.current : undefined}
        getItemLayout={(_, index) => ({
          length: listHeight,
          offset: listHeight * index,
          index,
        })}
        disableIntervalMomentum
        decelerationRate="fast"
        windowSize={LIST_WINDOW_SIZE}
        initialNumToRender={LIST_RENDER_BATCH}
        maxToRenderPerBatch={LIST_RENDER_BATCH}
        removeClippedSubviews
        pagingEnabled
        snapToInterval={listHeight}
        snapToAlignment="start"
        showsVerticalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={VIEWABILITY_CONFIG}
        renderItem={({ item }) =>
          isLock(item) && item.lock === 'pending' ? (
            <View style={[s.lock, { height: listHeight }]} testID="series-pending">
              <PremiumUpsellCard
                title="Premium erişimin hazırlanıyor"
                body={
                  retriesExhausted
                    ? 'Hâlâ hazır değil. Biraz sonra yeniden dene.'
                    : 'Ödemen alındı, içerik birkaç saniye içinde açılacak.'
                }
                ctaLabel="Yeniden dene"
                onPress={retryAccess}
              />
            </View>
          ) : isLock(item) ? (
            <View style={[s.lock, { height: listHeight }]} testID="series-lock">
              <PremiumUpsellCard
                title="Serinin devamı Premium'da"
                body={`${series.cardCount - cards.length} kart daha · tüm seriler, reklamsız akış`}
                onPress={() => router.push('/premium' as never)}
              />
            </View>
          ) : (
            <SeriesReaderCard
              card={item}
              height={listHeight}
              {...sectionProgress(item.position, series.sections)}
              category={series.category}
              coverUrl={series.coverUrl}
              sourceTitle={series.sourceTitle}
              sourceUrl={series.sourceUrl}
            />
          )
        }
      />
    );
  };

  return (
    <View style={[s.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <TopBar
        title={series ? `${series.title} · ${position} / ${total}` : 'Seri'}
        right={
          <IconButton
            name="close"
            onPress={() => router.back()}
            accessibilityLabel="Kapat"
            testID="series-reader-close"
          />
        }
      />
      <View style={s.progressTrack}>
        <LinearGradient
          colors={colors.brandGradient}
          start={GRADIENT_START}
          end={GRADIENT_END}
          style={[s.progressFill, { width: `${fraction * 100}%` }]}
        />
      </View>
      <View
        style={s.list}
        testID="series-list-area"
        onLayout={(e) => setMeasuredListHeight(e.nativeEvent.layout.height)}
      >
        {renderBody()}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  list: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  centerText: { ...type.body, color: colors.textSecondary, textAlign: 'center' },
  lock: { justifyContent: 'center' },
  progressTrack: { height: PROGRESS_LINE_HEIGHT, backgroundColor: colors.scrim },
  progressFill: { height: PROGRESS_LINE_HEIGHT },
});
