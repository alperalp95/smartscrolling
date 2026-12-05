# SmartScrolling Mobile App

This folder contains the Expo / React Native client for SmartScrolling.

## Current Status

Uygulamanın odağı bilgi kartı akışı. Kitap/kütüphane bölümü telif nedeniyle 2026-11-24'te kaldırıldı (spec: `docs/specs/book-removal-card-ai.md`).

Çalışan:

- Supabase'ten gelen bilgi kartı akışı (sadece `status = 'published'` kartlar)
- **Karta Sor**: kartta "Sor" butonu → hazır sorular (ücretsiz) ve serbest soru (premium). Sunucu: `supabase/functions/card-ask`; günlük hak `ai_usage` tablosunda (ücretsiz 3, premium 30 — `supabase/functions/card-ask/config.ts`)
- Yanlış AI cevabını bildirme (`ai_content_reports.fact_id`)
- Giriş (e-posta, Google, Apple), kart kaydetme, günlük seri, yerel hatırlatıcı, push token
- Premium: RevenueCat; sunucu tarafı premium bayrağı `supabase/functions/revenuecat-webhook` ile `app_metadata.premium`'a yazılır

## Tech Stack

- Expo SDK 54
- React Native 0.81
- Expo Router 6
- TypeScript
- Zustand
- Supabase

## Local Setup

1. Install dependencies from the repo root:

```bash
npm install
```

2. Start the mobile app:

```bash
cd apps/mobile
npx expo start
```

3. Optional checks:

```bash
npm run lint
cd apps/mobile
npx tsc --noEmit
```

## Important Paths

- app routes: `apps/mobile/app`
- shared mobile logic: `apps/mobile/src`
- Supabase client: `apps/mobile/src/lib/supabase.ts`
- feed store: `apps/mobile/src/store/feedStore.ts`
- feed types: `apps/mobile/src/types/index.ts`

## Paylaşım ayarları

Paylaşım kartının bağlantısı ve alt yazısı `apps/mobile/src/config/share.ts` dosyasındaki `SHARE_CONFIG` alanlarından gelir. Kod bilmeden sadece tırnak içindeki değerleri değiştirin:

- `baseUrl`: paylaşılan bağlantının başlangıcı (`<baseUrl>/fact/<kart numarası>`). Sonuna `/` koymayın.
- `displayDomain`: paylaşım görselinin altında yazan alan adı (`https://` olmadan).
- `photoTimeoutMs`: fotoğrafın yüklenmesi için beklenecek süre (milisaniye). Süre dolarsa kart fotoğrafsız, yazılı görselle paylaşılır.

Gerçek alan adı alındığında `baseUrl` ve `displayDomain` aynı alan adına çevrilmelidir (ör. `https://<yeni-alan-adı>` ve `<yeni-alan-adı>`). Bu değişiklikten sonra eski alan adıyla paylaşılmış bağlantılar çalışmayabilir; yeni bağlantılar yeni alan adını kullanır.

## İlgi alanı kategorileri
İlk açılıştaki ilgi alanı ekranının kategori listesi `src/lib/interests.ts` içindedir (`INTEREST_CATEGORIES`).
- Sıra, ekrandaki sıradır; `key` hesapta saklanan değerdir (değiştirmeyin), `label` ekranda görünen addır, `icon` Ionicons adıdır.
- Kartların kategorisinin (örn. "🔬 BİLİM", "science") hangi alana düştüğünü aynı dosyadaki `CATEGORY_ALIASES` belirler; yeni yazım eklemek için bir satır ekleyin (küçük harf, Türkçe harfsiz).
- Yeni kategori için `InterestKey` tipine, `INTEREST_CATEGORIES`'e ve gerekirse `CATEGORY_ALIASES`'e ekleme yapın; testleri çalıştırın.

## Kart hata bildirimleri

Kartın Beğen/Kaydet satırındaki kırmızı ters üçgenle gelen bildirimler Supabase → Table Editor → `fact_reports` tablosunda toplanır. `status` sütunu:

- `new`: yeni, henüz bakılmadı
- `resolved`: çözüldü
- `invalid`: geçersiz bildirim

Kartı düzelttiğinizde ilgili satırın `status` değerini elle değiştirin.

Bildirim ekranındaki metinleri ve sebepleri değiştirmek için `apps/mobile/src/lib/factReports.ts` dosyasındaki `FACT_REPORT_TEXT` ve `FACT_REPORT_REASONS` alanlarını düzenleyin. Sebebin **kimliği** (`id`) değişirse veritabanındaki kısıt da değişmelidir; bu yüzden sadece etiketi (görünen yazıyı) değiştirin.

## Maestro (uçtan uca testler)

- Kurulum: Maestro `C:\Users\<kullanıcı>\.maestro` altında durur; `JAVA_HOME` Android Studio'nun `jbr` klasörünü göstermelidir.
- Analitiği kapatmak için: `MAESTRO_CLI_NO_ANALYTICS=1`
- Misafir akışları: `npm run test:e2e:maestro`
- `interest-onboarding.yaml` uygulama verisini siler (`clearState`) ve ilk açılış ilgi alanı ekranını dener; geliştirme sürümünde sunucu adresini `subflows/dev-server.yaml` yeniden girer.
- Hesap akışları (bilgiler dosyaya yazılmaz):
  `maestro test -e MAESTRO_TEST_EMAIL=... -e MAESTRO_TEST_PASSWORD=... .maestro/card-ask-account.yaml`
- Tüm akışlar `.maestro/subflows/launch.yaml` ile açılır; geliştirme sürümünde Expo sunucu ekranını kendisi geçer. Metro farklı portta ise: `-e DEV_SERVER_URL=http://10.0.2.2:<port>`
- Maestro'nun yardımcı uygulaması takılırsa: `adb uninstall dev.mobile.maestro` ve `adb uninstall dev.mobile.maestro.test`

## Known Gaps

- beğeni durumu hâlâ yerel; kaydetme oturum varken sunucuda tutulur
- `src/types/supabase.ts` otomatik üretilmiş tipler; kitap tabloları kaldırıldıktan sonra yeniden üretilmeli
- Karta Sor yayına alınmadan önce Supabase secret'ları gerekir: `GEMINI_API_KEY`, `GROQ_API_KEY`; webhook için `REVENUECAT_WEBHOOK_SECRET`
- Premium hangi RevenueCat yetkisiyle açılır: webhook varsayılan olarak `SmartScroll Pro` (ve eski `premium`) yetkisini kabul eder. RevenueCat'te yetkinin adını değiştirirsen iki yeri birlikte güncelle: `app.json` → `extra.revenueCatEntitlementId` ve Supabase secret `REVENUECAT_ENTITLEMENT_IDS` (virgülle ayrılmış adlar, ör. `SmartScroll Pro,premium`). Adlar uyuşmazsa uygulama premium görünür ama sunucu premium kartları vermez ("Premium erişimin hazırlanıyor" geçmez).

## Related Docs

- `docs/roadmap_todo.md`
- `docs/project_action_plan.md`
- `docs/tasks/p1_00_stabilization_task_list.md`
- `docs/tasks/p1_11_auth_foundation.md`
