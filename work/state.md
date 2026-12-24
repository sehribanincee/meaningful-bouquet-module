# work/state.md — Proje Durumu

Son güncelleme: 2026-12-19 (H8: kart modları + Gemini kart Edge Function, deploy yok)

## Mevcut aşama

| Adım | Durum |
|------|--------|
| `CLAUDE.md` / ajanlar / tipler (A–B4) | **Tamamlandı** |
| Tıklanabilir "Kendi Buketini Daha Anlamlı Yarat" (`C1`–`C6`) | **Tamamlandı** |
| Sepete ekleme (`D2`) | **Tamamlandı** |
| Veri & önizleme hizası (bu tur, adım 1–5) | **Tamamlandı** |
| Wiki okuma / şema migration (`B5`) | **Açık — bu turda açılmadı** |
| QA checklist / checkout-PDF regresyon (`D1`, `D3`, `D4`) | **Sırada** |

**Şu an:** Önizleme demet sahnesi her sapın gerçek `image_url` görselini adedine göre yelpaze olarak çizer (en fazla 9 sap; kalan `+N sap`). `Düzenli & klasik` dar, `Doğal & dağınık` geniş açılır. Ambalaj `color_hex` ve varsa vazo `image_url` sahneye bağlıdır. `isCustomBouquet` sepet ve checkout özeti aynı küçük sahneyi kullanır. Yedek görsel URL eklenmedi.

**Tamamlama turu (2026-12-16):** Klasik düzen kubbe (orta saplar uzun, simetrik); dağınık düzen geniş açı + uzunluk/çiçek boyu farkı. Ambalaj artık saplar önünde opak koni (bağ şeridiyle). Görsel yüklenemezse (`onError`) kırık resim yerine kesikli boş daire; vazo görseli yüklenemezse gizlenir; hiç sap yoksa “Görsel yok”. `safeImageUrl` yalnızca http(s)/kök-göreli/data:image kabul eder; `safeColorHex` #rgb → #rrggbb normalize eder. Önizlemede isim/adet listesi sahnenin yanında (sm+), toplam sap, “Sahnede N sap çizildi, M sap daha var”, ambalaj/vazo adı. Koku / yapay-abartılı / Wiki şema boşluğu notu duruyor. Supabase ref değişmedi.

## Bu turda yapılanlar

| Adım | Ne değişti |
|------|------------|
| 1 | `loadMeaningfulInventory` `{ bundle, error }` döndürüyor. Sorgu hatası boş stoktan ayrı. Filtreler aynı: sap `is_active` + `stock > 0`, ambalaj/vazo `is_active`. |
| 2 | Önizleme sapında gerçek `imageUrl` (`null` olabilir), `quantity`, `unitPrice`. Yedek görsel URL yok. `arrangement` pakete yazılıyor. |
| 3 | `buildCartProductFromPreview`: 0 fiyatlı vazo `customBouquetDetails.vase` alanına yazılmıyor. Görsel yalnızca dolu `imageUrl`. Boş görselde `CartPage` “Görsel yok” kutusu. |
| 4 | `Düzenli & klasik` / `Doğal & dağınık` önizleme düzeni. Niyet veya ambalaj/vazo değişince fiyat ve seçili SKU yeniden hesaplanıyor. |
| 5 | Eksik metadata uydurulmadan raporlanıyor (aşağıdaki şema notu). |

Dokunulan dosyalar: `src/services/meaningfulBouquetService.ts`, `src/types.ts`, `src/components/MeaningfulBouquetDrawer.tsx`, `src/pages/CartPage.tsx` (yalnızca boş görsel kutusu).

## Şema notu (kilit — B5 kapalı)

Mevcut `stem_flowers` / akış şemasında şu alanlar **yok**. Eşleştirme bunları tahmin etmez, SKU elemesine katmaz:

| Sinyal | Nerede duruyor | Bu tur |
|--------|----------------|--------|
| Koku tercihi | Kullanıcı niyeti (`taste.scent`) | `unavailableSchemaFields: 'scent'`. Kolon yok. |
| “Çok yapay/abartılı sevmez” | Kaçınma chip’i | `unavailableSchemaFields: 'artificialAvoidance'`. Kolon yok. |
| Wiki anlamı | `wiki_entries` + `product_wiki_entries` ürün kartına bağlı; sap kaydına değil | `unavailableSchemaFields: 'wikiMeaning'`. `supabaseData` okunmadı. Anlam satırı (`meaningHint`) şablon notudur, Wiki metni değildir. |

`B5` (Supabase şema migration) **açılmadı**. Yeni kolon, Wiki join veya uydurma koku/yapaylık etiketi yok. Notlar `InventoryMatchResult.schemaGaps` ve önizleme `match.notes` içinde kullanıcıya görünür.

Kırmızı ve koyu ton kaçınması çiçek adı/kategori metninden okunmaya devam eder; bu metin mevcut şemada var.

## Kilitli kurallar (hatırlatma)

- Yalnızca `is_active` + stoklu gerçek SKU; hayali çiçek yok.
- Min. 3 sap; fiyat = çiçek + ambalaj + vazo.
- Gizli varsayım yok → şeffaf tahmin + onay/reddet veya net soru.
- Sepet: `isCustomBouquet: true`, `customBouquetDetails` (runtime uyumlu + `meaningfulContext`).
- Görsel yoksa boş dizi / `null`; Unsplash veya sahte URL yok.

## Multimodal AI buket görseli (H7, 2026-12-16)

- Kullanıcı “Buketi Yapay Zeka ile Görselleştir” butonuna basınca prompt yalnızca önizlemedeki gerçek kalemlerden kurulur. Sağlayıcı sırası (ücretsiz öncelikli): `generate-bouquet-image` Edge Function → Cloudflare Workers AI FLUX-1-schnell → Gemini; ikisi de olmazsa tarayıcıdan Pollinations (anahtarsız, 1 görsel/45 sn/IP, yoğunlukta 503 → 10 sn sonra 1 tekrar) ve görsel Edge Function ile bucket'a kaydedilir.
- Başarılı URL `customBouquetDetails.aiGeneratedImageUrl` ve `images[0]` alanlarına yazılır; sepet/checkout bunu tercih eder, yoksa demet sahnesi.
- `BouquetThumb` kapsamı genişletildi: sepet, checkout özeti, sipariş başarı (`OrderSuccessPage`) ve sipariş geçmişi (`OrdersPage`) özel buket satırlarında aynı küçük görseli kullanır; `images[0]`/boş görselde kırık resim yerine sahne veya “Görsel yok” fallback.
- Görsel “temsili” olarak etiketlenir; envanter/fiyat kaynağı değildir.
- Hata veya deploy/secret yoksa: “Aranjman listesi hazırlandı, görsel oluşturulamadı” uyarısı, sepet akışı devam eder.
- Deploy edildi (`ftsmqcgzpzjcebrdhysw`). Pollinations → bucket kaydı uçtan uca doğrulandı. Gemini ücretsiz katmanda görsel kotası 0 (429); son testte anahtar 401 UNAUTHENTICATED döndü. Cloudflare için `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` secret'ları henüz tanımlı değil → prompt modu şu an her zaman 502 dönüp Pollinations yedeğine düşer (tasarım gereği).
- **Pollinations sağlamlaştırma (2026-12-16):** fetch hata verse bile (ağ/CORS/timeout/429–503) doğrudan Pollinations URL'i döndürülür; `<img>` CORS istemediği için görsel yine denenir, yüklenemezse `onError` temiz hataya düşer. Bucket kaydı yalnızca fetch başarılıysa yapılır. `console.warn` ile gerçek neden loglanır.
- **Prompt sadeleştirme (2026-12-16):** `buildBouquetImagePrompt` artık kısa ve abartısız — tür + adet + düzen + ambalaj + vazo + "clean plain studio background, no people, no text, no extra props". Boş/test/anonim sap adları (`test`, `deneme`, `yok`, `-` vb.) prompt'a girmez; hepsi elenirse `mixed fresh cut flowers` yazılır. AI görsel alt yazısı kısaltıldı.
- **Prompt çeviri katmanı (2026-12-16):** Türkçe çiçek/renk/ambalaj/vazo adları prompt için İngilizceye çevrilir (`translateNameForImagePrompt`, `PROMPT_DICT`); `Beyaz Gül` → `white roses`. Ambalaj `color_hex` artık hex olarak değil `englishColorNameFromHex` ile yaklaşık renk adı olarak gider (`#f8c8dc` → `soft pink`); çeviride renk zaten varsa tekrar eklenmez. Ambalaj/vazo değişimi `bouquetVisualKey` üzerinden görseli bayat sayar → sahne + "Görseli güncelle" (otomatik yeniden üretim yok, kasıtlı). Sahne tarifi "product catalog still-life photo, bouquet only" olarak açılıyor; `no people/no hands/no human figure` negatifleri prompt'un başına ve sonuna iki kez yazılıyor (erken tokenlar daha etkili). "hand bouquet" ifadesi kaldırıldı. Prompt en sade haliyle: `A flower bouquet: <adet> <renk> <çiçek>…` (kategori parantezi yok) + düzen + tek taşıyıcı (vazo varsa `in a … vase`, ambalaj sadece `stems tied with a ribbon`; vazo yoksa `wrapped in … paper … strictly no vase, no glass, no ceramic pot`) + `plain white background, studio product photo, single bouquet centered, no people, no hands, no text`. Sözlüğe `cipso→baby's breath`, `mat→matte`, `lüks→luxury`, `saten→satin`, `hasır→wicker` eklendi; `baby's breath` gibi sayılamayan isimler çoğullanmaz. Adet doğruluğu için: prompt'ta filtrelenmiş sapların gerçek toplamı `${clusterTotal} stems total, no additional flowers` olarak yazılır; Pollinations URL'ine `enhance=false` eklendi (LLM'in prompt'u yeniden yazıp adet/renk tarifini bozması engellenir — doğrulandı); 402/429/503'te `Retry-After` header'ı okunur, yoksa 30 sn beklenir (ücretsiz katman ~1 görsel/45 sn/IP).

## Açık kalanlar

- **B5** — opsiyonel şema migration ve Wiki anlamını sapla bağlama. Onay yok; bu turda yok.
- **D1** — §4.4 checklist’in kodda ayrı QA katmanı.
- **D3** — checkout / sipariş / PDF doğrulama.
- **D4** — mevcut özel buket, Wiki/ürün ve sepet regresyonu.

## Derleme (2026-12-16)

`npm ci` sonrası `npm run build` geçti (Vite 5.4.8, ~2.5 sn). Üretim paketi oluştu. `tsc --noEmit` temiz (önceki turdaki `AuthModal`/`AdminActivityLogsPage` hataları bu ağaçta görünmüyor).

## Kart modu ve Gemini metin ucu (H8, 2026-12-19)

- Önizlemede **Ben Yazayım** / **AI Yazsın**. Ton ve ilişki mevcut sihirbaz cevaplarından okunur.
- Çiçek, adet, renk, ambalaj veya vazo değişince kart metni yeniden yazılmaz. AI metni yalnızca boş kartla AI moduna geçince veya Daha kısa / Daha duygusal / Tekrar üret ile gelir.
- Gemini çağrısı `supabase/functions/generate-greeting-card`. Secret `GEMINI_API_KEY`, model `GEMINI_TEXT_MODEL` (varsayılan `gemini-2.5-flash`). İstemcide anahtar yok. Hata olursa yerel taslak ve görünür not.
- Bu turda deploy yapılmadı. Sepet sözleşmesi aynı: `cardNote` / `customBouquetDetails`.

## Sonraki tek adım

D1 checklist sertleştirme; ardından D3/D4 checkout–PDF ve mevcut özel buket regresyon kontrolü. B5 ancak ayrı onayla. `generate-greeting-card` deploy’u ayrıca istenir.

## AI Halüsinasyon Denetimi & QA Raporu (Alp, 2026-12-20)

- `.claude/agents/ai-audit-qa-agent.md` eklendi: AI halüsinasyon engeli (hayali envanter, hayali metadata, hayali kişisel detay ve gizli varsayım yasağı), Gemini kart fallback/ton/kilit denetimi, AI buket görseli bayatlık/prompt denetimi ve API anahtarı güvenlik kontrolleri.
- `work/qa-report.md` eklendi: QA-01..QA-12 edge-case, bütçe/kaçınma/renk/kart tonu ve sepet/checkout/kupon/kampanya/kargo hesaplama bulguları belgelendi.
## Son Checkpoint (2026-12-23)

- **Commit / Branch:** `af78771` (`meaningful/main`)
- **Durum:** Duygusal kart havuzu, moddan bağımsız kart aksiyon butonları, runtime payload doğrulayıcıları (`parseGreetingCardPayload`, `parseBouquetImagePayload`), deterministik sepet anahtarı (`buildCartIdempotencyKey`) ve `npm run build` doğrulaması tamamlandı.
- **Kurtarma adımı:** Kesinti sonrası `work/state.md` ve `work/handoffs.md` okunarak `preview` adımından devam edilir; yalnızca envanter veya niyet değişirse kürasyon yeniden çalıştırılır.
