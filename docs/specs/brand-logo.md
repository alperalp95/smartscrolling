# Spec — smartscroll logosu: uygulama ikonu, uygulama içi işaret, açılış animasyonu

**Durum:** Tasarım seçildi (kullanıcı, 2026-11-28: "A2 Basamak", animasyon "Uygun, ilerle") · **Yazan:** Atlas (PO)
**Taslak:** Design kanvası "smartscroll logo" — tablolar `A2 · Basamak`, `Açılış animasyonu`

## 1. Neden
- Uygulama ikonu hâlâ Expo'nun varsayılan ikonu; uygulama içinde marka yalnızca düz "SmartScrolling" yazısı.
- Uygulamanın adı **smartscroll** oluyor.

## 2. İşaret (A2 · Basamak)
- 100×100 birimlik çizim, tek kaynak (ikon üretimi ve uygulama içi bileşen aynı ölçüleri kullanır):
  - Arka kart 2: x38 y9, 46×60, köşe 10, opaklık 0.22
  - Arka kart 1: x28 y17, 48×64, köşe 10, opaklık 0.45
  - Ön kart: x17 y26, 52×66, köşe 11, opaklık 1
  - Ok (yukarı): (31,65) → (43,53) → (55,65), çizgi 7, uçlar ve köşe yuvarlak, beyaz
  - Kart dolgusu: `colors.brandGradient` (#FF7A45 → #FF3D7F → #8B5CF6), sol üstten sağ alta, her kart kendi kutusunda.
- Yazı: **smartscroll**, Inter ExtraBold, harf aralığı −%3; "smart" beyaz, "scroll" marka degradesi.

## 3. Uygulama ikonu (koyu zemin)
- iOS / genel `icon.png` 1024: siyah zemin (#000000), işaret ortada.
- Android uyarlanabilir: arka plan düz #000000; ön plan saydam, işaret güvenli alan içinde (çapın ~%60'ı); tek renk (temalı ikon) için beyaz işaret, arka kartlar opaklıkla.
- `splash-icon.png`: saydam zeminde işaret; açılış zemini #000000 (bugünkü gibi).
- `favicon.png` 48 px.
- Görseller elle değil, depodaki bir betikle işaretin ölçülerinden üretilir (yeni paket yok).

## 4. Uygulama içi
- Akış üst barı: "SmartScrolling" yazısı yerine işaret (~24 px) + yazı; sağdaki seri alevi aynen kalır.
- Paylaşım görseli: üstteki yazı → küçük işaret + "smartscroll"; düğme "Devamı smartscroll'da".
- Premium ekranı başlığı: işaret + "smartscroll Premium".
- İlk açılış (FTUE) metni ve görsel yedek metni (`factMedia` eyebrow): "smartscroll".

## 5. Açılış animasyonu
- Sistem açılış ekranı sabit işareti gösterir (hareket edemez). Uygulama hazır olunca üstüne aynı yerde aynı işaret gelir, böylece geçiş görünmez.
- Hareket (~1 sn): arka kartlar ön kartın arkasına toplanıp çapraz yukarı yeniden dizilir (kaydırma hissi), ok hafifçe yukarı zıplar, altında "smartscroll" yazısı belirir, sonra katman solup akış açılır.
- Uygulamanın açılışını **geciktirmez**: animasyon yalnız hazır olduktan sonra oynar, toplam ≤1.2 sn, dokununca hemen kapanır.
- Telefonda "hareketi azalt" açıksa animasyon oynamaz, sabit işaret kısa bir solmayla kapanır.
- Yeni paket yok: `react-native-reanimated` ve `expo-linear-gradient` zaten var.

## 6. İsim değişikliği kapsamı
- Değişir: kullanıcıya görünen metinler (§4) ve telefonda ikonun altındaki ad (`app.json` `name` → "smartscroll").
- Değişmez (bilerek): `slug`, paket/bundle kimliği `com.smartscrolling.mobile`, `smartscrolling://` bağlantı şeması, kod içi adlar, AsyncStorage anahtarları. Bunları değiştirmek kurulu uygulamayı, bağlantıları ve kayıtlı ilerlemeyi bozar.
- Paylaşım alan adı (`SHARE_CONFIG`) alan adı alınınca değişir → çıkış öncesi listesinde.

## 7. Kapsam dışı
- Mağaza görselleri, web sitesi, sosyal medya profilleri.
- Alan adı satın alma.

## 8. Kabul
- Birim: ikon betiği doğru boyut ve kritik pikselleri üretir (koyu köşe, saydam köşe, ön kart rengi); işaret/yazı bileşenleri; açılış katmanı normal ve "hareketi azalt" yolunda kapanır.
- Emülatör: ana ekranda yeni ikon ve "smartscroll" adı, açılış animasyonu, akış üst barı, paylaşım görseli, Premium başlığı görüntüleri.
- typecheck, lint, test:unit geçer.
- Not: ikon ve uygulama adı OTA ile gitmez, yeni build gerekir.
