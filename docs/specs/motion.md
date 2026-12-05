# Hareket (animasyon) stili — spec taslağı

**Durum:** Ö1 onaylandı (05.12.2026, "Evet, Ö1 başlasın"); titreşim önerildiği gibi. Ö2–Ö3 sonra.
**İstek (kullanıcı):** "deepstashi incelediğimizde animasyonlar çok göze çarptı biz şuan direkt pat diye onboarding açıyoruz ve devam ediyoruz. Uygulamada bir animasyon stilimiz olsa ve nerelere eklenebilir bakar mısın?"

## Bugün ne var?
- Kütüphaneler zaten kurulu: `react-native-reanimated` 4.1, `expo-haptics`, `react-native-gesture-handler`. Yeni kütüphane gerekmiyor (Lottie yok, eklenmeyecek).
- Animasyon yalnız üç yerde var:
  - Açılış ekranı (`components/brand/animated-splash.tsx`): logo kartları açılır, 300 ms solar. "Hareketi azalt" ayarına uyar.
  - Kartın "Devamını oku" açılması (`fact-post.tsx`): 320 ms, `Easing.out(cubic)`.
  - Kartın okuma çubuğu: eski `Animated` API ile doğrusal ilerleme.
- Ortak bir süre/eğri tanımı (token) yok; her dosya kendi sayısını yazıyor.
- Titreşim (haptic) hiç kullanılmıyor.
- İlgi alanı ekranı tam ekran modal olarak "pat" diye açılıyor. Kutucuk seçince sadece renk değişiyor, "Başla" ile akışa sert geçiliyor.
- Alt sayfalar (`ui/bottom-sheet.tsx`) RN `Modal` + `slide`. Karartılmış arka plan da sayfayla birlikte aşağıdan kayıyor, ayrı solmuyor.

## Stil: "sakin ve canlı"
Kart okuma uygulaması: hareket içeriğin önüne geçmemeli. Kısa, yumuşak, amaçlı.

1. **Her hareketin bir sebebi var:** yeni ekran gelişi, seçim onayı, durum değişimi. Süs için döngü yok (açılış logosu hariç).
2. **Hızlı:** dokunuş geri bildirimi ≤150 ms, öğe girişleri 250 ms, ekran geçişleri ≤400 ms.
3. **Tek eğri ailesi:** girişler `Easing.out(Easing.cubic)` (bugünkü kart açılmasıyla aynı), çıkışlar `Easing.in(Easing.cubic)`, "pop" etkileri yay (spring).
4. **Yön:** yeni içerik aşağıdan 12–16 dp yukarı kayarak ve solarak gelir. Çıkan içerik sadece solar.
5. **Sıralı giriş (stagger):** listelerde öğe başına 40 ms, en çok 8 öğe (sonrası beklemesiz).
6. **Titreşim az ve anlamlı:** seçim = `selectionAsync`, beğen/kaydet = hafif darbe (`Light`), akışı tamamlama = `Success`. Kaydırmada titreşim yok.
7. **Hareketi azalt:** sistem ayarı açıksa kayma ve ölçek yok, sadece kısa solma (≤150 ms). Titreşim kalır.

### Token'lar (yeni dosya `src/theme/motion.ts`)
| Ad | Değer | Kullanım |
|---|---|---|
| `duration.press` | 120 ms | Basılı tutma ölçeği |
| `duration.fast` | 180 ms | İkon değişimi, buton etkin/pasif |
| `duration.base` | 250 ms | Öğe girişi, solma |
| `duration.slow` | 400 ms | Ekran geçişi, büyük panel |
| `easing.enter` / `easing.exit` | out-cubic / in-cubic | Giriş / çıkış |
| `spring.pop` | damping 12, stiffness 260 | Kalp, onay işareti |
| `spring.sheet` | damping 20, stiffness 200 | Alt sayfa |
| `stagger` | 40 ms, en çok 8 öğe | Liste girişleri |
| `offset.enter` | 16 dp | Giriş kayması |
| `scale.press` | 0.97 | Basılı kart/kutucuk |

Ortak yardımcılar (aynı klasörde): `useEnterAnimation(index)`, `usePressScale()`, `haptic.select() / .tap() / .success()`. Hepsi "hareketi azalt"a kendisi uyar.

## Nerelere? (öncelik sırasıyla)

### Ö1 — İlk açılış (ilgi alanı ekranı) — en görünür yer
- Açılış logosu solarken ilgi ekranı da solarak gelir; modal'ın alttan "pat" açılışı yerine fade (`animation: 'fade'`).
- Başlık → alt yazı → kutucuklar sırayla aşağıdan yukarı solarak gelir (stagger).
- Kutucuğa basınca 0.97'ye küçülür. Seçilince renk anında değişir (renk canlandırılmaz), onay işareti yayla "pop" yapar, `selectionAsync` titreşimi.
- "En az bir alan seç" ↔ "3 alan seçildi" yazısı solarak değişir. "Başla" butonu pasiften etkine 180 ms'de geçer.
- "Başla" ile ekran solar, `Success` titreşimi, akıştaki ilk kart aşağıdan gelir.

### Ö1 — Akış kartı
- Beğen: kalp yayla 1 → 1.25 → 1 ve renk dolar, hafif titreşim. Kaydet: yer imi aynı şekilde.
- Sor / Paylaş / Hata bildir butonlarına basılı tutma ölçeği.
- Okuma çubuğunu eski `Animated` API'den Reanimated'a taşımak (davranış aynı; sadece tutarlılık için). İsteğe bağlı.

### Ö2 — Alt sayfalar (Karta Sor, Hata bildir, kart detayı)
- Arka plan ayrı solar (0 → %60, 250 ms). Panel yayla yukarı gelir, kapanışta aşağı iner.
- Gönderim başarılı olunca kısa onay işareti "pop" + `Success` titreşimi (Hata bildir, Karta Sor).
- Klavye davranışı (FR-04 düzeltmesi) korunur.

### Ö2 — Listeler ve yükleme
- Seriler rafı, Kaydedilenler ızgarası, Ayarlar satırları: ilk açılışta sıralı giriş.
- Akış ilk yüklenirken boş ekran yerine iskelet kart, hafif nabız (opacity 0.5 ↔ 1, 1 sn).

### Ö3 — Ekran ve sekme geçişleri
- Sekme değişince içerik 180 ms solarak gelir.
- Kart detayı, seri ve ayarlar mevcut yerel "card" geçişinde kalır (zaten akıcı, dokunulmaz).

## Performans kuralları
- Sadece `transform` (kayma, ölçek) ve `opacity` canlandırılır; yükseklik/genişlik/gölge/bulanıklık canlandırılmaz (kartın açılması mevcut haliyle kalır).
- Animasyonlar Reanimated ile UI iş parçacığında çalışır; JS meşgulken de takılmaz. Yeni kütüphane yok, uygulama boyutu değişmez.
- Akışta kaydırma sırasında kartlara giriş animasyonu yok; sadece dokunuşa tepki (kalp, kaydet) var.
- Sıralı giriş en çok 8 öğe; uzun listelerde sonrası beklemesiz görünür.
- Bekçi kontrolü: düşük profilli emülatörde (Pixel 4a benzeri) "GPU işleme profili" ile akışta kare düşmesi olmamalı; hareketi azalt açıkken de denenir.

## Kapsam dışı
- Lottie / After Effects animasyonları, konfeti, maskot.
- Akış kaydırma fiziği (yerel kalsın).
- Yeni özellik (ör. çift dokunuşla beğenme). İstenirse ayrı karar.

## Uygulama planı (onaydan sonra, sıralı küçük kartlar)
1. **MO-01 Usta (sonnet):** `src/theme/motion.ts` token'ları + `haptic` ve `usePressScale` / `useEnterAnimation` yardımcıları + birim testler (hareketi azalt dalı dahil).
2. **MO-02 Fırça (sonnet):** İlgi alanı ekranı ve kutucuk (Ö1). Maestro `interest-onboarding` akışı geçmeli.
3. **MO-03 Fırça (sonnet):** Akış kartı beğen/kaydet/basma (Ö1).
4. **MO-04 Fırça (sonnet):** Alt sayfa (Ö2). Klavye ve rapor testleri geçmeli.
5. **MO-05 Fırça (sonnet):** Listeler + iskelet yükleme (Ö2), sekme solması (Ö3).
6. **Bekçi (sonnet):** Emülatörde kontrol: hareketi azalt açık/kapalı, takılma yok, Maestro 3/3.

## Açık sorular (kullanıcı)
1. Titreşim olsun mu? (Öneri: evet, az ve sadece listelenen yerlerde.)
2. Hepsi mi, yoksa önce sadece Ö1 (ilk açılış + akış kartı) mı? (Öneri: önce Ö1, cihazda bakıp beğenirsen Ö2–Ö3.)
