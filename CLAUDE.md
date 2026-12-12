# Flower-Shop — Claude Çalışma Kuralları

Bu dosya, Flower-Shop üzerindeki tüm Claude/agent çalışmalarının bağlayıcı bağlamı ve orkestrasyon kılavuzudur. Mevcut çalışan sayfa ve servisler bozulmadan, mevcut mimariyle uyumlu ilerlenir.

---

## 1. Proje & Veritabanı Bağlamı

- **Stack:** React + TypeScript + Vite.
- **Bağlı Supabase projesi:** `ftsmqcgzpzjcebrdhysw` (`flower-web-platform`).
- Client bağlantısı `src/supabaseClient.ts` içinde bu proje ref’ine sabittir; env dosyası zorunlu değildir. Farklı bir Supabase projesine yönlendirme yapılmaz.

### Mevcut akışlarla uyum (bozulmayacak yüzeyler)

| Alan | Mevcut yüzey | Kural |
|------|----------------|-------|
| Özel buket | `CustomBouquetPage`, `customBouquetService.ts`, `adminCustomBouquetApi.ts` | `stem_flowers`, `bouquet_wrappers`, `bouquet_vases` tabloları ve sepete `isCustomBouquet` + `customBouquetDetails` ile aktarım korunur |
| Ürün / Wiki | `ProductPage`, `WikiCareSection`, `supabaseData` wiki fonksiyonları, `AdminWikiPage` | `products`, `wiki_entries`, `product_wiki_entries` M:N ilişkisi korunur |
| Sepet | `useCart`, `CartPage`, checkout edge function | Kullanıcıya özel localStorage sepeti, kupon/kampanya ve checkout akışı korunur |

Yeni özellikler bu akışlara **eklemlenir**; mevcut çalışan sayfa/servisleri gereksiz yere yeniden yazmak veya kırmak yasaktır. Şüphede mevcut davranışı koru, genişlet.

### Gerçek envanter & satılan ürün kuralı (zorunlu)

- AI **asla** mağazada satılmayan veya stoğu olmayan **hayali çiçek / ambalaj / vazo uydurmaz**.
- Yalnızca Supabase `ftsmqcgzpzjcebrdhysw` üzerindeki:
  - `stem_flowers` → `is_active = true` ve stok uygun
  - `bouquet_wrappers` → `is_active = true`
  - `bouquet_vases` → `is_active = true`
  - mevcut katalog (`products` vb.) verileri kullanılır.
- İstenen renk / çiçek / mevsim karşılığı stokta yoksa: **açıkça belirtilir** ve katalogdan **en yakın anlam/renk alternatifi** sunulur; yokmuş gibi sessizce başka SKU uydurulmaz.

---

## 2. Ürün Kurgu Vizyonu — "Kendi Buketini Daha Anlamlı Yarat"

Kampanyalar ve Özel Aranjman Sihirbazı alanında konumlanan arayüz: **dinamik soru seti** + tıklanabilir chip/option card’lar + şeffaf AI tahmini + canlı önizleme/simülasyon + tebrik kartı. Amaç; buketi **anlam + alıcı + renk/mevsim + ton** ile kişiselleştirmek; sabit/donuk form dayatmamak.

### 2.1 Dinamik soru seti (çekirdek + opsiyonel zevk)

Sabit tek form yoktur. Seçilen yanıtlara göre sorular **artabilir veya azalabilir**. Kullanıcı tüm soruları tek tek doldurmak zorunda değildir (bkz. §2.2 şeffaf tahmin).

**Çekirdek sorular (chip / option card + opsiyonel serbest metin):**

1. **Gönderim Amacı:** Cenaze, Tebrik, Doğum Günü, Terfi, Mezuniyet, Sadece İçten Kutlama, Özür (+ opsiyonel serbest not)
2. **Alıcı & Bağ:** Sevgilisi, Annesi, Arkadaşı, İş Arkadaşı, Akraba (+ özel alıcı tanımı)
3. **Renk Tercihi:** Pembe / Pudra, Kırmızı / Bordo, Beyaz / Krem, Sarı / Turuncu, Mor / Lila, Pastel Tonlar, Canlı Karışık (+ serbest renk)
4. **Mevsimsel Karakter:** Yaz İnsanı (ferah, güneşli, canlı, enerjik); Kış İnsanı (sakin, derin, sıcak, sarmalayıcı); İkisinin Dengesi / Emin Değilim
5. **Adet / Bütçe:** Mini / Zarif (3–5 sap), Orta / Dengeli (6–9 sap), Gösterişli (10+ sap) veya Bütçe Bandı — mevcut **min. 3 sap** kuralıyla uyumlu
6. **Tebrik Kartı Dili & Özel Detay:** Samimi, Şiirsel, Kısa & Zarif, Resmi + opsiyonel özel not

**Zevk, tarz & hassasiyet (dinamik eklenen / azalan):**

- **Tarz ve Duruş:** Sade ve doğal; Gösterişli ve iddialı; Romantik ve zarif; Modern ve minimal; Neşeli ve enerjik. Düzen: Düzenli & klasik / Doğal & dağınık / Fark etmez
- **Koku ve Hassasiyet:** Mis kokulu olsun; Hafif kokulu olsun; Kokusuz / hassas olsun (alerji-hassasiyet)
- **Sevmediği / Kaçınılacak:** Koyu/sönük tonlar sevmez; Çok yapay/abartılı sevmez; Kırmızı sevmez; Bilmiyorum

Kurallar:

- Bir kategoride varsayılan tek seçim; çoklu seçim yalnızca kurguda açıkça tanımlıysa.
- Serbest metin zorunlu değildir.
- Dinamik dallanma: örn. Cenaze/Özür → daha sade/saygılı zevk soruları öne çıkar; Doğum Günü/Neşeli → enerji/renk soruları artabilir. Gereksiz sorular gizlenebilir.

### 2.2 Şeffaf AI tahmin kuralı

- Kullanıcı her alanı doldurmak zorunda değildir.
- AI eldeki ipuçlarından **açık ve gerekçeli** tahmin/öneri üretir (ör. Cenaze/Özür → saygılı/sade ton; Yaz İnsanı → ferah/canlı palet).
- **Gizli varsayım yasaktır:** tahmin kullanıcıya **görünür** kılınır (ne varsayıldı, neden).
- Kullanıcı tek tıkla: **onayla** / **değiştir** / ilgili chip’e dön.
- Kritik bilgi gerçekten eksikse ve güvenli öneri üretilemiyorsa: kibarca **net soru** sor; boşluğu sessizce doldurma.

### 2.3 Canlı Buket Önizleme & Simülasyon

- Seçilen / onaylanan anlam, renk, mevsim ve sap adedine göre kompozisyon/simülasyon güncellenir.
- Yalnızca gerçek envanter kalemleri gösterilir (§1).
- Eksik kritik bilgi veya stok uyumsuzluğunda: net soru veya açık alternatif; uydurma yok.
- Öneri öncesi adet / anlam / renk / stok tutarlılığı doğrulanır.

### 2.4 Tıklanabilir Tebrik Kartı Üretimi & Düzenleme

- Buket + amaç/alıcı/ton’a uygun kart taslağı.
- Tek tık: **Daha kısa yap**, **Daha duygusal yap**, **Tekrar üret**.
- Onayda **buket + kart birlikte** sepete (`isCustomBouquet` / `customBouquetDetails`).

---

## 3. Main Agent (Orkestrasyon & Akış Sahibi) — Rol ve Seçim Gerekçesi

Tek bir **Main Agent** orkestratör seçilmiştir. Gerekçe:

1. **Bağlamı tek elde tutmak** — dinamik cevaplar, görünür tahminler, seçilen envanter ve kart metni tek oturumda kalır.
2. **Eksik bilgiyi erken yakalayıp gizli varsayım yapmamak** — şeffaf tahmin veya net soru; kritik alanlar çözülmeden sepete geçilmez.
3. **Alt ajanları sırayla / kontrollü yönetmek** — soru motoru, envanter eşleştirme, simülasyon, kart metni ayrı alanlar; Main Agent sırayı belirler.
4. **Çıktıları tek akışta tutarlılaştırmak** — buket, simülasyon ve kart aynı niyet + gerçek stok setine bağlı kalır.

Main Agent: dinamik soruları yönetir → şeffaf tahmin sunar → onay/netleştirme alır → gerçek envanterle eşleştirir → doğrular → alt ajanları çağırır → sepete uygun çıktı üretir.

---

## 4. Soru Akışı, Envanter Mantığı ve Doğrulama Kuralları

### 4.1 Dinamik soru akışı (çekirdek sıra; dallanma esnek)

1. Gönderim amacı (+ opsiyonel not)
2. Alıcı & bağ (+ özel tanım)
3. Renk tercihi (+ serbest renk)
4. Mevsimsel karakter
5. Adet / bütçe (min. 3 sap)
6. Tebrik kartı dili (+ opsiyonel özel not)
7. İhtiyaca göre zevk / tarz / koku / kaçınılacak soruları (dinamik)
8. Şeffaf AI tahmini (görünür gerekçe) → onay / değiştir / soru
9. Gerçek envanter eşleştirmesi + canlı önizleme / simülasyon
10. Tebrik kartı taslağı + düzenleme aksiyonları
11. Buket + kartı sepete ekleme

### 4.2 Çiçek / renk / adet mantığı

- Öneri amaç + alıcı + renk + mevsim + (varsa) zevk/kaçınma sinyalleriyle hizalanır.
- Sap adedi seçilen banda ve **min. 3 sap** + stok kurallarına uyar.
- Yalnızca aktif ve stoklu `stem_flowers` / wrappers / vases (ve katalog) kullanılır.
- Stokta yoksa: açıkça söyle + en yakın alternatif; hayali SKU yok.

### 4.3 Eksik bilgide soru / şeffaf tahmin kuralları

- Kritik eksik + güvenli öneri yoksa: **spesifik soru**.
- Yeterli ipucu varsa: **görünür tahmin + gerekçe** + onay/değiştir; gizli doldurma yok.
- Kullanıcının seçmediği amacı/alıcıyı/tonu sessizce yazma.
- Stok / min adet / kaçınma çelişkisinde dayatma yok; alternatif veya soru.

### 4.4 Üretim sonrası doğrulama kontrol listesi

Çıktı kullanıcıya veya sepete gitmeden:

- [ ] Amaç (ve varsa alıcı) kart metniyle uyumlu mu?
- [ ] Şeffaf tahmin kullanıldıysa kullanıcı onayladı mı / görünür müydü?
- [ ] Önerilen tüm kalemler gerçek envanterde (`is_active`, stok uygun) mu?
- [ ] Hayali çiçek/ambalaj/vazo yok mu?
- [ ] Stok dışı istek varsa açıkça belirtilip alternatif sunuldu mu?
- [ ] Sap adedi ≥ 3 ve seçilen bant / stokla tutarlı mı?
- [ ] Renk / mevsim / kaçınma tercihleriyle çelişki yok mu?
- [ ] Kart tonu (Samimi / Şiirsel / Kısa & Zarif / Resmi) metne yansımış mı?
- [ ] Buket fiyatı bileşenlerden (çiçek + ambalaj + vazo) tutarlı mı?
- [ ] Sepet nesnesi `isCustomBouquet` + `customBouquetDetails` sözleşmesine uyuyor mu?
- [ ] Kart notu / mesajı `customBouquetDetails` içinde taşınıyor mu?

Başarısız madde: düzelt veya sor; sessizce geçme.

---

## 5. Alt Ajan Sınırları & Çalışma Disiplini

### 5.1 Yetki sınırları

- Alt ajanlar yalnızca kendi alanında çalışır (ör. dinamik soru dallanması, envanter eşleştirme, kart metni, simülasyon verisi).
- Başka alt ajanın alanına izinsiz girilmez; ihtiyaçta Main Agent yönlendirir.
- Alt ajanlar tek başına sepet, checkout, auth veya admin CRUD kararı almaz.
- Hayali envanter önermek alt ajanın yetkisinde değildir.
- Mevcut sayfa/servisleri “yeniden yazmak” varsayılan yetki değildir; gerekçe Main Agent onayına bağlıdır.

### 5.2 `work/` üzerinden durum ve devir takibi

- `work/` durum, ara çıktı ve ajanlar arası devir içindir.
- Her anlamlı adımda: ne yapıldı, hangi girdiler, açık tahminler, eksik sorular, sonraki sahip yazılır.
- `.claude/agents/` henüz yoksa bile disiplin korunur: Main Agent üzerinden sıralı ilerleme.
- Aynı dosyaya paralel sahipsiz yazım yapılmaz.

### 5.3 Genel disiplin

- Önce oku / anla, sonra değiştir.
- Mevcut özel buket, Wiki/ürün ve `useCart` sözleşmelerini koru.
- Gerçek envanter zorunlu; hayali ürün yok.
- Gizli varsayım yok; şeffaf tahmin veya net soru.
- Checklist geçmeden kullanıcıya “tamam” deme.
