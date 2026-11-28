// smartscroll işaretinin ölçüleri. Tek kaynak brand-mark.json'dır (ikon betiği de onu okur);
// buradan yalnızca tipli olarak okunur. Ölçüleri JSON'da değiştirin, burada değil.
import markJson from './brand-mark.json';

export type BrandCard = { x: number; y: number; w: number; h: number; r: number; opacity: number };
export type BrandPoint = readonly [number, number];

export const brandMark = {
  // Çizim alanının kenarı (birim).
  viewBox: markJson.viewBox,
  gradient: markJson.gradient as unknown as readonly [string, string, string],
  // Arkadan öne doğru: arka kart 2, arka kart 1, ön kart.
  cards: markJson.cards as readonly BrandCard[],
  chevron: {
    points: markJson.chevron.points as unknown as readonly BrandPoint[],
    strokeWidth: markJson.chevron.strokeWidth,
  },
  // Tüm çizimi saran en küçük kutu; yazı yanında işareti kırpmak için.
  bounds: markJson.bounds,
} as const;
