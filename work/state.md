# work/state.md — Proje Durumu

Son güncelleme: 2026-12-12 (C1–C5 + C6 + D2 uygulandı)

## Mevcut aşama

| Adım | Durum |
|------|--------|
| `CLAUDE.md` / ajanlar / tipler (A–B) | **Tamamlandı** |
| Tıklanabilir "Kendi Buketini Daha Anlamlı Yarat" (`C1`–`C6`) | **Tamamlandı** |
| Sepete ekleme (`D2`) | **Tamamlandı** |
| QA checklist / checkout-PDF regresyon (`D1`, `D3`, `D4`) | **Sırada** |

**Şu an:** Anasayfada kampanya / “Kendi Hikayenin Çiçeğini Yarat” yanında yeni CTA; drawer ile dinamik chip’ler, şeffaf tahmin, gerçek envanter önerisi, canlı önizleme, kart aksiyonları ve `useCart`’a `isCustomBouquet` + `customBouquetDetails` yazımı. Mevcut `CustomBouquetPage` / `customBouquetService` / Wiki akışları korunuyor; Supabase ref değişmedi.

## Teslim edilen dosyalar

| Dosya | Rol |
|-------|-----|
| `src/services/meaningfulBouquetService.ts` | Dinamik soru, şeffaf tahmin, envanter eşleştirme, kart, sepet DTO |
| `src/components/MeaningfulBouquetDrawer.tsx` | Tıklanabilir UI + önizleme + sepete ekle |
| `src/pages/HomePage.tsx` | CTA + drawer entegrasyonu (mevcut “Buketini Tasarla” korundu) |

## Kilitli kurallar (hatırlatma)

- Yalnızca `is_active` + stoklu gerçek SKU; hayali çiçek yok.
- Min. 3 sap; fiyat = çiçek + ambalaj + vazo.
- Gizli varsayım yok → şeffaf tahmin + onay/reddet veya net soru.
- Sepet: `isCustomBouquet: true`, `customBouquetDetails` (runtime uyumlu + `meaningfulContext`).

## Sonraki tek adım

D1 checklist sertleştirme; D3/D4 checkout–PDF ve mevcut özel buket regresyon kontrolü.
