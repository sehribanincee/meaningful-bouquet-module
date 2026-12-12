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
| **Kısıt** | Bu turda sayfa/servis **henüz değiştirilmedi**; hayali SKU yok; Supabase ref sabit; checklist + tahmin onayı olmadan sepete “tamam” yok |
| **Sahip** | `orchestrator-agent` orkestre eder; B → `data-integration-agent` + `bouquet-curation-agent`; C → orchestrator + curation + greeting-card; D → `verification-qa-agent` + data-integration |
| **Görev kapısı** | Sıradaki: **B1** (sonra B2–B3); A4 bu turda state/handoff senkronu için `[IN_PROGRESS]` |

**Durum:** **Açık / aktif devir** — faz 0 (mevcut kod okuma/rapor) bu turda; kodlama sonraki tur.

---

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
  → H4: B (tip/envanter) → C (tıklanabilir akış) → D (doğrulama/sepet)
         ↑________________ orchestrator-agent ________________↑
```
