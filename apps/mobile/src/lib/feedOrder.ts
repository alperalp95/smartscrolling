import { type InterestKey, categoryToInterestKey } from './interests';

export type FeedIndexItem = {
  id: string;
  category: string | null;
  published_at: string | null;
  created_at: string | null;
};

export type FeedOrderOptions = {
  seenIds: ReadonlySet<string>;
  seed: number;
  now: Date;
  /** Kaç gün içindeki kartlar "taze" sayılır (varsayılan 7). */
  freshDays?: number;
  /** Akışın başında kaç taze kart öne alınır (varsayılan 3). */
  freshLead?: number;
  /** Seçilen ilgi alanları; boşsa ya da verilmezse sıra eskisi gibi tamamen rastgeledir. */
  interests?: readonly InterestKey[];
  /** Seçilen alanlardan gelen kartların hedef oranı, 0–1 (varsayılan INTEREST_FEED_SHARE). */
  interestShare?: number;
};

// Ayarlar (kod bilmeyen biri değiştirebilir):
// - INTEREST_FEED_SHARE: seçilen ilgi alanlarından gelen kartların hedef oranı (0.7 = yüzde 70).
// - INTEREST_MAX_RUN: seçilen alana ait bir kategori en çok kaç kez art arda gelebilir (2).
//   Seçilmeyen kategoriler hiçbir zaman art arda gelmez. Akışın başındaki taze kartlar da
//   önce seçilen alanlardan alınır.

/** Seçilen alanlardan gelen kartların hedef oranı, 0–1. */
export const INTEREST_FEED_SHARE = 0.7;

/** Seçilen alana ait bir kategorinin art arda gelebileceği en fazla kart sayısı. */
export const INTEREST_MAX_RUN = 2;

const DAY_MS = 24 * 60 * 60 * 1000;

/** mulberry32: küçük, tohumla belirli rastgele sayı üreteci; [0, 1) döner. */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(list: readonly T[], random: () => number): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function itemTime(item: FeedIndexItem): number {
  const raw = item.published_at ?? item.created_at;
  return raw ? Date.parse(raw) : Number.NaN;
}

function isPreferred(item: FeedIndexItem, interests: readonly InterestKey[]): boolean {
  const key = categoryToInterestKey(item.category);
  return key !== null && interests.includes(key);
}

type RunState = { category: string | null; run: number } | undefined;
type MaxRun = (item: FeedIndexItem) => number;

/**
 * Karıştırılmış listeyi tercih edilen / diğer diye ayırıp hedef orana göre birleştirir; kendi içindeki sıra korunur.
 * Oran, rastgele yazı-tura yerine "şimdiye kadarki pay hedefin gerisindeyse tercih edilen al" ile tutturulur
 * (küçük rastgele sapmayla); koşu sınırı dolunca karşı sınıftan kart gelir. `start` önceki kartların koşu durumu,
 * `done` önceki kartların sayısı ve içindeki tercih edilenler (baş kısımdaki taze kartlar).
 */
function weightedMerge(
  list: readonly FeedIndexItem[],
  isPref: (item: FeedIndexItem) => boolean,
  share: number,
  random: () => number,
  maxRun: MaxRun,
  start: RunState,
  done: { total: number; pref: number },
): FeedIndexItem[] {
  const pref: FeedIndexItem[] = [];
  const other: FeedIndexItem[] = [];
  for (const item of list) {
    (isPref(item) ? pref : other).push(item);
  }
  const out: FeedIndexItem[] = [];
  let p = 0;
  let o = 0;
  let state = start;
  let total = done.total;
  let prefCount = done.pref;
  const fits = (item: FeedIndexItem): boolean =>
    !(state && item.category === state.category && state.run + 1 > maxRun(item));
  while (p < pref.length || o < other.length) {
    let takePref: boolean;
    if (p >= pref.length) takePref = false;
    else if (o >= other.length) takePref = true;
    else {
      const behind = prefCount < share * (total + 1) + (random() - 0.5);
      const canPref = fits(pref[p]);
      const canOther = fits(other[o]);
      takePref = canPref !== canOther ? canPref : behind;
    }
    const chosen = takePref ? pref[p++] : other[o++];
    out.push(chosen);
    state = endState([chosen], state);
    total++;
    if (takePref) prefCount++;
  }
  return out;
}

/** Listenin sonundaki koşuyu (aynı kategorinin art arda sayısı) başlangıç durumuna ekleyerek hesaplar. */
function endState(list: readonly FeedIndexItem[], start: RunState): RunState {
  let state = start;
  for (const item of list) {
    state = {
      category: item.category,
      run: state && state.category === item.category ? state.run + 1 : 1,
    };
  }
  return state;
}

/** Aynı kategori izin verilenden fazla art arda gelmesin: çakışan kartı, ilk farklı kategorili kartla değiştir. */
function spreadCategories(
  list: FeedIndexItem[],
  previous: RunState,
  maxRun: MaxRun,
  sameClass?: (a: FeedIndexItem, b: FeedIndexItem) => boolean,
): FeedIndexItem[] {
  const out = list.slice();
  let state = previous;
  for (let i = 0; i < out.length; i++) {
    if (state && out[i].category === state.category && state.run + 1 > maxRun(out[i])) {
      const prev = state.category;
      // Kalanlar arasında en kalabalık farklı kategoriden ilk kartı seç (sonda tıkanmayı önler).
      const counts = new Map<string | null, number>();
      for (let j = i + 1; j < out.length; j++) {
        if (out[j].category !== prev) {
          counts.set(out[j].category, (counts.get(out[j].category) ?? 0) + 1);
        }
      }
      // İlgi alanı seçiliyse önce çakışan kartla aynı sınıftan (tercih edilen / diğer) değiştirmeyi dene; oranı korur.
      const choose = (onlySameClass: boolean): number => {
        let pick = -1;
        let best = 0;
        for (let j = i + 1; j < out.length; j++) {
          if (onlySameClass && sameClass && !sameClass(out[i], out[j])) continue;
          const c = counts.get(out[j].category) ?? 0;
          if (out[j].category !== prev && c > best) {
            best = c;
            pick = j;
          }
        }
        return pick;
      };
      let pick = sameClass ? choose(true) : -1;
      if (pick === -1) pick = choose(false);
      if (pick !== -1) [out[i], out[pick]] = [out[pick], out[i]];
    }
    state = {
      category: out[i].category,
      run: state && state.category === out[i].category ? state.run + 1 : 1,
    };
  }
  return repairTail(out, previous, maxRun, sameClass !== undefined);
}

/** Açgözlü geçiş sonda tıkanırsa: çakışan kartı, koşu sınırını aşmayacak bir yerle değiştir. */
function repairTail(
  list: FeedIndexItem[],
  previous: RunState,
  maxRun: MaxRun,
  nearestFirst: boolean,
): FeedIndexItem[] {
  const out = list.slice();
  // i. kartın içinde bulunduğu koşunun uzunluğu (öncesindeki karttan gelen koşu dahil) izin verileni aşıyor mu?
  const clash = (i: number): boolean => {
    if (i < 0 || i >= out.length) return false;
    const cat = out[i].category;
    let len = 1;
    let l = i - 1;
    while (l >= 0 && out[l].category === cat) {
      len++;
      l--;
    }
    if (l < 0 && previous && previous.category === cat) len += previous.run;
    for (let r = i + 1; r < out.length && out[r].category === cat; r++) len++;
    return len > maxRun(out[i]);
  };
  for (let i = 0; i < out.length; i++) {
    if (!clash(i)) continue;
    // İlgi alanı varsa en yakın aday önce denenir (i-1, i+1, i-2, ...); baştaki kartlar yerinde kalır.
    for (let step = 0; step < 2 * out.length; step++) {
      let k: number;
      if (nearestFirst) {
        const d = (step >> 1) + 1;
        k = step % 2 === 0 ? i - d : i + d;
        if (k < 0 || k >= out.length) continue;
      } else {
        k = step;
        if (k >= out.length) break;
      }
      if (out[k].category === out[i].category) continue;
      [out[i], out[k]] = [out[k], out[i]];
      if (!clash(i) && !clash(k)) break;
      [out[i], out[k]] = [out[k], out[i]];
    }
  }
  return out;
}

/**
 * İlgi alanı seçiliyken baş kısım: önce seçilen alanlardaki taze kartlar, yetmezse diğer tazeler.
 * Koşu sınırını aşmayan ilk adayı alır; hepsi aşıyorsa sıradaki adayı olduğu gibi alır.
 */
function pickInterestLead(
  prefFresh: readonly FeedIndexItem[],
  otherFresh: readonly FeedIndexItem[],
  count: number,
  maxRun: MaxRun,
): FeedIndexItem[] {
  const candidates = [...prefFresh, ...otherFresh];
  const lead: FeedIndexItem[] = [];
  let state: RunState;
  while (lead.length < count && candidates.length) {
    let idx = candidates.findIndex(
      (c) => !(state && c.category === state.category && state.run + 1 > maxRun(c)),
    );
    if (idx === -1) idx = 0;
    const [chosen] = candidates.splice(idx, 1);
    lead.push(chosen);
    state = endState([chosen], state);
  }
  return lead;
}

export function buildFeedOrder(items: FeedIndexItem[], opts: FeedOrderOptions): string[] {
  const freshDays = opts.freshDays ?? 7;
  const freshLead = opts.freshLead ?? 3;
  const random = createSeededRandom(opts.seed);

  const unique: FeedIndexItem[] = [];
  const known = new Set<string>();
  for (const item of items) {
    if (known.has(item.id)) continue;
    known.add(item.id);
    unique.push(item);
  }

  const unseen = unique.filter((i) => !opts.seenIds.has(i.id));
  const seen = unique.filter((i) => opts.seenIds.has(i.id));

  const cutoff = opts.now.getTime() - freshDays * DAY_MS;
  const fresh = unseen.filter((i) => {
    const t = itemTime(i);
    return !Number.isNaN(t) && t >= cutoff;
  });
  const interests = opts.interests ?? [];
  const share = opts.interestShare ?? INTEREST_FEED_SHARE;
  const hasInterests = interests.length > 0;
  // Kategori metni normalize etmek pahalı; sonuç kategori başına bir kez hesaplanır.
  const prefByCategory = new Map<string | null, boolean>();
  const isPref = (item: FeedIndexItem): boolean => {
    let v = prefByCategory.get(item.category);
    if (v === undefined) {
      v = isPreferred(item, interests);
      prefByCategory.set(item.category, v);
    }
    return v;
  };
  // Seçilen alana ait kategori en çok INTEREST_MAX_RUN art arda; diğerleri art arda gelmez.
  const maxRun: MaxRun = hasInterests ? (i) => (isPref(i) ? INTEREST_MAX_RUN : 1) : () => 1;
  // Kartlar toplu yayınlandığından aynı saati taşır; "en yeni" herkese aynı kartları verirdi.
  // Bu yüzden öne alınan taze kartlar tazeler arasından rastgele seçilir; ilgi alanı varsa seçilenler önce.
  const lead = hasInterests
    ? pickInterestLead(
        shuffle(
          fresh.filter((i) => isPref(i)),
          random,
        ),
        shuffle(
          fresh.filter((i) => !isPref(i)),
          random,
        ),
        freshLead,
        maxRun,
      )
    : shuffle(fresh, random).slice(0, freshLead);
  const leadIds = new Set(lead.map((i) => i.id));
  // Tercih ağırlığı, kategori dağıtımından önce uygulanır.
  const sameClass = hasInterests
    ? (a: FeedIndexItem, b: FeedIndexItem) => isPref(a) === isPref(b)
    : undefined;
  const leadEnd = endState(lead, undefined);
  const leadDone = {
    total: lead.length,
    pref: lead.filter((i) => isPref(i)).length,
  };
  const weigh = (
    list: FeedIndexItem[],
    start: RunState,
    done: { total: number; pref: number },
  ): FeedIndexItem[] =>
    hasInterests ? weightedMerge(list, isPref, share, random, maxRun, start, done) : list;
  const rest = weigh(
    shuffle(
      unseen.filter((i) => !leadIds.has(i.id)),
      random,
    ),
    leadEnd,
    leadDone,
  );

  // Öne alınan taze kartlar yerinde kalır; kategori dağıtımı sadece onlardan sonrasına uygulanır.
  const spreadRest = spreadCategories(rest, leadEnd, maxRun, sameClass);
  const head = [...lead, ...spreadRest];
  const headEnd = endState(spreadRest, leadEnd);
  const tail = spreadCategories(
    weigh(shuffle(seen, random), headEnd, { total: 0, pref: 0 }),
    headEnd,
    maxRun,
    sameClass,
  );

  return [...head, ...tail].map((i) => i.id);
}
