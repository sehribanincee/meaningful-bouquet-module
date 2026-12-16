# work/state.md — Proje Durumu

Son güncelleme: 2026-12-16 (demet sahnesi: gerçek sap görseli, yelpaze, sepet/checkout)

## Mevcut aşama

| Adım | Durum |
|------|--------|
| `CLAUDE.md` / ajanlar / tipler (A–B4) | **Tamamlandı** |
| Tıklanabilir "Kendi Buketini Daha Anlamlı Yarat" (`C1`–`C6`) | **Tamamlandı** |
| Sepete ekleme (`D2`) | **Tamamlandı** |
| Veri & önizleme hizası (bu tur, adım 1–5) | **Tamamlandı** |
| Wiki okuma / şema migration (`B5`) | **Açık — bu turda açılmadı** |
| QA checklist / checkout-PDF regresyon (`D1`, `D3`, `D4`) | **Sırada** |

**Şu an:** Önizleme demet sahnesi her sapın gerçek `image_url` görselini adedine göre yelpaze olarak çizer (en fazla 9 sap; kalan `+N sap`). `Düzenli & klasik` dar, `Doğal & dağınık` geniş açılır. Ambalaj `color_hex` ve varsa vazo `image_url` sahneye bağlıdır. `isCustomBouquet` sepet ve checkout özeti aynı küçük sahneyi kullanır. Yedek görsel URL eklenmedi. Koku / yapay-abartılı / Wiki şema boşluğu notu duruyor. Supabase ref değişmedi.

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

## Açık kalanlar

- **B5** — opsiyonel şema migration ve Wiki anlamını sapla bağlama. Onay yok; bu turda yok.
- **D1** — §4.4 checklist’in kodda ayrı QA katmanı.
- **D3** — checkout / sipariş / PDF doğrulama.
- **D4** — mevcut özel buket, Wiki/ürün ve sepet regresyonu.

## Derleme (2026-12-16)

`npm ci` sonrası `npm run build` geçti (Vite 5.4.8, ~2.5 sn). Üretim paketi oluştu. Ayrı `tsc --noEmit` bu turun dosyalarında hata göstermedi. İki eski hata duruyor: `AuthModal.tsx` (`courierId`) ve `AdminActivityLogsPage.tsx` (`campaign_toggled`). Bu tura ait değiller; Vite derlemesi onları kesmiyor.

## Sonraki tek adım

D1 checklist sertleştirme; ardından D3/D4 checkout–PDF ve mevcut özel buket regresyon kontrolü. B5 ancak ayrı onayla.
