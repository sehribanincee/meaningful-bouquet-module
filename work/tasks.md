# work/tasks.md — Modüler Görev Listesi

Durum etiketleri: `[DONE]` · `[IN_PROGRESS]` · `[TODO]`

Bağımlılık notu: listelenen önkoşullar `[DONE]` olmadan görev başlatılmaz.

---

## A. Temel iskelet

| ID | Görev | Durum | Bağımlılıklar |
|----|--------|--------|----------------|
| A1 | Bağlayıcı kurallar: `CLAUDE.md` | `[DONE]` | — |
| A2 | Durum / görev / handoff: `work/` | `[DONE]` | A1 |
| A3 | Ajan tanımları: `.claude/agents/` | `[DONE]` | A1, A2 |
| A4 | `work/` aşamasını “ajanlar hazır” diye güncelle; H3 kapat, H4 aç | `[DONE]` | A3 |

---

## B. Veri & tip uyumu (dinamik niyet + gerçek envanter)

| ID | Görev | Durum | Bağımlılıklar |
|----|--------|--------|----------------|
| B1 | Dinamik niyet / cevap + `TransparentPrediction` tipleri (`src/types.ts`) | `[DONE]` | A1, A3 |
| B2 | Gerçek envanter eşleştirme sözleşmesi tipi (`InventoryMatchResult`) | `[DONE]` | B1 |
| B3 | Anlam/renk/mevsim metadata kararı (`StemFlowerMatchHints` + intent) | `[DONE]` | B2 |
| B4 | `customBouquetDetails` / `isCustomBouquet` — `Product` üzerinde resmi | `[DONE]` | B1 |
| B5 | Supabase şema migration (opsiyonel) | `[TODO]` | B3, B4 |

---

## C. Dinamik soru / şeffaf tahmin / simülasyon / kart akışı

| ID | Görev | Durum | Bağımlılıklar |
|----|--------|--------|----------------|
| C1 | Dinamik soru motoru UI | `[DONE]` | A3, B1 |
| C2 | Şeffaf AI tahmin UX | `[DONE]` | C1 |
| C3 | Gerçek envanter eşleştirme adımı | `[DONE]` | C2, B2 |
| C4 | Canlı buket önizleme / simülasyon | `[DONE]` | C3, B3 |
| C5 | Tebrik kartı + Daha kısa / Daha duygusal / Tekrar üret | `[DONE]` | C2, B4 |
| C6 | `HomePage` CTA + drawer yerleşimi | `[DONE]` | C1–C5 |
| C7 | Kart modu (Ben Yazayım / AI Yazsın), metin kilidi, Gemini Edge Function | `[DONE]` | C5 |

**Uygulama:** `src/services/meaningfulBouquetService.ts` + `src/components/MeaningfulBouquetDrawer.tsx` + `HomePage.tsx` CTA.

---

## D. Doğrulama & sepet entegrasyonu

| ID | Görev | Durum | Bağımlılıklar |
|----|--------|--------|----------------|
| D1 | §4.4 checklist’in kodda ayrı QA katmanı + AI halüsinasyon denetim ajanı (`ai-audit-qa-agent.md` & `work/qa-report.md`) | `[IN_PROGRESS]` — ajan & QA raporu tamam (Alp) | C3, C4, C5 |
| D2 | Buket + kart sepete (`useCart` / `isCustomBouquet` / `customBouquetDetails`) | `[DONE]` | B4, C5 |
| D3 | Checkout / sipariş / PDF doğrulama (manuel/regresyon) | `[IN_PROGRESS]` — kod tamam (H9), canlı test + migration bekliyor | D2 |
| D4 | Regresyon: mevcut özel buket, Wiki/ürün, sepet | `[TODO]` | C6, D2 |

---

## Özet ilerleme

- **Done:** A1–A4, B1–B4, C1–C7, D2  
- **Todo:** B5 (opsiyonel), D1, D3, D4; `generate-greeting-card` deploy edilmedi  
- **Sıradaki kapı:** D1 / D3–D4 regresyon & checklist sertleştirme
