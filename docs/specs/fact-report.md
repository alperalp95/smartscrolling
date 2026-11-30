# Kartta hata bildir — spec

Tarih: 2026-11-30 · Durum: onay bekliyor · Tasarım: https://claude.ai/artifact/KHmPgywdk9FJ7cHv8jcdgx ("Kartta hata bildir" satırı: 1b, 2, 3)

## Neden
Kullanıcı bir kartta yanlış bilgi ya da editoryel sorun (yazım, görsel, kaynak) görünce bunu kart üzerinden bildirebilsin. Bildirimler bir listede birikir; düzeltmeyi kullanıcı (sahibi) kendisi yapar.

## Hedefler
- Kartın eylem satırında (Beğen · Sor · Paylaş · … · Kaydet) kırmızı **ters üçgen** ikonu (tasarım 1b), Kaydet'in solunda.
- İkona basınca alttan pencere (tasarım 2): başlık "Hata bildir" + kart başlığı, "Bu kartta ne yanlış?" sebep çipleri, isteğe bağlı not (≤500 harf, sayaç), Gönder.
- Gönderilince aynı pencerede "Teşekkürler!" durumu (tasarım 3), Tamam ile kapanır.
- Bildirim `fact_reports` tablosuna yazılır.

## Hedef dışı
- Otomatik kaldırma / gizleme yok. Kaç bildirim gelirse gelsin kart akışta kalır.
- Uygulama içi bildirim listesi (yönetim ekranı) yok; liste Supabase tablo ekranında görülür.
- Profildeki genel "Hata bildir" (uygulama geri bildirimi) bu işte yok; mağaza hazırlığında ayrı iş.
- Karta Sor'daki yapay zekâ cevabı raporu (`ai_content_reports`) değişmez.

## Kararlar
**Kullanıcının:**
- Yer: kart eylem satırı; ikon: kırmızı ters üçgen (1b).
- Kayıt: yeni tablo `fact_reports` (A yolu).
- Bildirim sonrası: sahibi listede görüp elle düzeltir; otomatik kalkma yok.

**Atlas'ın (itiraz edilebilir):**
- Sebepler: `wrong_information` Yanlış bilgi · `typo` Yazım / anlatım hatası · `irrelevant_image` Görsel alakasız · `wrong_source` Kaynak hatalı · `other` Diğer. Biri seçilmeden Gönder pasif.
- Misafir de bildirebilir (`user_id` boş).
- Hesabı olan kullanıcı aynı karta **bir kez**: ikinci denemede "Bu kartı zaten bildirdin." (veritabanında tekil kısıt). Misafirde sınır yok.
- İkon akış kartına **ve** kart detay ekranına (`app/fact/[id].tsx`, aynı Paylaş/Kaydet satırı) gelir. Seri okuma kartında eylem satırı olmadığı için yok.
- Hata (ağ vb.) olursa pencere açık kalır, "Gönderilemedi, tekrar dene." yazar; not silinmez.

## Veri
```sql
create table public.fact_reports (
  id uuid primary key default gen_random_uuid(),
  fact_id uuid not null references public.facts(id) on delete cascade,
  user_id uuid references public.users(id) on delete set null,
  reason text not null check (reason in ('wrong_information','typo','irrelevant_image','wrong_source','other')),
  note text check (note is null or char_length(note) <= 500),
  status text not null default 'new' check (status in ('new','resolved','invalid')),
  created_at timestamptz not null default now()
);
-- hesaplı kullanıcı aynı karta bir kez
create unique index fact_reports_user_fact_uniq on public.fact_reports (user_id, fact_id) where user_id is not null;
create index fact_reports_status_created_idx on public.fact_reports (status, created_at desc);
alter table public.fact_reports enable row level security;
-- yalnız ekleme; okuma/güncelleme/silme istemciye kapalı (sahibi panelden / service role ile bakar)
create policy "Anyone can create fact reports" on public.fact_reports
  for insert with check (user_id is null or auth.uid() = user_id);
```
- `status` değerleri tabloda İngilizce; README'de Türkçe karşılıkları: `new` yeni · `resolved` çözüldü · `invalid` geçersiz.
- Tekil kısıt ihlali (Postgres `23505`) istemcide "zaten bildirdin" olarak gösterilir.

## Yapı (inşacıya kalan ayrıntılar hariç)
- Saf iş: `src/lib/factReports.ts` → `submitFactReport({ factId, reason, note })` → `{ reported: true } | { reported: false, alreadyReported?: true, message }`; sebep listesi ve etiketleri burada.
- Arayüz: `components/fact-report-sheet.tsx` (mevcut `BottomSheet` + `Chip`, Karta Sor penceresi gibi); ikon `IconButton` ile, renk tema `colors.danger`.
- Bağlantı: `fact-post.tsx` ve `app/fact/[id].tsx` eylem satırları.
- Kullanıcıya dönük metinler ve sebep listesi tek yerde (kod bilmeyen biri düzenleyebilsin), README'de nasıl bakılacağı + `status` anlamları.

## Testler
- `submitFactReport`: başarılı ekleme; misafirde `user_id` null; `23505` → `alreadyReported`; boş/uzun not kırpma.
- Pencere: sebep seçilmeden Gönder pasif; gönderince teşekkür durumu; hata mesajı; not sayacı.
- `fact-post` ve detay ekranında ikon görünür, basınca pencere açılır.
- Migration Supabase'e uygulanır; misafir ve hesaplı ekleme, ikinci ekleme reddi, istemciden okuma reddi SQL ile denenir.
