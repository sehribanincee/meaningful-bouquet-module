# work/handoffs.md — Devir Notları

Her el değiştirmede: **Kimden → Kime**, **Ne teslim edildi**, **Kısıtlar**, **Sorumlu sahip**.

---

## H1 — İlk analiz → `CLAUDE.md`

| Alan | İçerik |
|------|--------|
| **Kimden** | Keşif / repo incelemesi (dosya değiştirmeden) |
| **Kime** | Bağlayıcı kural seti (`CLAUDE.md`) |
| **Teslim** | Supabase ref `ftsmqcgzpzjcebrdhysw`; özel buket / Wiki / `useCart` özeti |
| **Sahip** | Main Agent — `CLAUDE.md` |

**Durum:** Tamamlandı.

---

## H2 — `CLAUDE.md` → `work/` iskeleti (+ kural senkronu)

| Alan | İçerik |
|------|--------|
| **Kimden** | `CLAUDE.md` |
| **Kime** | `work/state.md`, `tasks.md`, `handoffs.md` |
| **Teslim** | Dinamik soru, şeffaf AI tahmin, gerçek envanter; A1/A2 `[DONE]` |
| **Sahip** | Main Agent — `work/` |

**Durum:** Tamamlandı.

---

## H3 — `work/` → `.claude/agents/`

| Alan | İçerik |
|------|--------|
| **Kimden** | `work/` (state + tasks + handoffs) |
| **Kime** | `.claude/agents/` |
| **Teslim** | 5 ajan dosyası (onaylı): `orchestrator-agent`, `bouquet-curation-agent`, `greeting-card-agent`, `data-integration-agent`, `verification-qa-agent` — her birinde Sorumluluklar / Sınırlar / Çapraz Alan |
| **Önkoşul** | H2; A2 `[DONE]` |
| **Kısıt** | Alt ajanlar alan dışına izinsiz girmez; hayali envanter yok; gizli varsayım yasak; sepet/checkout tek başına alt ajan kararı değil |
| **Sahip** | Main Agent (`orchestrator-agent`); alt ajanlar atanmış görevde |
| **Görev** | A3 `[DONE]` |

**Durum:** **Tamamlandı** (ajanlar oluşturuldu ve onaylandı).

---

## H4 — Ajan tanımları → veri/tip uyumu + tıklanabilir akış uygulaması

| Alan | İçerik |
|------|--------|
| **Kimden** | `.claude/agents/` + `work/tasks.md` (B → C → D) |
| **Kime** | (1) Veri/tip uyumu **B1–B3** (ve B4 sepet DTO), (2) Tıklanabilir akış **C1–C6**, (3) Doğrulama/sepet **D*** |
| **Beklenen teslim — faz 1 (B)** | Niyet/tahmin tipleri; gerçek envanter eşleştirme sözleşmesi; anlam/renk/mevsim metadata kararı; `customBouquetDetails` geriye uyumlu genişleme — mevcut `types.ts` / `customBouquetService` / `useCart` kırılmadan |
| **Beklenen teslim — faz 2 (C)** | Dinamik chip soru motoru; şeffaf AI tahmin UX; gerçek envanter önerisi; simülasyon; tebrik kartı aksiyonları; `HomePage` “Kendi Hikayenin Çiçeğini Yarat / Buketini Tasarla” + `CustomBouquetPage` (`#/tasarla`) konumuna uyum |
| **Beklenen teslim — faz 3 (D)** | §4.4 checklist; buket+kart sepete; checkout/PDF görünürlüğü; regresyon |
| **Önkoşul** | H3 tamam; A3 `[DONE]`; kod yazımından önce mevcut yapı okundu |
| **Kısıt** | Hayali SKU yok; Supabase ref sabit. Kod yazımı bu devir kapanırken H5’e taşındı. |
| **Sahip** | `orchestrator-agent` orkestre eder; B → `data-integration-agent` + `bouquet-curation-agent`; C → orchestrator + curation + greeting-card; D → `verification-qa-agent` + data-integration |
| **Görev kapısı** | B1–B4, C1–C6, D2 `[DONE]`. Kapı D1 / D3 / D4 ve opsiyonel B5’e geçti. |

**Durum:** **Kapatıldı** (2026-12-16). B–C ve sepete yazım (D2) indi. Doğrulama ve B5 aşağıdaki H5’te açık.

---

## H5 — Veri & önizleme hizası → QA (D1 / D3 / D4)

| Alan | İçerik |
|------|--------|
| **Kimden** | `data-integration-agent` kapsamı (orkestratör uyguladı) |
| **Kime** | `verification-qa-agent` (D1, D3, D4). B5 hâlâ kapalı. |
| **Tarih** | 2026-12-16 |
| **Teslim** | Adım 1–5: yükleme hatası ayrımı; gerçek görsel/fiyat/yerleşim önizlemesi; 0 fiyatlı vazo sepete yazılmıyor; boş görselde “Görsel yok”; koku / yapay-abartılı / Wiki anlamı için şema boşluğu notu |
| **Dosyalar** | `meaningfulBouquetService.ts`, `types.ts` (`StemFlowerMatchHints.unavailableSchemaFields`, `InventoryMatchResult.schemaGaps`), `MeaningfulBouquetDrawer.tsx`, `CartPage.tsx` (yalnızca boş görsel kutusu) |
| **Şema notu** | `stem_flowers` ve mevcut akışta koku, “Çok yapay/abartılı sevmez” ve Wiki anlamı alanı yok. Wiki (`supabaseData` / `wiki_entries`) okunmadı. B5 migration açılmadı. `meaningHint` şablon cümledir. |
| **Kısıt** | Kart metni, soru UX’i, `GardenSimulationPage`, `CustomBouquetPage` ve `customBouquetService` imzaları bu turda değiştirilmedi. Hayali SKU ve yedek görsel URL yok. Supabase ref `ftsmqcgzpzjcebrdhysw`. |
| **Açık** | **B5** (opsiyonel, onaysız), **D1**, **D3**, **D4** |
| **Sahip** | Main Agent. Sıradaki iş QA; B5 ancak ayrıca onaylanırsa `data-integration-agent`. |
| **Görev** | Bu turun 1–6 adımı teslim. Derleme sonucu sohbet raporunda. |

**Durum:** **Teslim edildi / QA bekliyor.** B5 bu devirle açılmaz.

---

## H6 — Demet sahnesi (önizleme + sepet/checkout)

| Alan | İçerik |
|------|--------|
| **Kimden** | Main Agent, `sim-data-integration` dalı (yarım kalan envanter hizası üzerine) |
| **Kime** | Aynı dal; QA (D1 / D3 / D4) hâlâ açık |
| **Tarih** | 2026-12-16 |
| **Teslim** | `BouquetArrangementScene`: gerçek sap `image_url`, adede göre, görünür üst sınır 9, kalan `+N sap`. Alttan yelpaze: klasik dar / dağınık geniş. Ambalaj `color_hex`, vazo `image_url`. Sepet ve checkout özeti `isCustomBouquet` için aynı compact sahne. |
| **Dosyalar** | `BouquetArrangementScene.tsx`, `MeaningfulBouquetDrawer.tsx`, `meaningfulBouquetService.ts`, `types.ts`, `CartPage.tsx`, `CheckoutPage.tsx`, `CustomBouquetPage.tsx` |
| **Kısıt** | Yeni stok fotoğrafı ve yedek URL yok. 0 fiyatlı vazo sepet satırına yazılmıyor. B5 açılmadı. |
| **Sahip** | Main Agent |

**Tamamlama (2026-12-16):** Klasik kubbe / dağınık geniş yelpaze ayrımı belirginleştirildi; ambalaj saplar önünde opak koni; `onError` ile kırık görsel yerine temiz fallback; boş sahnede “Görsel yok”; önizlemede liste sahnenin yanında, kalan sap metni. Dosyalar: `BouquetArrangementScene.tsx`, `MeaningfulBouquetDrawer.tsx`.

**Ek (2026-12-16):** `OrderSuccessPage` ve `OrdersPage` özel buket satırları da `BouquetThumb` kullanıyor; `images[0]`/boş görsel fallback’leri temizlendi. D3 PDF tarafı hâlâ açık.

**Durum:** Demet simülasyonu teslim. D1 / D3 / D4 ve B5 açık.

---

## H7 — Multimodal AI buket görseli (Edge Function: Cloudflare → Gemini, yedek: Pollinations)

**Sahip:** Main Agent. **Girdi:** önizlemedeki gerçek envanter (`picks`, ambalaj, vazo, düzen).

- `supabase/functions/generate-bouquet-image`: `{ prompt }` → Cloudflare Workers AI (`CLOUDFLARE_ACCOUNT_ID`/`CLOUDFLARE_API_TOKEN`, model `CLOUDFLARE_IMAGE_MODEL` varsayılan `@cf/black-forest-labs/flux-1-schnell`), sonra Gemini (`GEMINI_API_KEY`). `{ image, mimeType }` → tarayıcının Pollinations'tan aldığı görseli imza (JPEG/PNG/WebP) + 4 MB kontrolüyle kaydeder. Görseller public `images` bucket'ına `bouquet-ai/<uuid>.<ext>` olarak yüklenir. Anahtarlar tarayıcıya çıkmaz.
- `meaningfulBouquetService.ts`: `buildBouquetImagePrompt`, `generateAIWithPrompt` (fırlatmaz, `{ url, error }`), `bouquetVisualKey`; `buildCartProductFromPreview` 5. parametre `aiGeneratedImageUrl`.
- Drawer: yalnızca butonla üretim, iskelet loading, “temsili görsel” etiketi, hata uyarısı (sepet engellenmez), buket değişince görsel bayat sayılır ve sepete yazılmaz.
- Sepet/checkout: `BouquetThumb` → `aiGeneratedImageUrl` varsa fotoğraf, yoksa/yüklenemezse demet sahnesi.

**Açık:** Cloudflare secret'ları tanımlanınca ana yol devreye girer (şu an Pollinations yedeği çalışıyor). Kayıt modu herkese açık; kötüye kullanım riski için ileride auth/rate limit düşünülebilir. `OrderSuccessPage`/PDF hâlâ D3.

---

## H8 — Kart modları + Gemini metin Edge Function

| Alan | İçerik |
|------|--------|
| **Kimden** | Main Agent (`orchestrator-agent`) |
| **Kime** | `greeting-card-agent` (metin kuralları); sepet sözleşmesi `data-integration-agent` alanında aynı kaldı |
| **Tarih** | 2026-12-19 |
| **Teslim** | Önizlemede Ben Yazayım / AI Yazsın. Yazılan veya düzenlenen kart, çiçek, adet, renk, ambalaj ve vazo değişince durur. AI üretimi `generate-greeting-card` üzerinden; secret `GEMINI_API_KEY`, model `GEMINI_TEXT_MODEL` (varsayılan `gemini-2.5-flash`). Tarayıcı Gemini anahtarı kaldırıldı. Fonksiyon hata verirse yerel taslak + görünür not. |
| **Dosyalar** | `MeaningfulBouquetDrawer.tsx`, `meaningfulBouquetService.ts`, `supabase/functions/generate-greeting-card/index.ts`, `supabase/config.toml`, `orchestrator-agent.md`, `greeting-card-agent.md` |
| **Kısıt** | Deploy yapılmadı. `isCustomBouquet` / `customBouquetDetails.cardNote` aynı. Hayali çiçek yok. Supabase ref `ftsmqcgzpzjcebrdhysw`. |
| **Açık** | B5, D1, D3, D4. Fonksiyon canlıda ancak ayrıca deploy edilirse çalışır. |
| **Sahip** | Main Agent |

**Durum:** Repoda teslim. Deploy yok.

---

## H9 (Alp) — AI Halüsinasyon Engeli Ajanı & QA Denetim Raporu

| Alan | İçerik |
|------|--------|
| **Kimden** | Alp (`verification-qa-agent` + `ai-audit-qa-agent`) |
| **Kime** | Main Agent (`orchestrator-agent`) ve ilgili modül sahipleri (Şehriban, Hilal, Azra, Furkan) |
| **Tarih** | 2026-12-20 |
| **Teslim** | Yeni `.claude/agents/ai-audit-qa-agent.md` (AI hayal görme / halüsinasyon engeli, şeffaf tahmin, Gemini kart, AI görsel ve güvenlik kontrol kapısı) ve `work/qa-report.md` (QA-01..QA-12 edge-case, hesaplama ve senkron bulguları). |
| **Dosyalar** | `.claude/agents/ai-audit-qa-agent.md`, `work/qa-report.md`, `work/handoffs.md`, `work/state.md`, `work/tasks.md` |
| **Kısıt** | `main` üzerindeki mevcut çalışan uygulama kodlarına dokunulmadı (çakışma riski sıfır); yalnızca QA/denetim ajan tanımı ve bulgu raporu eklendi. Supabase ref `ftsmqcgzpzjcebrdhysw`. |
| **Sahip** | Alp → Main Agent |

**Durum:** Repoda teslim (GitHub PR / merge için hazır).

---
## H9 — Sepet/checkout → sipariş kaydı (D3 kısmi, Furkan) → QA (Alp)

| Alan | İçerik |
|------|--------|
| **Kimden** | Furkan (sepet / checkout / durum tutarlılığı) |
| **Kime** | `verification-qa-agent` / Alp (D1, D3 kalanı, D4) |
| **Tarih** | 2026-12-20 |
| **Teslim** | Özel buket detayı artık siparişte saklanıyor: yeni migration `20261220_add_custom_bouquet_details_to_order_items.sql` (`custom_bouquet_details jsonb`, `is_custom_bouquet boolean`). `App.tsx` insert'ü özel buket için `product_id = null` yazar (FK ihlali yok) ve detayı jsonb'ye koyar; sipariş geçmişi bunu geri okur. `dataAdapter.ts` aynı alanları taşır. Admin siparişlerde içerik/ambalaj/vazo/kart notu görünür. PDF'te kart notu var. `order_items` insert hatası artık kullanıcıya uyarı verir. |
| **ÖNKOŞUL** | Migration canlı Supabase'e (`ftsmqcgzpzjcebrdhysw`) UYGULANMADAN yeni sürüm yayınlanmamalı; yoksa order_items insert'ü hata verir. |
| **Dosyalar** | `App.tsx`, `dataAdapter.ts`, `pdfService.ts`, `AdminOrdersPage.tsx`, yeni migration |
| **Alp için test** | (1) Kart notlu buketle sipariş ver; `order_items` satırında detay var mı. (2) Sipariş geçmişinde not/içerik görünüyor mu (sayfa yenileyince de). (3) Admin siparişlerde görünüyor mu. (4) PDF'te kart notu. (5) Normal ürün ve eski `CustomBouquetPage` buketi regresyonu. (6) Kupon/kampanya indirimi buket fiyatında. |
| **Açık** | (a) Özel buket `stem_flowers` stoğu SİPARİŞTE DÜŞMÜYOR: `CheckoutPage.decreaseStockOnOrder` hiçbir yerden çağrılmıyor, H9 yalnızca `products` döngüsünü atlıyor. Alp "stok düşüyor" varsaymasın. (b) Fiyat birimi hack'i: `rawPrice > 10000 ? /100` (App, pdfService, AdminOrdersPage, OrdersPage) — kuruş cinsinden gelen 100 TL altı kalemler 100x görünebilir/kaydedilir; 3 sap + ambalajlı küçük buketle test et. (c) Kurye ekranı kart notunu görmüyor. (d) Ödeme öncesi stok yeniden kontrolü yok. (e) `create-checkout` fiyatı sunucuda doğrulamıyor. |
| **Sahip** | Furkan → Alp |

## Dikkat edilecek kısıtlar (tüm devirlerde)

1. Supabase ref sabit: `ftsmqcgzpzjcebrdhysw`.
2. Özel buket, Wiki/ürün, `useCart` regresyona uğramaz.
3. Gizli varsayım yok → şeffaf tahmin (onaylı) veya net soru.
4. Yalnızca gerçek aktif/stoklu envanter; yoksa açıkça belirt + alternatif.
5. Alt ajan alanı dışına çıkmaz; çapraz iş Main Agent üzerinden.
6. `work/` güncellenmeden “bitti” sayılmaz.

## Sorumlu akış özeti

```
Analiz → CLAUDE.md → work/ → .claude/agents/ [H3 DONE]
  → H4: B1–B4 + C1–C6 + D2 [DONE]
  → H5: envanter/önizleme/sepet hizası + şema boşluğu notu [TESLİM]
  → H8: kart modu + generate-greeting-card [TESLİM, deploy yok]
         açık: B5 (kapalı), D1, D3, D4
         ↑________________ orchestrator-agent ________________↑
```
