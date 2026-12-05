# İlk açılışta ilgi alanı seçimi — Uygulama Planı

> **Ajanlar için:** Görevler sırayla yapılır; her görev kendi testleriyle biter. Adımlar `- [ ]` ile işaretlenir.

**Amaç:** İlk açılışta atlanabilir ilgi alanı ekranı (Taslak B); seçim akış sırasını ağırlıklı olarak değiştirir; Ayarlar'daki satır aynı ekranı açar.
**Mimari:** Kategori kataloğu ve eşleştirme tek saf modülde (`src/lib/interests.ts`). Akış sırası `buildFeedOrder`'a seçim + oran verilerek ağırlıklandırılır. Seçim ve "ekran görüldü" bilgisi `onboardingStore`'da AsyncStorage ile kalıcı; girişte hesapla birleştirilir.
**Teknoloji:** Expo Router, zustand (`persist`), Supabase, Jest + Testing Library.
**Spec:** `docs/specs/interest-onboarding.md` · **Taslak:** Design kanvası "İlgi alanı seçimi — ilk açılış taslakları", tablo `B · Büyük kutucuklar`.
**Dal:** `claude/deepstash-competitor-research-racor9`.

## Genel kısıtlar
- Kategoriler (sıra, anahtar, etiket — birebir): `bilim` Bilim · `tarih` Tarih · `teknoloji` Teknoloji · `felsefe` Felsefe · `biyografi` Biyografi · `saglik` Sağlık · `sanat-kultur` Sanat & Kültür · `spor` Spor.
- `profiles.interests` anahtarları saklar (`['bilim','tarih']`). Eski değerler okunurken dönüştürülür.
- Akış oranı: `INTEREST_FEED_SHARE = 0.7` (tek sabit, `src/lib/feedOrder.ts`).
- Metinler (birebir): "Neyi merak ediyorsun?" · "Akışın seçtiğin alanlarla başlasın. İstediğin zaman Ayarlar'dan değiştirebilirsin." · "Atla" · "Başla" · "Kaydet" · "{n} alan seçildi" · "En az bir alan seç" · "İlgi alanları" · "Seçilmedi".
- Yeni paket yok. Renk, boşluk, yazı, köşe yalnız `src/theme`'den; temada karşılığı olmayan ölçü dosyasında adlı sabit olur.
- Komutlar (kökten): `npm run test:unit`, `npm run typecheck`, `npx biome check <dosyalar>`. Hepsi yeşil bitmeli (başlangıç: 42 paket / 339 test yeşil).
- Commit yerel, push yok. Mesajın son satırları:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ve `Claude-Session: https://claude.ai/code/session_01HBtHQas3LXfyD2JYGS5gRs`.
- Rapor `board/logs/<ID>.md`, ≤150 kelime.

## Gözden kaçabilecekler (testi ilgili görevde)
1. Seçim bir kategori: "aynı kategori art arda gelmez" kuralı bozulmamalı (IO-02 testi).
2. Kart `category` alanı `"🔬 BİLİM"`, `"Bilim"`, `"BILIM"`, `null` gelebilir (IO-01 testi).
3. Eski hesapta `['Saglik','Psikoloji']` kayıtlı (IO-01, IO-03 testi).
4. Giriş yapmış kullanıcı çıkış yapınca ekran yeniden çıkmamalı, seçim silinmemeli (IO-03 testi).
5. Kalıcı depo okunmadan ekran bir an görünüp kaybolmamalı: yönlendirme yalnız depo okunduktan sonra (IO-05 testi).

## Sıra
`IO-01` → `IO-02` → `IO-03` → `IO-04` → `IO-05` → Bekçi incelemesi → Atlas doğrulama.

---

### IO-01 — Kategori kataloğu ve eşleştirme (Usta, sonnet)

**Dosyalar:** Oluştur `apps/mobile/src/lib/interests.ts`, `apps/mobile/src/lib/__tests__/interests.test.ts`; değiştir `apps/mobile/README.md` (yeni bölüm "İlgi alanı kategorileri": listenin nerede olduğu, nasıl düzenleneceği).

**Üretir:**
- `type InterestKey = 'bilim' | 'tarih' | 'teknoloji' | 'felsefe' | 'biyografi' | 'saglik' | 'sanat-kultur' | 'spor'`
- `INTEREST_CATEGORIES: readonly { key: InterestKey; label: string; icon: ComponentProps<typeof Ionicons>['name'] }[]` — ikonlar: flask-outline, time-outline, laptop-outline, bulb-outline, person-outline, heart-outline, color-palette-outline, trophy-outline.
- `categoryToInterestKey(category: string | null | undefined): InterestKey | null`
- `normalizeStoredInterests(value: unknown): InterestKey[]` — katalog sırasında, tekrarsız.
- `formatInterestSummary(keys: readonly InterestKey[]): string`

- [ ] **Test yaz:**
  - `categoryToInterestKey`: `'🔬 BİLİM'`, `'Bilim'`, `'bilim'`, `'BILIM'` → `'bilim'`; `'🎨 SANAT & KÜLTÜR'`, `'Sanat ve Kültür'`, `'sanat'` → `'sanat-kultur'`; `'🌱 SAĞLIK'`, `'Saglik'` → `'saglik'`; `'Psikoloji'`, `''`, `null`, `undefined` → `null`.
  - `normalizeStoredInterests(['Saglik','Psikoloji','tarih','Tarih','bilim'])` → `['bilim','tarih','saglik']`; `normalizeStoredInterests(null)` → `[]`; `normalizeStoredInterests('x')` → `[]`.
  - `formatInterestSummary([])` → `'Seçilmedi'`; `formatInterestSummary(['tarih','bilim'])` → `'Bilim, Tarih'` (katalog sırası).
  - `INTEREST_CATEGORIES.map(c => c.label)` birebir 8 etiket (Genel kısıtlar sırası).
- [ ] Çalıştır, düştüğünü gör: `cd apps/mobile && npx jest src/lib/__tests__/interests.test.ts`
- [ ] **Uygula.** Katlama: `toLocaleLowerCase('tr-TR')`, Türkçe harfleri ASCII'ye (ı→i, ğ→g, ü→u, ş→s, ö→o, ç→c), harf/rakam dışını boşluğa, boşlukları teke. Takma adlar hattın `packages/pipeline/src/v2/steps/common.js` `CATEGORY_ALIASES` listesinin uygulamaya dair kısmı (science/doga/cografya/hayvan → bilim; sanat, kultur, sanat kultur, sanat ve kultur → sanat-kultur; vb.). Dosyanın başına Türkçe "nasıl düzenlenir" yorumu.
- [ ] Testler + typecheck + biome yeşil.
- [ ] Commit `feat(mobile): interest category catalog and matching`.

### IO-02 — Akışın seçime göre ağırlıklandırılması (Usta, sonnet)

**Dosyalar:** değiştir `apps/mobile/src/lib/feedOrder.ts`, `apps/mobile/src/lib/__tests__/feedOrder.test.ts`, `apps/mobile/src/store/feedStore.ts`, `apps/mobile/src/store/__tests__/feedStore.test.ts`.

**Kullanır:** `InterestKey`, `categoryToInterestKey` (IO-01); `useOnboardingStore.getState().selectedInterests` (bugün `string[]`; IO-03 `InterestKey[]` yapar — burada `normalizeStoredInterests` ile okunur).
**Üretir:**
- `export const INTEREST_FEED_SHARE = 0.7` (Türkçe yorumla: "seçilen alanlardan gelen kartların hedef oranı, 0–1").
- `FeedOrderOptions` yeni alanlar: `interests?: readonly InterestKey[]`, `interestShare?: number` (varsayılan `INTEREST_FEED_SHARE`).
- `feedStore` yeni eylem: `applyInterestsChange: () => Promise<void>` = `bumpFeedRotation()` + `fetchFacts({ reset: true })`.

- [ ] **Test yaz (feedOrder):**
  - `interests boşsa sıra değişmez`: aynı `items`/`seed` için `buildFeedOrder(items, opts)` ile `{...opts, interests: []}` eşit.
  - `seçilenler ağırlıklı`: 4 kategori × 25 kart, taze kart yok, `interests: ['bilim','tarih']` → ilk 40 kartın en az 24'ü bilim/tarih.
  - `art arda aynı kategori yok`: aynı veriyle, `interests: ['bilim']` → komşu iki kartın kategorisi hiç aynı değil.
  - `seçilen tükenince diğerleri sürer`: 5 bilim + 50 diğer → çıktı 55 kimliğin hepsini içerir; 5 bilim kartının hepsi ilk 15 içinde.
  - `tanınmayan kategori diğer sayılır`: `category: null` ve `'Psikoloji'` kartları çıktıda var ve tercih edilmiyor (ilk 10'da en çok 3).
  - Mevcut testler aynen geçer.
- [ ] **Test yaz (feedStore):** `computeFeedOrder` çağrısı `buildFeedOrder`'a onboarding store'daki seçimi `interests` olarak geçirir (store'u test içinde ayarla); `applyInterestsChange` `fetchFacts({reset:true})` çağırır.
- [ ] Çalıştır, düştüğünü gör.
- [ ] **Uygula.** `rest` (öne alınan tazelerden sonrası) ve `seen` kuyruğu, karıştırıldıktan sonra tercih edilen / diğer diye ayrılıp birleştirilir, sonra bugünkü `spreadCategories` uygulanır (kural orana üstün gelir):
  ```ts
  function weightedMerge(pref: FeedIndexItem[], other: FeedIndexItem[], share: number, random: () => number) {
    const out: FeedIndexItem[] = [];
    while (pref.length || other.length) {
      const takePref = pref.length > 0 && (other.length === 0 || random() < share);
      out.push((takePref ? pref : other).shift()!);
    }
    return out;
  }
  ```
  `interests` boşsa bu adım tamamen atlanır (rastgele sayı tüketilmez → regresyon testi). Öne alınan 3 taze kart bugünkü gibi kalır.
- [ ] Testler + typecheck + biome yeşil.
- [ ] Commit `feat(mobile): weight feed order by selected interests`.

### IO-03 — Seçimin saklanması ve hesapla birleşmesi (Usta, sonnet)

**Dosyalar:** değiştir `apps/mobile/src/store/onboardingStore.ts`, `apps/mobile/src/lib/userPreferences.ts`, `apps/mobile/app/_layout.tsx`; oluştur `apps/mobile/src/store/__tests__/onboardingStore.test.ts`, `apps/mobile/src/__tests__/root-layout-interests.test.tsx` (desen: `root-layout-series-merge.test.tsx`).

**Kullanır:** `InterestKey`, `normalizeStoredInterests` (IO-01); `applyInterestsChange` (IO-02).
**Üretir (onboardingStore):**
- `selectedInterests: InterestKey[]`, `hasSeenInterestPicker: boolean` (eski `hasCompletedInterestPicker` yerine), `hasHydratedInterests: boolean`, `hasResolvedAccountInterests: boolean` + `markAccountInterestsResolved()` (kalıcı değil; her açılışta `false` başlar).
- `setSelectedInterests(keys: InterestKey[])` ve `toggleInterest(key: InterestKey)` — **3 sınırı kalkar**.
- `completeInterestPicker()` → `hasSeenInterestPicker = true`.
- `hydrateInterestPicker(keys: InterestKey[])` → boş değilse seçimi yazar ve `hasSeenInterestPicker = true`; boşsa hiçbir şey değiştirmez.
- `resetOnboarding()` artık `selectedInterests` ve `hasSeenInterestPicker`'a dokunmaz (günlük hedef ve bildirim alanları sıfırlanmaya devam eder).
- Kalıcılık: zustand `persist`, AsyncStorage, ad `smartscrolling-onboarding-interests`, yalnız `selectedInterests` + `hasSeenInterestPicker`; yeniden yüklemede `normalizeStoredInterests` + `hasHydratedInterests = true` (desen: `src/store/ftueStore.ts`).

**Üretir (userPreferences):** `fetchUserPreferences(...).interests: InterestKey[]` (`normalizeStoredInterests` ile); `updateUserInterests(userId: string, interests: InterestKey[]): Promise<InterestKey[]>` — `.slice(0, 3)` kalkar.

**`_layout.tsx` birleştirme (girişte, `syncSessionSideEffects` içinde):** hesapta seçim varsa `hydrateInterestPicker(prefs.interests)`, yerelden farklıysa `applyInterestsChange()`; hesap boşsa ve yerelde seçim varsa `updateUserInterests(userId, yerel)` (hata yalnız `console.warn`). Bu adım bitince — misafirde hemen, tercihler okunamazsa da — `markAccountInterestsResolved()` çağrılır (yeni telefonda hesabında seçim olana ekranın bir an çıkmaması için).

- [ ] **Test yaz:**
  - store: 5 alan seçilebilir (sınır yok); `completeInterestPicker` → görüldü; `resetOnboarding` sonrası seçim ve görüldü bilgisi aynen; `hydrateInterestPicker([])` hiçbir şeyi değiştirmez; `hydrateInterestPicker(['tarih'])` → seçim `['tarih']`, görüldü `true`; depoda `['Saglik','Psikoloji']` varken yeniden yükleme → `['saglik']`.
  - userPreferences: `updateUserInterests` 5 anahtarı kesmeden yazar; okunan `['Saglik']` → `['saglik']`.
  - root layout: hesap `['bilim']`, yerel `['tarih']` → yerel `['bilim']` olur, `updateUserInterests` çağrılmaz; hesap `[]`, yerel `['tarih']` → `updateUserInterests(userId, ['tarih'])`; çıkışta (`session=null`) seçim ve görüldü bilgisi silinmez; misafirde ve tercih okuma hatasında `hasResolvedAccountInterests` `true` olur.
- [ ] Çalıştır, düştüğünü gör → uygula → testler + typecheck + biome yeşil. (`app/settings.tsx` derlenmeye devam etmeli; o dosyadaki değişiklik IO-05'te.)
- [ ] Commit `feat(mobile): persist interests on device and merge with account`.

### IO-04 — Seçim ekranı ve kutucuk (Fırça, sonnet)

**Dosyalar:** oluştur `apps/mobile/components/onboarding/interest-tile.tsx`, `apps/mobile/app/interests.tsx`, `apps/mobile/components/onboarding/__tests__/interest-tile.test.tsx`, `apps/mobile/src/__tests__/interests-screen.test.tsx`.

**Kullanır:** `INTEREST_CATEGORIES`, `InterestKey` (IO-01); `applyInterestsChange` (IO-02); `setSelectedInterests`, `completeInterestPicker`, `selectedInterests` (IO-03); `updateUserInterests` (IO-03); `useAuthStore` (`user`), `showDialog`.
**Üretir:** `InterestTile({ label, icon, selected, onPress, testID })`; rota `/interests`, parametre `mode?: 'settings'` (yoksa ilk açılış).

**Davranış:**
- Ekrandaki seçim yerel durumda, store'daki seçimle başlar.
- İlk açılış: sağ üstte "Atla" → `completeInterestPicker()`, `router.replace('/')`, seçim değişmez. "Başla" (0 seçimde kapalı) → `setSelectedInterests`, `completeInterestPicker()`, giriş varsa `updateUserInterests` (hata `console.warn`, kullanıcı bekletilmez), `applyInterestsChange()`, `router.replace('/')`.
- Ayarlar (`mode=settings`): solda geri oku → kaydetmeden `router.back()`; düğme "Kaydet" (0 seçimde kapalı) → aynı kayıt, giriş varsa `updateUserInterests` beklenir; hata → `showDialog({ title: 'Kaydedilemedi', message })`, ekran açık kalır; başarı → `router.back()`.
- Alt yazı: 0 → "En az bir alan seç", n → "{n} alan seçildi".

**Kontrol listesi** — `interests`, tam ekran yığın sayfası olarak (app/ altında, sekme dışı, `Screen` ile sarılı) — örnek `app/settings.tsx`, 8 adaydan 6 üye (premium, saved, settings, fact/[id], series/[slug], series/[slug]/read; auth/callback ve saved-facts yükleme/yönlendirme sayfası), 2026-12-05 okundu:
- [ ] sayfa kabı — `Screen` (kenarlar `['top','bottom']`), kök `View` `testID="interests-screen"` — `Screen` 5/6; `testID="*-screen"` 4/6
- [ ] üst bar — `TopBar`; ayarlar modunda sol `IconButton name="chevron-back" accessibilityLabel="Geri"` `testID="interests-back"`, `router.back()` — TopBar 5/6, chevron-back 4/6
- [ ] "Atla" — paylaşılan `Button variant="ghost"`, TopBar `right`, `testID="interests-skip"` — Button 5/6 (paylaşılan parça)
- [ ] başlık ve alt metin — `type.cardTitle` / `colors.text`, `type.body` / `colors.textSecondary`, kenar `space.screen` — Taslak B, değerler temadan
- [ ] kutucuklar — yeni `InterestTile`, 2 sütun, aralık `space.sm`; seçili: zemin `colors.fill`, kenar 1 `colors.text`, sağ üstte `checkmark-circle` 20; seçili değil: zemin `colors.surface`, kenar `colors.separator`, ikon/yazı `colors.textSecondary`; `radius.md`, iç boşluk `space.md`, ikon 24, yazı `type.button`; yükseklik adlı sabit `TILE_HEIGHT = 84` (temada yok); `accessibilityRole="button"` + `accessibilityState={{ selected }}`; `testID="interest-tile-<key>"` — Taslak B; erişilebilirlik deseni `components/ui/chip.tsx`
- [ ] ana düğme — paylaşılan `GradientButton` (md, tam genişlik), `disabled` 0 seçimde; `testID` `interests-start` / `interests-save` — GradientButton 3/6, projede 13 dosya
- [ ] kayıt hatası (ayarlar modu) — paylaşılan `showDialog` — 2/6 (premium, settings), paylaşılan parça
- [ ] metinler Türkçe sabit yazı (projede çeviri mekanizması yok) — Genel kısıtlar
- [ ] değer temadan; sabit sayı yok (TILE_HEIGHT dışında)
- [ ] settings'ten kopyalanmaz: `BottomSheet` alt penceresi, `INTEREST_OPTIONS`, "Giriş gerekli" uyarısı

- [ ] **Test yaz:** 8 kutucuk görünür; "Başla" başta kapalı, bir kutucuğa dokununca açık; "Başla" → `setSelectedInterests(['bilim'])`, `completeInterestPicker`, `applyInterestsChange`, `router.replace('/')`; "Atla" → `completeInterestPicker`, `setSelectedInterests` çağrılmaz; `mode=settings` → "Atla" yok, geri oku ve "Kaydet" var; ayarlar modunda kayıt hatası → `showDialog` çağrılır, `router.back` çağrılmaz. Kutucuk: seçiliyken `accessibilityState.selected === true`.
- [ ] Kontrol listesini yazmadan önce yeniden oku. Uygula. Testler + typecheck + biome yeşil.
- [ ] Commit `feat(mobile): interest picker screen with tiles`. Sayfayı kontrol için hazır bildir (kontrolü Bekçi yapar).

### IO-05 — İlk açılış yönlendirmesi, Ayarlar satırı, Maestro (Fırça, sonnet)

**Dosyalar:** değiştir `apps/mobile/app/(tabs)/_layout.tsx`, `apps/mobile/app/_layout.tsx` (yalnız `Stack.Screen`), `apps/mobile/app/settings.tsx`, `apps/mobile/src/__tests__/settings-screen.test.tsx`, `.maestro/subflows/launch.yaml`; oluştur `.maestro/interest-onboarding.yaml`.

**Kullanır:** `hasSeenInterestPicker`, `hasHydratedInterests`, `hasResolvedAccountInterests`, `selectedInterests` (IO-03); `formatInterestSummary` (IO-01); rota `/interests` (IO-04).

- Sekme düzeni: `hasHydratedInterests && hasResolvedAccountInterests && !hasSeenInterestPicker` ise `<Redirect href="/interests" />`; ikisi de hazır olmadan yönlendirme yok.
- Kök düzen: `<Stack.Screen name="interests" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />`.
- Ayarlar: `INTEREST_OPTIONS`, ilgi alanı `BottomSheet`'i ve ona ait durum/işleyiciler (`isEditingInterests`, `interestsBackup`, `openInterestEditor`, `cancelInterestEdit`, `handleSaveInterests`) silinir. "İlgi alanları" satırı giriş şartı olmadan görünür, değeri `formatInterestSummary(selectedInterests)`, dokununca `router.push({ pathname: '/interests', params: { mode: 'settings' } })`. Günlük hedef satırı bugünkü gibi yalnız girişte.
- Maestro: `launch.yaml` sonuna `- tapOn: { id: interests-skip, optional: true }`; yeni akış: `launchApp` (`clearState: true`) → `interests-screen` görünür → `interest-tile-bilim` → `interests-start` → `feed-screen` görünür.

- [ ] **Test yaz:** sekme düzeni: görüldü=false + okundu=true + hesap çözüldü=true → `/interests`'e yönlenir; okundu=false ya da hesap çözüldü=false → yönlenmez; görüldü=true → yönlenmez. Ayarlar: misafirde "İlgi alanları" satırı ve "Seçilmedi" görünür; `['bilim','tarih']` → "Bilim, Tarih"; dokununca `router.push` doğru parametreyle; `settings-interests-sheet` artık yok.
- [ ] Uygula. Testler + typecheck + biome yeşil. (Maestro bu ortamda çalışmaz; YAML elle gözden geçirilir.)
- [ ] Commit `feat(mobile): open interest picker on first launch and from settings`.

### Bekçi incelemesi (sonnet)
- Tüm dalın farkı (`git diff <IO-01 öncesi>..HEAD`), spec'e karşı.
- IO-04'ün kontrol listesiyle `app/interests.tsx` ve `interest-tile.tsx` satır satır; Ayarlar satırı spec §8'e karşı.
- "Gözden kaçabilecekler" listesindeki 5 durumun testi gerçekten var mı.
- Rapor `board/logs/IO-review.md`, bulgular önem sırasıyla.

### Atlas
- Testleri, typecheck ve biome'u kendisi çalıştırır.
- `docs/ftue_research.md` ve `docs/tasks/p1_11d_value_first_auth.md`'ye spec'e işaret eden not.
- Kullanıcıya rapor; push için onay.
