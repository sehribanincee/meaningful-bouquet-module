# Headless Execution Runbook & Performance Metrics (`meaningful-bouquet-module`)

Bu runbook, **Meaningful Bouquet Module** orkestrasyon hattının otonom (headless) çalışma sınırlarını, hata/fallback politikalarını, DAG kritik yol analizini ve token bütçesi kurallarını tanımlar.

---

## 1. Execution Guardrails & Turn Ceilings

| Parametre | Değer | Gerekçe |
| :--- | :---: | :--- |
| **Maksimum Koordinatör Turu (`max_turns`)** | `8` | Sonsuz döngü ve maliyet taşmasını önlemek için tek kullanıcı isteğinde üst sınır. |
| **Alt-Ajan Özyineleme Tavanı (`max_recursion_depth`)** | `2` | `orchestrator -> worker -> verifier` derinliğinin ötesine geçilmez; alt-ajanlar yeni alt-ajan doğuramaz. |
| **Checker Retry Bütçesi** | `2` | Doğrulama (stok / min. 3 sap / şema) en fazla 2 kez düzeltici geri bildirimle yenilenir; sonrasında güvenli fallback'e düşülür. |
| **Kart Edge Function Zaman Aşımı (`CARD_AI_TIMEOUT_MS`)** | `25000 ms` | `generate-greeting-card` yanıt vermezse yerel taslağa (`localGreetingFallback`) düşülür. |
| **Görsel Edge Function Zaman Aşımı (`AI_IMAGE_TIMEOUT_MS`)** | `90000 ms` | `generate-bouquet-image` yanıt vermezse tarayıcıdaki Pollinations yedeğine geçilir. |
| **Pollinations Yedek Zaman Aşımı (`POLLINATIONS_TIMEOUT_MS`)** | `60000 ms` | Ağ/timeout durumunda dahi `<img>` fallback URL'i korunur; yüklenemezse sahne/boş duruma düşer. |

---

## 2. Deterministic Fallback Policy

1. **Tebrik Kartı Üretimi (`generate-greeting-card`):**
   * Birincil yol: Supabase Edge Function (`generate-greeting-card`).
   - `generate-greeting-card` çağrısında ek uygulama-içi retry yapılmaz; hata, geçersiz payload veya `25000 ms` timeout durumunda doğrudan `localGreetingFallback` (`src/services/meaningfulBouquetService.ts`) devreye girer.
  - Görsel tarafında (`generateAIWithPrompt`) Edge Function başarısız olursa `generateWithPollinations` devreye girer; `402`/`429`/`503` yanıtında `Retry-After` (en fazla `50000 ms`, yoksa `30000 ms`) beklenip en fazla `1` ek fetch denenir.
2. **Buket Görseli Üretimi (`generate-bouquet-image`):**
   * Edge Function yanıt vermezse veya görsel yüklenemezse (`onError`), arayüz (`MeaningfulBouquetDrawer.tsx`) `BouquetArrangementScene` / yerel önizleme katmanına düşerek akışı kesintisiz sürdürür.
3. **Envanter & Sepet Yazımı (`HITL` Sınırı):**
   * Stoksuz ürün tespit edilirse sistem otomatik sipariş oluşturmaz; en yakın stoklu alternatifi gerekçesiyle önerir.
   * Sepete ekleme (`onAddToCart`) hiçbir headless akışta otomatik tetiklenmez; kullanıcının açık buton onayı (HITL) ve tekil önizleme anahtarı zorunludur.

---

## 3. Pipeline DAG, Critical Path & Slack (Float) Analysis

Kullanıcı tercihleri alındıktan sonra bağımsız iş birimleri paralel yürütülür:

```mermaid
flowchart LR
    S[Start: Niyet Ayrıştırma<br/>~120 ms] --> B[Dal A: Envanter & Buket Kurgusu<br/>~350 ms]
    S --> C[Dal B: Kart Metni Üretimi<br/>~1800 ms]
    S --> D[Dal C: AI Buket Görseli<br/>~3200 ms]
    B --> V[QA Doğrulama Gate<br/>~150 ms]
    C --> V
    D --> V
    V --> E[End: Önizleme Hazır<br/>Kritik Yol = 3470 ms]
    ```

* **Kritik Yol (Critical Path):** `Start (120 ms) -> Dal C: AI Buket Görseli (3200 ms) -> QA Doğrulama (150 ms) = 3470 ms (~3.5 sn)`.
* **Dal A Slack (Float):** `3200 ms - 350 ms = 2850 ms` (Envanter sorgusu ve minimum 3 sap hesabı kritik yolu geciktirmeden tamamlanır).
* **Dal B Slack (Float):** `3200 ms - 1800 ms = 1400 ms` (Tebrik kartı üretimi görsel üretim tamamlanmadan önce biter; `localGreetingFallback` çalıştığında süre `< 20 ms`, slack `~3180 ms` olur).
* **Optimizasyon Etkisi:** Sıralı yürütme (`120 + 350 + 1800 + 3200 + 150 = 5620 ms`) yerine paralel dallanma ile toplam bekleme süresi **%38.3** azaltılmıştır.

---

## 4. Token Budget & Context Efficiency

* **Damıtılmış Ajan Çıktıları:** Alt-ajanlar ana koordinatöre tam tablo veya kaynak dosya dökümü yerine yalnızca yapılandırılmış JSON ve kısa gerekçe özeti (`<= 350 token`) döndürür.
* **Tek Geçiş Kuralı (Single-Pass Fast Path):** Kullanıcının yalnızca kart tonunu değiştirdiği veya mevcut buket üzerinde basit güncelleme istediği durumlarda tüm orkestrasyon grafiği yeniden başlatılmaz; yalnızca ilgili servis çağrısı çalıştırılarak gereksiz LLM çağrıları ve token tüketimi önlenir.
* **Harici Bellek Tasarrufu:** Sohbet geçmişini şişirmek yerine aktif durum `work/state.md` ve `work/tasks.md` dosyalarından okunur; oturum başına bağlam penceresi kullanımı sabit ve öngörülebilir tutulur.