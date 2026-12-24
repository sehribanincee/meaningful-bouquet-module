# QA, Edge Case & AI Halüsinasyon Denetim Raporu — Alp

**Tarih:** 2026-12-20  
**Sorumlu:** Alp — Doğrulama, Edge Case & Hata Testleri (`verification-qa-agent` + `ai-audit-qa-agent`)  
**Kapsam:** `meaningful-bouquet-module` (dinamik soru akışı, şeffaf AI tahmini, envanter eşleştirme, tebrik kartı, AI görsel, sepet/checkout/kargo/fatura hesaplamaları)

---

## 1. AI & Anlamlı Buket Modülü Bulguları (Edge Case & Halüsinasyon Testleri)

| ID | Alan / Modül | Bulgu | Dosya & Satır | Öncelik |
|---|---|---|---|---|
| **QA-01** | Bütçe Bandı Hesabı | `'Bütçe Bandı'` seçilince `targetStemCount` sabit `3` dönüyor; `picks.length >= MIN_STEMS` kontrolü sap sayısı yerine çeşit sayısını kontrol ediyor; ambalaj ve vazo bütçeye dahil edilmiyor. | `src/services/meaningfulBouquetService.ts:190, 588, 635` | Yüksek |
| **QA-02** | Kaçınma Filtresi | `"Kırmızı sevmez"` / `"Koyu/sönük tonlar sevmez"` çiçekleri elemiyor, sadece puan kırıyor. Stok azsa istenmeyen çiçek sessizce bukete giriyor (`CLAUDE.md §4.3` ihlali). | `src/services/meaningfulBouquetService.ts:382-388` | Yüksek |
| **QA-03** | Renk Eşleştirme | `COLOR_KEYWORDS['Pembe / Pudra']` içinde `'gül'` var; *"Kırmızı Gül"* ve *"Sarı Gül"* pembe eşleşmesi gibi +5 puan alıyor. | `src/services/meaningfulBouquetService.ts:158` | Orta |
| **QA-04** | Sap Bandı Stok Uyarısı | `'Gösterişli (10+ sap)'` seçilip stok 4 sapa yetince `totalStems >= 3` geçtiği için uyarı vermeden `ok: true` dönüyor. | `src/services/meaningfulBouquetService.ts:639` | Orta |
| **QA-05** | Kart Tonu & Fallback Şeffaflığı | `Özür` + `Resmi` dalı eksik (samimi metne düşüyor). `Terfi/Tebrik` + `Resmi` tonda *"Başarılarının"* (senli hitap) yazıyor. Gemini fallback'inde `greeting-card-agent.md`'deki *"yerel taslak gösterildi"* uyarısı gizleniyor (`notice: null`). | `src/services/meaningfulBouquetService.ts:764, 785, 1491` | Orta |
| **QA-06** | Ücretsiz (₺0) Vazo & Buket Adı | ₺0 fiyatlı vazo önizlemede görünüyor ama `buildCartProductFromPreview` ve `buildBouquetImagePrompt` içinde `price > 0` şartıyla siliniyor. Sadece özel alıcı adı girilirse buket adı `"Anlamlı Özel Buket"`e düşüyor. | `src/services/meaningfulBouquetService.ts:1216, 1348, 1363`, `src/pages/CustomBouquetPage.tsx:206` | Orta |

---

## 2. Sepet, Checkout, Kampanya, Kupon & Kargo Hesaplama Bulguları

| ID | Alan / Modül | Bulgu | Dosya & Satır | Öncelik |
|---|---|---|---|---|
| **QA-07** | Kuruş / TL 100x Hatası | `CheckoutPage` ürün fiyatını kuruş (`* 100`) kaydediyor; `App.tsx`, `OrdersPage.tsx`, `pdfService.ts` bunu `> 10000 ? /100` yamasıyla düzeltiyor. ₺100 altı kalemler 100x pahalı (₺90 → ₺9.000), ₺10.000 üstü siparişler 100x ucuz (₺12.000 → ₺120) kaydediliyor. | `src/pages/CheckoutPage.tsx:733`, `src/App.tsx:204`, `src/pages/OrdersPage.tsx:64`, `src/services/pdfService.ts:47, 58, 96` | Kritik |
| **QA-08** | 3 Farklı Sepet Toplamı | `useCart` kupon/kampanyadan büyüğünü alıyor; `CartPage` yerel state ile ikisini topluyor; `CheckoutPage` sepetteki seçimi yok sayıp DB'den son kampanyayı tarih kontrolsüz zorla çekiyor (ve aynı `useEffect` iki kez yazılmış). | `src/useCart.ts:321`, `src/pages/CartPage.tsx:123, 175`, `src/pages/CheckoutPage.tsx:156-193, 282` | Kritik |
| **QA-09** | Kupon `"10"` Bug'ı & Limitler | `code.includes('10')` kontrolü nedeniyle `YAZ100`, `CICEK100` gibi sabit ₺100 kuponları **%100 indirim** sayılıyor. Canlı yeniden hesapta `max_discount_amount` ve `min_order_amount` kontrol edilmiyor. | `src/pages/CartPage.tsx:76, 165`, `src/pages/CheckoutPage.tsx:296, 363` | Kritik |
| **QA-10** | Kampanya Hesaplayıcı | `second_item_discount` 2 üründe ucuz yerine pahalı olana (`itemsList[1]`) indirim veriyor; `fixed_amount` üst sınırı yok; `buy_x = 0` sıfıra bölme riski var. | `src/services/campaignCalculator.ts:50, 67, 98-101` | Yüksek |
| **QA-11** | Kargo Boşluğu & Tarih Kayması | Mesafe `100.1–100.9` veya `300.1–300.9` km çıkarsa hiçbir kurala uymuyor (`null` → ₺0 kargo). `toISOString()` UTC dönüşümü Türkiye saatinde teslimat tarihini 1 gün geri atıyor. | `src/services/shipping.ts:132, 142, 153, 324` | Yüksek |
| **QA-12** | Özel Buket Stoğu & Sözleşme | `CheckoutPage.decreaseStockOnOrder` hiç çağrılmıyor; özel bukette `stem_flowers` stoğu düşmüyor. `mesafeli-check` sözleşme onayı `handleSubmit` içinde kontrol edilmiyor. | `src/pages/CheckoutPage.tsx:148, 553, 646, 1232` | Yüksek |

---

## 3. Eklenen Yeni Denetim Katmanı

- `.claude/agents/ai-audit-qa-agent.md` — AI halüsinasyon engeli, şeffaf tahmin, Gemini kart, AI buket görseli ve güvenlik kontrolleri için özel QA ajanı eklendi.
