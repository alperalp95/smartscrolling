import { type FeedIndexItem, buildFeedOrder, createSeededRandom } from '../feedOrder';
import type { InterestKey } from '../interests';

const NOW = new Date('2026-11-26T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

function daysAgo(n: number): string {
  return new Date(NOW.getTime() - n * DAY).toISOString();
}

function item(id: string, category: string | null, ageDays: number | null): FeedIndexItem {
  return {
    id,
    category,
    published_at: ageDays === null ? null : daysAgo(ageDays),
    created_at: daysAgo(30),
  };
}

function makeItems(): FeedIndexItem[] {
  const cats = ['Bilim', 'Tarih', 'Sağlık'];
  const items: FeedIndexItem[] = [];
  for (let i = 0; i < 12; i++) {
    items.push(item(`f${i}`, cats[i % 3], 20 + i));
  }
  return items;
}

describe('createSeededRandom', () => {
  it('returns the same sequence for the same seed', () => {
    const a = createSeededRandom(42);
    const b = createSeededRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('returns values in [0, 1)', () => {
    const r = createSeededRandom(7);
    for (let i = 0; i < 100; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('buildFeedOrder', () => {
  const seenIds = new Set<string>();

  it('returns [] for an empty list', () => {
    expect(buildFeedOrder([], { seenIds, seed: 1, now: NOW })).toEqual([]);
  });

  it('gives the same order for the same seed', () => {
    const items = makeItems();
    const a = buildFeedOrder(items, { seenIds, seed: 5, now: NOW });
    const b = buildFeedOrder(items, { seenIds, seed: 5, now: NOW });
    expect(a).toEqual(b);
  });

  it('gives a different order for different seeds (mostly)', () => {
    const items = makeItems();
    const base = buildFeedOrder(items, { seenIds, seed: 1, now: NOW }).join(',');
    const others = [2, 3, 4, 5, 6].map((s) =>
      buildFeedOrder(items, { seenIds, seed: s, now: NOW }).join(','),
    );
    expect(others.some((o) => o !== base)).toBe(true);
  });

  it('puts seen cards last', () => {
    const items = makeItems();
    const seen = new Set(['f0', 'f1', 'f2', 'f3']);
    const order = buildFeedOrder(items, { seenIds: seen, seed: 9, now: NOW });
    expect(order).toHaveLength(12);
    expect(new Set(order.slice(8))).toEqual(seen);
  });

  it('still returns every card when all are seen', () => {
    const items = makeItems();
    const seen = new Set(items.map((i) => i.id));
    const order = buildFeedOrder(items, { seenIds: seen, seed: 9, now: NOW });
    expect([...order].sort()).toEqual(items.map((i) => i.id).sort());
  });

  it('leads with random fresh cards (not always the same), and 8-day-old is not fresh', () => {
    const items: FeedIndexItem[] = [
      item('old8', 'A', 8),
      item('fresh5', 'B', 5),
      item('fresh1', 'C', 1),
      item('fresh3', 'D', 3),
      item('fresh0', 'E', 0.5),
      item('fresh6', 'F', 6),
      item('x1', 'G', 40),
      item('x2', 'H', 50),
    ];
    const leads = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const lead = buildFeedOrder(items, { seenIds, seed, now: NOW }).slice(0, 3);
      for (const id of lead) expect(id.startsWith('fresh')).toBe(true);
      leads.add(lead.join(','));
    }
    expect(leads.size).toBeGreaterThan(1);
  });

  it('keeps fresh lead cards on top even when they share a category', () => {
    const items: FeedIndexItem[] = [
      item('f1', 'A', 1),
      item('f2', 'A', 1),
      item('f3', 'A', 1),
      item('x1', 'B', 40),
      item('x2', 'C', 50),
      item('x3', 'A', 60),
    ];
    for (const seed of [1, 2, 3]) {
      const lead = buildFeedOrder(items, { seenIds, seed, now: NOW }).slice(0, 3);
      expect([...lead].sort()).toEqual(['f1', 'f2', 'f3']);
    }
  });

  it('falls back to created_at when published_at is missing', () => {
    const items: FeedIndexItem[] = [
      { id: 'o1', category: 'B', published_at: null, created_at: daysAgo(60) },
      { id: 'c1', category: 'A', published_at: null, created_at: daysAgo(1) },
    ];
    expect(buildFeedOrder(items, { seenIds, seed: 3, now: NOW, freshLead: 1 })[0]).toBe('c1');
  });

  it('avoids same category back to back with 3 categories x 4 cards', () => {
    const items = makeItems();
    const catOf = new Map(items.map((i) => [i.id, i.category]));
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const order = buildFeedOrder(items, { seenIds, seed, now: NOW });
      for (let i = 1; i < order.length; i++) {
        expect(catOf.get(order[i])).not.toBe(catOf.get(order[i - 1]));
      }
    }
  });

  it('does not crash with a single category', () => {
    const items = [item('a', 'Bilim', 20), item('b', 'Bilim', 21), item('c', 'Bilim', 22)];
    const order = buildFeedOrder(items, { seenIds, seed: 1, now: NOW });
    expect([...order].sort()).toEqual(['a', 'b', 'c']);
  });

  it('treats null category as its own category', () => {
    const items = [
      item('a', null, 20),
      item('b', null, 21),
      item('c', 'Bilim', 22),
      item('d', 'Bilim', 23),
    ];
    const catOf = new Map(items.map((i) => [i.id, i.category]));
    const order = buildFeedOrder(items, { seenIds, seed: 2, now: NOW });
    for (let i = 1; i < order.length; i++) {
      expect(catOf.get(order[i])).not.toBe(catOf.get(order[i - 1]));
    }
  });

  it('emits duplicate ids only once', () => {
    const items = [item('a', 'A', 20), item('a', 'A', 20), item('b', 'B', 21)];
    const order = buildFeedOrder(items, { seenIds, seed: 1, now: NOW });
    expect([...order].sort()).toEqual(['a', 'b']);
  });
});

describe('buildFeedOrder with interests', () => {
  const seenIds = new Set<string>();
  const CATS = ['Bilim', 'Tarih', 'Sağlık', 'Spor'];

  function many(perCat: number): FeedIndexItem[] {
    const out: FeedIndexItem[] = [];
    for (let i = 0; i < perCat; i++) {
      for (const c of CATS) out.push(item(`${c}-${i}`, c, 30 + i));
    }
    return out;
  }
  const catOf = (items: FeedIndexItem[]) => new Map(items.map((i) => [i.id, i.category]));

  it('interests boşsa sıra değişmez', () => {
    const items = many(25);
    const opts = { seenIds, seed: 11, now: NOW };
    expect(buildFeedOrder(items, { ...opts, interests: [] })).toEqual(buildFeedOrder(items, opts));
  });

  it('seçilenler ağırlıklı', () => {
    const items = many(25);
    const cats = catOf(items);
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const counts = seeds.map((seed) => {
      const order = buildFeedOrder(items, {
        seenIds,
        seed,
        now: NOW,
        interests: ['bilim', 'tarih'],
      });
      return order.slice(0, 40).filter((id) => cats.get(id) === 'Bilim' || cats.get(id) === 'Tarih')
        .length;
    });
    console.info('ilk 40 içinde bilim/tarih sayıları (10 tohum):', counts.join(','));
    // Tek tohumda sapma büyük (hedef ~28/40); bu yüzden 10 tohumun ortalaması ve tek tek alt sınır.
    expect(counts.reduce((a, b) => a + b, 0) / counts.length).toBeGreaterThanOrEqual(24);
    expect(counts[0]).toBeGreaterThanOrEqual(24);
    for (const n of counts) expect(n).toBeGreaterThan(40 * 0.25);
  });

  it('seçilen kategori en çok 2 art arda, diğerleri hiç art arda değil', () => {
    const items = many(25);
    const cats = catOf(items);
    for (const seed of [1, 2, 3]) {
      const order = buildFeedOrder(items, { seenIds, seed, now: NOW, interests: ['bilim'] });
      let run = 1;
      for (let i = 1; i < order.length; i++) {
        run = cats.get(order[i]) === cats.get(order[i - 1]) ? run + 1 : 1;
        const limit = cats.get(order[i]) === 'Bilim' ? 2 : 1;
        expect(run).toBeLessThanOrEqual(limit);
      }
    }
  });

  it('tek alan seçili ve taze kartların hepsi o alandan olsa da ilk 3 kartta 3lü koşu yok', () => {
    const items: FeedIndexItem[] = [
      item('t1', 'Tarih', 1),
      item('t2', 'Tarih', 1),
      item('t3', 'Tarih', 1),
      item('t4', 'Tarih', 1),
      item('o1', 'Bilim', 1),
      item('o2', 'Spor', 40),
      item('o3', 'Sağlık', 40),
      item('t5', 'Tarih', 40),
    ];
    const cats = catOf(items);
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const first3 = buildFeedOrder(items, { seenIds, seed, now: NOW, interests: ['tarih'] })
        .slice(0, 3)
        .map((id) => cats.get(id));
      expect(new Set(first3).size).toBeGreaterThan(1);
      expect(first3.filter((c) => c === 'Tarih').length).toBeGreaterThanOrEqual(2);
    }
  });

  it('seçilen alanın taze kartı yoksa baş kısım diğer tazelerle dolar', () => {
    const items: FeedIndexItem[] = [
      item('f1', 'Bilim', 1),
      item('f2', 'Spor', 2),
      item('f3', 'Sağlık', 3),
      ...Array.from({ length: 10 }, (_, i) => item(`t${i}`, 'Tarih', 40 + i)),
    ];
    for (const seed of [1, 2, 3, 4]) {
      const order = buildFeedOrder(items, { seenIds, seed, now: NOW, interests: ['tarih'] });
      expect([...order].sort()).toEqual(items.map((i) => i.id).sort());
      expect(new Set(order.slice(0, 3))).toEqual(new Set(['f1', 'f2', 'f3']));
    }
  });

  // Yayındaki gerçek dağılım (kategori, toplam, son 7 gündeki taze), 05.12.2026.
  function realDistribution(): FeedIndexItem[] {
    const DIST: [string, number, number][] = [
      ['🔬 BİLİM', 357, 45],
      ['📜 TARİH', 338, 100],
      ['🎨 SANAT & KÜLTÜR', 94, 59],
      ['💻 TEKNOLOJİ', 70, 19],
      ['👤 BİYOGRAFİ', 70, 22],
      ['🧠 FELSEFE', 43, 0],
      ['🌱 SAĞLIK', 35, 7],
      ['🏆 SPOR', 28, 11],
      ['🌍 ÇEVRE', 4, 0],
    ];
    const items: FeedIndexItem[] = [];
    for (const [cat, total, fresh] of DIST) {
      for (let i = 0; i < total; i++) {
        items.push(item(`${cat}-${i}`, cat, i < fresh ? 2 : 60));
      }
    }
    return items;
  }

  it('gerçek dağılımda seçilen alan ilk 10 kartta öne çıkar', () => {
    const items = realDistribution();
    const cats = catOf(items);
    const average = (key: 'tarih' | 'spor' | 'felsefe', label: string): number => {
      let sum = 0;
      for (let seed = 1; seed <= 100; seed++) {
        const order = buildFeedOrder(items, { seenIds, seed, now: NOW, interests: [key] });
        sum += order.slice(0, 10).filter((id) => cats.get(id)?.includes(label)).length;
      }
      return sum / 100;
    };
    const tarih = average('tarih', 'TARİH');
    const spor = average('spor', 'SPOR');
    const felsefe = average('felsefe', 'FELSEFE');
    console.info(`ilk 10 ortalama: tarih=${tarih} spor=${spor} felsefe=${felsefe}`);
    expect(tarih).toBeGreaterThanOrEqual(6);
    expect(spor).toBeGreaterThanOrEqual(6);
    // Taze felsefe kartı yok: baş kısım 3 diğer taze kartla dolar, ardından en iyi ihtimal 2+2+1 = 5.
    expect(felsefe).toBeGreaterThanOrEqual(5);
  });

  it('seçilen tükenince diğerleri sürer', () => {
    const items: FeedIndexItem[] = [];
    for (let i = 0; i < 5; i++) items.push(item(`b${i}`, 'Bilim', 30 + i));
    for (let i = 0; i < 50; i++) items.push(item(`o${i}`, CATS[1 + (i % 3)], 30 + i));
    const order = buildFeedOrder(items, { seenIds, seed: 5, now: NOW, interests: ['bilim'] });
    expect([...order].sort()).toEqual(items.map((i) => i.id).sort());
    const first15 = new Set(order.slice(0, 15));
    for (let i = 0; i < 5; i++) expect(first15.has(`b${i}`)).toBe(true);
  });

  it('tanınmayan kategori diğer sayılır', () => {
    const items: FeedIndexItem[] = [];
    for (let i = 0; i < 10; i++) items.push(item(`b${i}`, 'Bilim', 30 + i));
    for (let i = 0; i < 10; i++) items.push(item(`t${i}`, 'Tarih', 30 + i));
    for (let i = 0; i < 10; i++) items.push(item(`n${i}`, null, 30 + i));
    for (let i = 0; i < 10; i++) items.push(item(`p${i}`, 'Psikoloji', 30 + i));
    const order = buildFeedOrder(items, {
      seenIds,
      seed: 9,
      now: NOW,
      interests: ['bilim', 'tarih'],
    });
    expect(order).toHaveLength(40);
    expect(order.some((id) => id.startsWith('n'))).toBe(true);
    expect(order.some((id) => id.startsWith('p'))).toBe(true);
    const unrecognized = order.slice(0, 10).filter((id) => !/^[bt]/.test(id)).length;
    expect(unrecognized).toBeLessThanOrEqual(3);
  });

  it('performans: gerçek dağılımla bir sıra ortalama 25 ms altında kurulur', () => {
    const realItems = realDistribution();
    expect(realItems.length).toBeGreaterThan(1000);
    const sets: InterestKey[][] = [['tarih'], ['spor'], ['felsefe'], ['teknoloji', 'spor']];
    const times: string[] = [];
    let worst = 0;
    for (const interests of sets) {
      const start = Date.now();
      for (let seed = 1; seed <= 20; seed++) {
        buildFeedOrder(realItems, { seenIds, seed, now: NOW, interests });
      }
      const avg = (Date.now() - start) / 20;
      times.push(`${interests.join('+')}=${avg}ms`);
      worst = Math.max(worst, avg);
    }
    console.info(`sıra başına süre: ${times.join(' ')}`);
    expect(worst).toBeLessThan(25);
  });
});
