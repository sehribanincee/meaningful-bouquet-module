# System Architecture & Multi-Agent Topology (`meaningful-bouquet-module`)

Bu doküman, **Flower-Shop** platformuna entegre edilen **Meaningful Bouquet Module**'ün çoklu ajan topolojisini, bağlam izolasyonu kurallarını, hata toleransını ve SENG456 rubrik standartlarına uyumunu tanımlar.

---

## 1. Workflow Pattern & Role Separation (Decider / Doer / Checker)

Sistem, **Orchestrator-Workers** ve **Evaluator-Optimizer** desenlerinin hibrit birleşimini kullanır:

* **Decider (`orchestrator-agent`):** Kullanıcı niyetini (amaç, bağ, bütçe, renk, kart tonu) çözümler; görevleri bağımsız iş birimlerine ayırır, alt-ajanlara açık delegasyon kontratları gönderir ve son aşamada insan onayı (HITL) öncesi kapıları yönetir. Doğrudan veritabanı mutasyonu veya ağır kod taraması yapmaz.
* **Doer (`bouquet-curation-agent`, `greeting-card-agent`, `data-integration-agent`):**
  * `bouquet-curation-agent`: Yalnızca aktif ve stoklu envanter (`stem_flowers`, `wrappers`, `vases`) üzerinden minimum **3 sap** kuralına uygun buket kombinasyonu hesaplar.
  * `greeting-card-agent`: Seçilen bağ ve tona uygun tebrik kartı üretir; API anahtarı veya ağ hatasında deterministik olarak `localGreetingFallback` havuzuna düşer.
  * `data-integration-agent`: Supabase sorgularını, görsel üretim edge fonksiyonlarını (`generate-bouquet-image`, `generate-greeting-card`) ve idempotent sepet aktarımını yürütür.
* **Checker (`verification-qa-agent`):** Üretilen buket ve kart çıktısını stok tutarlılığı, minimum 3 sap kuralı, yasaklı/kişisel veri (PII) sızıntısı ve TypeScript/build kapıları açısından denetler; ihlal bulursa düzeltici geri bildirimle ilgili Doer'a geri gönderir.

*(Not: Tek geçişte çözülebilen basit kart tonu değişimleri veya stok sorguları için ek koordinatör katmanı açılmaz; doğrudan ilgili servis fonksiyonu çağrılır.)*

---

## 2. Coordination Topology Diagram

```mermaid
flowchart TD
    U[Kullanıcı / MeaningfulBouquetDrawer.tsx] -->|1. Niyet & Tercihler| DEC[Decider: orchestrator-agent]

    subgraph ExternalState [Harici Kalıcı Durum & Kontratlar]
        ST[(work/state.md)]
        TK[(work/tasks.md)]
        HO[(work/handoffs.md)]
    end

    DEC <-->|Durum & Checkpoint Okuma/Yazma| ExternalState

    DEC -->|2a. Envanter & Kombinasyon Kontratı| DO1[Doer: bouquet-curation-agent]
    DEC -->|2b. Kart Metni & Ton Kontratı| DO2[Doer: greeting-card-agent]
    DEC -->|2c. Supabase & Edge Görsel Kontratı| DO3[Doer: data-integration-agent]

    DO1 -->|Damıtılmış Özet + Buket JSON| CHK[Checker: verification-qa-agent]
    DO2 -->|Kart Varyasyonları / Fallback Çıktısı| CHK
    DO3 -->|Stok & Sepet Şema Doğrulaması| CHK

    CHK -->|Hata / İhlal Varsa: Instructive Retry| DEC
    CHK -->|3. Doğrulanmış Önizleme| HITL{HITL Onay Kapısı:<br/>Sepete Ekle?}
    HITL -->|Kullanıcı Onayı| CART[Idempotent Sepet Yazımı<br/>buildCartProductFromPreview]
    ```

---

## 3. Context Isolation & External State Persistence

Ana koordinatör oturumunda *context rot* ve *lost-in-the-middle* bozulmalarını önlemek için şu kurallar uygulanır:

* **İzole Alt-Ajan Yürütmesi:** Ağır kod tabanı taramaları, migration incelemeleri ve envanter puanlama işlemleri kendi temiz bağlam penceresinde çalışan alt-ajanlara (`.claude/agents/*.md`) devredilir; ana oturuma ham dosya dökümleri yerine yalnızca damıtılmış özetler ve dosya işaretçileri (`src/services/meaningfulBouquetService.ts`) döndürülür.
* **Harici Dosya Tabanlı Bellek (`work/*.md`):** Oturum belleğine güvenmek yerine operasyonel plan `work/tasks.md`, anlık aşama ve checkpoint kayıtları `work/state.md`, ajanlar arası devirler ise `work/handoffs.md` üzerinde tutulur.
* **4 Maddeli Delegasyon Kontratı:** `work/handoffs.md` içindeki her alt-görev devri şu dört alanı zorunlu kılar: *Objective*, *Output Format*, *Tool Guidance / Sources*, *Boundaries* (mevcut `Flower-Shop` sayfalarına, ödeme akışına ve `courier_mobile_app` dizinine dokunmama sınırı).

---

## 4. Reliability, Schema Enforcement & Fault Tolerance

* **Instructive Error Interfaces:** Araç ve servis hataları yalnızca genel hata kodu döndürmez; neyin başarısız olduğunu ve sıradaki fallback/düzeltme adımını açıkça belirtir (ör. `generate-greeting-card` hatasında `localGreetingFallback` devralır).
- **Runtime Şema & Kural Doğrulama:** İstemci tarafında `MIN_STEMS = 3`, stok/aktif SKU ve şema boşlukları (`wikiMeaning`, `scent`, `artificialAvoidance`) kontrol edilir; Edge Function yanıtları (`generate-greeting-card`, `generate-bouquet-image`) runtime parser (`parseGreetingCardPayload`, `parseBouquetImagePayload`) ile doğrulanır.
- **Idempotency Sınırı:** `buildCartIdempotencyKey` önizleme + kart + görsel parmak izinden deterministik anahtar üretir; mükerrer sepet kaydını engellemek için sepet/state katmanında bu anahtar kontrol edilir (tam sunucu/DB idempotency anahtarı backend sipariş aşamasındadır).
* **Durable Checkpointing:** Her kilometre taşı adımından sonra `work/state.md` güncellenir; kesinti durumunda önceki adımlar baştan çalıştırılmadan son checkpoint üzerinden devam edilir.

## 5. SPOF Mitigation & Delegation Evidence

- **SPOF azaltımı:** Tek bir LLM çağrısı veya Edge Function çöktüğünde `localGreetingFallback` ve stoklu envanter filtresi devreye girer; `work/state.md` son checkpoint'i tutar.
- **Delegasyon kanıtı (`work/handoffs.md`):** Her alt-ajan devri *Objective*, *Output Format*, *Tool Guidance/Sources* ve *Boundaries* alanlarıyla kayıt altına alınır (ör. `greeting-card-agent` devrinde kapsam `src/services/meaningfulBouquetService.ts` ile sınırlıdır; `courier_mobile_app` ve ödeme akışına dokunulmaz).
- **HITL Onay Sınırı:** AI görsel/kart üretimi (`generate-bouquet-image`, `generate-greeting-card`) yalnızca kullanıcının açık buton tetiklemesiyle çalışır; sepete ekleme (`onAddToCart`) ve geri döndürülemez ödeme/sipariş adımları ise kullanıcının önizleme onayı olmadan otomatik yürütülmez.