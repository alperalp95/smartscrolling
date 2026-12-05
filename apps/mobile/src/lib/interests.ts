// İlgi alanı kategorileri — nasıl düzenlenir:
// - Kategori eklemek/çıkarmak/sıralamak için INTEREST_CATEGORIES listesini ve InterestKey tipini değiştirin.
//   Listedeki sıra, ekrandaki sıradır. `key` saklanan değerdir (hesapta değişmez), `label` ekranda görünür.
// - Kart kategorisinin (örn. "🔬 BİLİM", "science") hangi alana düştüğünü CATEGORY_ALIASES belirler.
//   Anahtar: küçük harfli, Türkçe harfsiz, noktalamasız yazım ("sanat ve kultur"). Değer: InterestKey.
// - Hattın kategori listesi: packages/pipeline/src/v2/steps/common.js (CATEGORY_ALIASES).
import type { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

export type InterestKey =
  | 'bilim'
  | 'tarih'
  | 'teknoloji'
  | 'felsefe'
  | 'biyografi'
  | 'saglik'
  | 'sanat-kultur'
  | 'spor';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const INTEREST_CATEGORIES: readonly { key: InterestKey; label: string; icon: IconName }[] = [
  { key: 'bilim', label: 'Bilim', icon: 'flask-outline' },
  { key: 'tarih', label: 'Tarih', icon: 'time-outline' },
  { key: 'teknoloji', label: 'Teknoloji', icon: 'laptop-outline' },
  { key: 'felsefe', label: 'Felsefe', icon: 'bulb-outline' },
  { key: 'biyografi', label: 'Biyografi', icon: 'person-outline' },
  { key: 'saglik', label: 'Sağlık', icon: 'heart-outline' },
  { key: 'sanat-kultur', label: 'Sanat & Kültür', icon: 'color-palette-outline' },
  { key: 'spor', label: 'Spor', icon: 'trophy-outline' },
];

const CATEGORY_ALIASES: Record<string, InterestKey> = {
  bilim: 'bilim',
  science: 'bilim',
  nature: 'bilim',
  animal: 'bilim',
  animals: 'bilim',
  geography: 'bilim',
  doga: 'bilim',
  hayvan: 'bilim',
  cografya: 'bilim',
  tarih: 'tarih',
  history: 'tarih',
  teknoloji: 'teknoloji',
  technology: 'teknoloji',
  tech: 'teknoloji',
  felsefe: 'felsefe',
  philosophy: 'felsefe',
  biyografi: 'biyografi',
  biography: 'biyografi',
  saglik: 'saglik',
  health: 'saglik',
  sanat: 'sanat-kultur',
  kultur: 'sanat-kultur',
  'sanat kultur': 'sanat-kultur',
  'sanat ve kultur': 'sanat-kultur',
  art: 'sanat-kultur',
  culture: 'sanat-kultur',
  'art culture': 'sanat-kultur',
  'arts and culture': 'sanat-kultur',
  spor: 'spor',
  sport: 'spor',
  sports: 'spor',
};

const FOLD: Record<string, string> = {
  ı: 'i',
  ğ: 'g',
  ü: 'u',
  ş: 's',
  ö: 'o',
  ç: 'c',
};

function foldKey(s: string): string {
  return (
    s
      // toLocaleLowerCase bazı motorlarda yerel ayarı yok sayar ("İ" -> "i̇"); önce elle çevrilir.
      .replace(/[İI]/g, 'i')
      .toLowerCase()
      .replace(/[ığüşöç]/g, (ch) => FOLD[ch] ?? ch)
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
  );
}

/** Kart kategorisini ("🔬 BİLİM", "Bilim", "science") ilgi alanı anahtarına çevirir; tanınmazsa null. */
export function categoryToInterestKey(category: string | null | undefined): InterestKey | null {
  if (typeof category !== 'string') return null;
  const key = foldKey(category);
  if (!key) return null;
  return CATEGORY_ALIASES[key] ?? null;
}

/** Saklanan değeri (eski yazımlar dahil) katalog sırasında, tekrarsız anahtar listesine çevirir. */
export function normalizeStoredInterests(value: unknown): InterestKey[] {
  if (!Array.isArray(value)) return [];
  const found = new Set<InterestKey>();
  for (const item of value) {
    const key = categoryToInterestKey(typeof item === 'string' ? item : null);
    if (key) found.add(key);
  }
  return INTEREST_CATEGORIES.filter((c) => found.has(c.key)).map((c) => c.key);
}

/** "Bilim, Tarih" gibi özet; boşsa "Seçilmedi". */
export function formatInterestSummary(keys: readonly InterestKey[]): string {
  const labels = INTEREST_CATEGORIES.filter((c) => keys.includes(c.key)).map((c) => c.label);
  return labels.length ? labels.join(', ') : 'Seçilmedi';
}
