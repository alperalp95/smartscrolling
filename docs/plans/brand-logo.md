# smartscroll logosu — Uygulama Planı

**Spec:** `docs/specs/brand-logo.md` · **Entegrasyon dalı:** `feat/brand-logo` (main'den).

## Genel kısıtlar
- İşaret ölçüleri tek yerde: `apps/mobile/src/theme/brand-mark.json` (kartlar, ok, opaklıklar, degrade, sınırlar). İkon betiği (BR-01) ve `src/theme/brand.ts` (BR-02) bu dosyayı okur; değiştirmek yalnız Atlas'ın işi.
- Yeni paket yok. Değerler temadan; Türkçe metin.
- Mobil: `npm run typecheck`, `npx jest --runInBand`, `npx biome check <dosyalar>`.
- Worktree: kökte `cmd /c mklink /J node_modules C:\ss\node_modules`, `apps\mobile` içinde `cmd /c mklink /J node_modules C:\ss\apps\mobile\node_modules`; bitince yalnız `cmd /c rmdir`.
- Commit `git -c core.autocrlf=false`, son satır `Co-Authored-By: Claude <model> <noreply@anthropic.com>`; push/merge yok.

## Görevler ve sıra
`BR-01 (ikon betiği) ∥ BR-02 (işaret + metinler)` → `BR-03 (açılış animasyonu)` → Bekçi → Atlas emülatör (prebuild + build).

### BR-01 — İkon görsellerini üreten betik (Usta, sonnet)
Dosyalar: `apps/mobile/scripts/brand/render-icons.mjs` (yeni), testi, `apps/mobile/assets/images/*` (üretilen), `apps/mobile/app.json`.
- Bağımlılıksız Node rasterleştirici: yuvarlak köşeli dikdörtgen + yuvarlak uçlu kırık çizgi + doğrusal degrade, kenar yumuşatma (örnekleme), PNG yazımı `node:zlib` ile.
- Üretir: `icon.png` 1024 (siyah zemin), `android-icon-foreground.png` 1024 (saydam, işaret güvenli alanda ~%60), `android-icon-background.png` 1024 (#000000), `android-icon-monochrome.png` 1024 (beyaz, opaklıklı), `splash-icon.png` 1024 (saydam), `favicon.png` 48.
- `app.json`: `name` "smartscroll", `adaptiveIcon.backgroundColor` "#000000". `slug`, paket, şema değişmez.
- Komut: `npm --workspace mobile run brand:icons` (package.json'a script).
- Testler (node:test ya da jest): boyutlar; icon.png köşesi #000000; foreground köşesi saydam; ön kart merkezinin pikseli degrade aralığında; monochrome yalnız beyaz/saydam.
- Commit `feat(mobile): generate smartscroll app icons from brand mark`.

### BR-02 — İşaret, yazı ve metinler (Fırça, sonnet)
Dosyalar: `src/theme/brand.ts` (yeni), `components/brand/brand-mark.tsx`, `components/brand/brand-wordmark.tsx` (yeni); kullanım: `components/feed/feed-top-bar.tsx`, `components/share/share-card.tsx`, `app/premium.tsx`, `components/ftue-modal.tsx`, `src/lib/factMedia.ts`; testleri.
- `BrandMark({ size })`: kartlar `LinearGradient` + `borderRadius` (ölçek = size/100), ok iki yuvarlak çubuk (±45°). SVG paketi yok.
- `BrandWordmark({ size })`: "smart" + `GradientText` "scroll".
- Spec §4 metinleri; "Devamı smartscroll'da".
- testID: `brand-mark`, `brand-wordmark`.
- Commit `feat(mobile): smartscroll brand mark and wordmark in app`.

### BR-03 — Açılış animasyonu (Fırça, sonnet)
Dosyalar: `components/brand/animated-splash.tsx` (yeni), `app/_layout.tsx`, testi.
Tüketir: BR-02 `brand.ts` ölçüleri (animasyon için katmanları ayrı çizer).
- Spec §5: sistem açılışı gizlendiği anda katman sabit işaretle başlar (sistemdeki görüntüyle aynı konum/boyut), ≤1.2 sn hareket, solarak kalkar; dokununca kapanır; `useReducedMotion` açıksa hareketsiz kısa solma. `onDone` sonrası katman ağaçtan çıkar.
- Testler: `onDone` normal yolda çağrılır; hareketi azalt yolunda animasyonsuz çağrılır; katman `testID="animated-splash"`.
- Commit `feat(mobile): animated smartscroll splash`.

### Kabul
Bekçi (sonnet) inceleme → Atlas: `npx expo prebuild --platform android --no-install` + build, emülatörde ikon/ad/animasyon/üst bar/paylaşım/Premium görüntüleri → kullanıcı onayıyla main + push.
