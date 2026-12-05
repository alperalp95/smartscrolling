# Spec — İlk açılışta ilgi alanı seçimi ve akışın seçime göre sıralanması

**Durum:** Taslak, onay bekliyor (sorular cevaplandı, 2026-12-05) · **Yazan:** Atlas (PO)
**Taslak ekran:** Design kanvası "İlgi alanı seçimi — ilk açılış taslakları", tablo `B · Büyük kutucuklar` (kullanıcı seçti, 2026-12-05) ve `Ayarlar: değiştirme yeri`.

## 1. Neden
- Kullanıcı akışı ilk karttan kendi ilgi alanına göre görsün (Deepstash araştırmasından çıkan ders).
- Bugün seçim yalnız Ayarlar'da, giriş zorunlu, en çok 3 alan; liste gerçek kategorilerle uyuşmuyor ("Psikoloji", "Saglik"; Biyografi, Sanat & Kültür, Spor yok). Seçim akış sırasını **hiç etkilemiyor** (`feedOrder.ts` ilgi alanı kullanmıyor).

## 2. Hedefler / hedef olmayanlar
- **Hedef:** İlk açılışta, akıştan önce tam ekran seçim; seçim akışı değiştirir; Ayarlar'dan aynı ekranla değiştirilebilir.
- **Hedef değil:** Günlük hedef ve bildirim sorularını bu ekrana taşımak (Ayarlar'da oldukları gibi kalır). Kart başına kişisel öneri / makine öğrenmesi.
- **Olmaması gereken:** Seçim yapmayan kullanıcının takılması (ekran atlanabilir). Akışın tek kategoriye kilitlenip kartların çabuk tükenmesi.

## 3. Karar değişikliği
- `docs/ftue_research.md` ve `docs/tasks/p1_11d_value_first_auth.md` "ilgi alanını giriş sonrası sor" diyordu. Kullanıcı kararıyla (2026-12-05) ilk açılışa alınıyor; **atlanabilir** kalıyor. O iki belgeye bu spec'e işaret eden bir not düşülür.

## 4. Ekran (Taslak B)
- Tam ekran, sekmelerin önünde; yalnız ilk açılışta, bir kez (ekran ya "Başla" ya "Atla" ile kapanınca bir daha çıkmaz).
- Sağ üst: "Atla" (`Button` ghost). Başlık "Neyi merak ediyorsun?" (`type.cardTitle`), alt metin "Akışın seçtiğin alanlarla başlasın. İstediğin zaman Ayarlar'dan değiştirebilirsin." (`type.body`, `textSecondary`).
- 2 sütun × 4 satır kutucuk; her biri ikon + ad. Seçili: zemin `fill`, beyaz kenar, sağ üstte onay işareti. Seçili değil: zemin `surface`, kenar `separator`, yazı/ikon `textSecondary`. Değerler yalnız temadan (`colors`, `space`, `radius`, `type`).
- **Yeni bileşen:** `components/onboarding/interest-tile.tsx` (kutucuk). Kullanıcı B'yi seçerken yeni bileşen gerektiği söylendi.
- Alt: "N alan seçildi" (`type.caption`) + `GradientButton` "Başla". En az 1 seçimde etkin; üst sınır yok.
- İkonlar Ionicons'tan (uygulamanın ikon seti); kategori → ikon eşlemesi tek yerde, düzenlenebilir.

## 5. Kategoriler
- Liste içerik hattının sabit 8 kategorisi: Bilim, Tarih, Teknoloji, Felsefe, Biyografi, Sağlık, Sanat & Kültür, Spor (`packages/pipeline/src/v2/steps/common.js` `CATEGORIES`).
- Uygulamada tek bir dosyada tutulur (ad, ikon, eşleşme anahtarı); kod bilmeyen biri düzenleyebilir, README'de anlatılır.
- Kartın `category` alanıyla eşleşme, Türkçe harf ve emoji farkı gözetmeden yapılır (hattın `normalizeCategory` mantığı gibi: "🔬 BİLİM", "Bilim", "bilim" aynı).
- Eski kayıtlı değerler: "Saglik" → Sağlık; "Psikoloji" ve tanınmayan değerler atılır.

## 6. Saklama
- Seçim önce telefonda saklanır (giriş gerekmez). Giriş yapılınca `profiles.interests`'e yazılır; hesapta kayıt varsa hesaptaki geçerlidir.
- `updateUserInterests` içindeki "en çok 3" kesmesi kaldırılır.
- "Atla" da kalıcıdır: ekran bir daha çıkmaz, seçim boş kalır.
- "Ekran görüldü" bilgisi telefonda kalıcı saklanır (uygulama kapanınca kaybolmaz); çıkış yapma ya da hesap değiştirme onu sıfırlamaz. *(Atlas kararı)*
- Yeni telefonda giriş yapmış ve hesabında seçim olan kullanıcıya ekran çıkmaz. *(Atlas kararı)*
- Girişte birleştirme: hesapta boş olmayan bir seçim varsa o geçerlidir, telefondaki seçim bırakılır; hesaptaki seçim boşsa (ya da hiç yoksa) telefondaki seçim hesaba yazılır. *(Atlas kararı)*
- Mevcut kullanıcılar (güncellemeden önce kurmuş olanlar): güncellemeden sonraki ilk açılışta ekranı **bir kez** görür; hesabında zaten seçim olana çıkmaz. *(Kullanıcı kararı, 2026-12-05)*

## 7. Akış sırası
- Seçim boşsa akış bugünkü gibi.
- Seçim varsa: seçilen kategorilerden kartlar ağırlıklı (hedef ~%70), diğerleri arada (~%30). Oran tek bir sabitte, düzenlenebilir.
- Bugünkü kurallar korunur: taze kartlar öne, aynı kategori arka arkaya gelmez, görülen kartlar sona.
- "Aynı kategori arka arkaya gelmez" kuralı orana üstün gelir; oran elden geldiğince tutturulur (ör. tek kategori seçildiyse en fazla yarı yarıya). *(Atlas kararı)*
- Kategorisi boş ya da tanınmayan kartlar "diğer" grubunda sayılır. *(Atlas kararı)*
- Seçilen kategorilerde kart biterse akış diğer kategorilerle sürer (boş ekran yok).
- Seçim değişince akış yeniden sıralanır.

## 8. Ayarlar
- Eski alt pencere (`settings-interests-sheet`) ve `INTEREST_OPTIONS` kaldırılır.
- "İlgi alanları" satırı giriş yapmamış kullanıcıya da görünür; değer olarak seçilenler ("Bilim, Tarih" ya da "Seçilmedi").
- Satır aynı seçim ekranını açar; farkları: "Atla" yerine geri oku, düğme "Kaydet".

## 9. Yaklaşımlar (değerlendirilen)
- **Ekran tasarımı:** A çipler (yeni bileşen yok), **B kutucuklar (seçildi: daha görsel, dokunması kolay)**, C liste (form gibi).
- **Ayarlar:** satır kaldırılsın / **satır kalsın, aynı ekranı açsın (seçildi: kullanıcı sonradan değiştirebilsin)**.
- **Akış:** yalnız seçilenler (çabuk tükenir) / önce seçilenlerin hepsi sonra diğerleri (yüzlerce kart tek konu) / **ağırlıklı karışım (Atlas kararı: keşif sürer, tükenmez)**.

## 10. Testler
- Birim: kategori eşleşmesi (emoji/harf), eski değer dönüşümü, ağırlıklı sıralama (oran, tükenme, boş seçim = bugünkü sıra, kategori dağıtma korunuyor).
- Ekran: ilk açılışta çıkar, "Atla"/"Başla" sonrası bir daha çıkmaz; 0 seçimde "Başla" kapalı.
- Maestro: misafir ilk açılış akışı (seçim ekranı → akış). Mevcut akışlar ilk açılış ekranını geçecek şekilde güncellenir.

## 11. Yapana bırakılanlar
- Ekranın yönlendirme biçimi (ayrı sayfa ya da kök düzende yönlendirme), sıralama algoritmasının iç yapısı, ikonların hangi Ionicons adları olduğu.
