import {
  INTEREST_CATEGORIES,
  categoryToInterestKey,
  formatInterestSummary,
  normalizeStoredInterests,
} from '../interests';

describe('categoryToInterestKey', () => {
  it.each([
    ['🔬 BİLİM', 'bilim'],
    ['Bilim', 'bilim'],
    ['bilim', 'bilim'],
    ['BILIM', 'bilim'],
    ['🎨 SANAT & KÜLTÜR', 'sanat-kultur'],
    ['Sanat ve Kültür', 'sanat-kultur'],
    ['sanat', 'sanat-kultur'],
    ['🌱 SAĞLIK', 'saglik'],
    ['Saglik', 'saglik'],
  ])('%s -> %s', (input, expected) => {
    expect(categoryToInterestKey(input)).toBe(expected);
  });

  it.each(['Psikoloji', '', null, undefined])('%p -> null', (input) => {
    expect(categoryToInterestKey(input)).toBeNull();
  });
});

describe('normalizeStoredInterests', () => {
  it('eski değerleri dönüştürür, katalog sırasında, tekrarsız', () => {
    expect(normalizeStoredInterests(['Saglik', 'Psikoloji', 'tarih', 'Tarih', 'bilim'])).toEqual([
      'bilim',
      'tarih',
      'saglik',
    ]);
  });

  it('dizi olmayan değerde boş döner', () => {
    expect(normalizeStoredInterests(null)).toEqual([]);
    expect(normalizeStoredInterests('x')).toEqual([]);
  });
});

describe('formatInterestSummary', () => {
  it('boşken Seçilmedi', () => {
    expect(formatInterestSummary([])).toBe('Seçilmedi');
  });

  it('katalog sırasında etiketler', () => {
    expect(formatInterestSummary(['tarih', 'bilim'])).toBe('Bilim, Tarih');
  });
});

describe('INTEREST_CATEGORIES', () => {
  it('8 etiket birebir', () => {
    expect(INTEREST_CATEGORIES.map((c) => c.label)).toEqual([
      'Bilim',
      'Tarih',
      'Teknoloji',
      'Felsefe',
      'Biyografi',
      'Sağlık',
      'Sanat & Kültür',
      'Spor',
    ]);
  });
});

describe('categoryToInterestKey (yerel ayarı yok sayan motor)', () => {
  const original = String.prototype.toLocaleLowerCase;
  beforeEach(() => {
    String.prototype.toLocaleLowerCase = function (this: string) {
      return this.toLowerCase();
    };
  });
  afterEach(() => {
    String.prototype.toLocaleLowerCase = original;
  });

  it.each([
    ['🔬 BİLİM', 'bilim'],
    ['🌱 SAĞLIK', 'saglik'],
  ])('%s -> %s', (input, expected) => {
    expect(categoryToInterestKey(input)).toBe(expected);
  });
});
