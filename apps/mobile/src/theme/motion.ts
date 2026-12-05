// Hareket (animasyon) değerleri. Süreler milisaniye, kayma dp, ölçek çarpandır.
// Kod bilmeden ayarlamak için sadece sayıları değiştirin:
// - duration: bir hareketin ne kadar sürdüğü (küçük = daha hızlı)
// - spring: "pop" etkisinin yayı (damping yüksek = az sallanır, stiffness yüksek = hızlı)
// - stagger: listede her öğenin bir öncekinden kaç ms sonra girdiği, en çok kaç öğe beklediği
// - offset.enter: öğenin aşağıdan kaç dp kayarak geldiği
// - scale: basınca küçülme (press) ve seçilince büyüme (pop) oranı
export const motion = {
  duration: { press: 120, fast: 180, base: 250, slow: 400, reduced: 150 },
  spring: { pop: { damping: 12, stiffness: 260 }, sheet: { damping: 20, stiffness: 200 } },
  stagger: { step: 40, max: 8 },
  offset: { enter: 16 },
  scale: { press: 0.97, pop: 1.25 },
} as const;
