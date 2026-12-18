export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  icon: string;
};

export type ProductVariant = {
  id: string;
  name: string; // Örn: 'Orta Boy', 'Cam Vazo İle'
  priceDifference: number; // Örn: 250 veya 0
};

export type Product = {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  price: number;
  oldPrice?: number;
  images: string[];
  description: string;
  longDescription: string;
  ingredients: string[];
  rating: number;
  reviewCount: number;
  badge?: 'Yeni' | 'Çok Satan' | 'İndirim' | 'Mevsimlik';
  inStock: boolean;
  deliveryInfo: string;
  stock?: number;
  stock_quantity?: number;
  freshness_score?: number;
  vase_life_days?: number;
  sizes?: ProductVariant[]; // 🌸 Boyut Seçenekleri
  vases?: ProductVariant[]; // 🌸 Vazo Seçenekleri
  /** Özel buket (runtime; CustomBouquetPage sepete bu bayrakla yazar) */
  isCustomBouquet?: boolean;
  /** Özel buket detayı — mevcut sepet/checkout/PDF alanlarıyla geriye uyumlu */
  customBouquetDetails?: CustomBouquetDetails;
};

export type CartItem = {
  product: Product;
  quantity: number;
};

// =====================================================================
// 🌸 "Kendi Buketini Daha Anlamlı Yarat" — Niyet, Tahmin & Özel Buket
// =====================================================================

/** Gönderim amacı chip’leri (+ serbest / özel amaç metni ayrı alanda) */
export type BouquetPurposeOption =
  | 'Cenaze'
  | 'Tebrik'
  | 'Doğum Günü'
  | 'Terfi'
  | 'Mezuniyet'
  | 'Sadece İçten Kutlama'
  | 'Özür';

/** Alıcı & bağ chip’leri (+ özel alıcı metni ayrı alanda) */
export type BouquetRecipientOption =
  | 'Sevgilisi'
  | 'Annesi'
  | 'Arkadaşı'
  | 'İş Arkadaşı'
  | 'Akraba';

/** Renk tercihi chip’leri (+ serbest renk metni ayrı alanda) */
export type BouquetColorPreference =
  | 'Pembe / Pudra'
  | 'Kırmızı / Bordo'
  | 'Beyaz / Krem'
  | 'Sarı / Turuncu'
  | 'Mor / Lila'
  | 'Pastel Tonlar'
  | 'Canlı Karışık';

/** Mevsimsel karakter */
export type BouquetSeasonalCharacter =
  | 'Yaz İnsanı'
  | 'Kış İnsanı'
  | 'İkisinin Dengesi / Emin Değilim';

/**
 * Adet / bütçe bandı — mevcut min. 3 sap kuralıyla uyumlu.
 * Mini: 3–5 · Orta: 6–9 · Gösterişli: 10+ · veya serbest bütçe bandı.
 */
export type BouquetStemBudgetBand =
  | 'Mini / Zarif (3–5 sap)'
  | 'Orta / Dengeli (6–9 sap)'
  | 'Gösterişli (10+ sap)'
  | 'Bütçe Bandı';

export type GreetingCardTone = 'Samimi' | 'Şiirsel' | 'Kısa & Zarif' | 'Resmi';

export type BouquetStylePreference =
  | 'Sade ve doğal'
  | 'Gösterişli ve iddialı'
  | 'Romantik ve zarif'
  | 'Modern ve minimal'
  | 'Neşeli ve enerjik';

export type BouquetArrangementPreference =
  | 'Düzenli & klasik'
  | 'Doğal & dağınık'
  | 'Fark etmez';

export type BouquetScentPreference =
  | 'Mis kokulu olsun'
  | 'Hafif kokulu olsun'
  | 'Kokusuz / hassas olsun';

export type BouquetAvoidancePreference =
  | 'Koyu/sönük tonlar sevmez'
  | 'Çok yapay/abartılı sevmez'
  | 'Kırmızı sevmez'
  | 'Bilmiyorum';

/** Dinamik zevk / hassasiyet / kaçınma (sorular yanıta göre artar-azalır) */
export type BouquetTastePreferences = {
  style?: BouquetStylePreference;
  arrangement?: BouquetArrangementPreference;
  scent?: BouquetScentPreference;
  avoidances?: BouquetAvoidancePreference[];
  freeText?: string;
};

/**
 * Şeffaf AI tahmin — gizli varsayım yok; kullanıcıya görünür gerekçe + onay.
 * status: pending = gösterildi henüz onaylanmadı; accepted / edited / rejected.
 */
export type TransparentPrediction = {
  id: string;
  /** Hangi alanlar tahmin edildi (ör. colorPreference, seasonalCharacter, cardTone) */
  fields: Partial<{
    purpose: BouquetPurposeOption;
    purposeNote: string;
    recipient: BouquetRecipientOption;
    recipientCustom: string;
    colorPreference: BouquetColorPreference;
    colorFreeText: string;
    seasonalCharacter: BouquetSeasonalCharacter;
    stemBudgetBand: BouquetStemBudgetBand;
    budgetAmountTry: number;
    cardTone: GreetingCardTone;
    taste: BouquetTastePreferences;
  }>;
  rationale: string;
  status: 'pending' | 'accepted' | 'edited' | 'rejected';
  createdAt: string;
};

/** Dinamik soru akışının oturum niyeti (UI state; kalıcılık ayrı karar) */
export type MeaningfulBouquetIntent = {
  purpose?: BouquetPurposeOption;
  purposeNote?: string;
  recipient?: BouquetRecipientOption;
  recipientCustom?: string;
  colorPreference?: BouquetColorPreference;
  colorFreeText?: string;
  seasonalCharacter?: BouquetSeasonalCharacter;
  stemBudgetBand?: BouquetStemBudgetBand;
  /** Bütçe Bandı seçildiyse yaklaşık üst limit (TRY); opsiyonel */
  budgetAmountTry?: number;
  cardTone?: GreetingCardTone;
  cardSpecialNote?: string;
  taste?: BouquetTastePreferences;
  transparentPrediction?: TransparentPrediction | null;
};

/** Runtime özel buket satırı (CustomBouquetPage → sepet) */
export type CustomBouquetLineItem = {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  /** Gerçek stem_flowers.image_url. Yoksa null; yedek görsel yazılmaz. Eski sepetlerde olmayabilir. */
  imageUrl?: string | null;
};

export type CustomBouquetAddon = {
  name: string;
  price: number;
  /** bouquet_wrappers.color_hex. Eski kayıtlarda yok. */
  colorHex?: string | null;
  /** bouquet_vases.image_url. Eski kayıtlarda yok. */
  imageUrl?: string | null;
};

export type GreetingCardHistoryEntry = {
  action: 'generate' | 'shorter' | 'more_emotional' | 'regenerate';
  text: string;
  createdAt: string;
};

/**
 * Sepete yazılan özel buket detayı.
 * Mevcut alanlar zorunlu/opsiyonel runtime ile uyumlu; yeniler opsiyonel.
 */
export type CustomBouquetDetails = {
  bouquetName: string;
  items: CustomBouquetLineItem[];
  wrapper: CustomBouquetAddon | null;
  vase: CustomBouquetAddon | null;
  cardNote?: string;
  cardTone?: GreetingCardTone;
  cardHistory?: GreetingCardHistoryEntry[];
  /** Dinamik soru / şeffaf tahmin özeti (geriye uyumlu; eski sepetlerde yok) */
  meaningfulContext?: MeaningfulBouquetIntent;
  /** Demet sahnesinin yelpaze düzeni. Eski sepetlerde yok. */
  arrangement?: BouquetArrangementPreference | null;
  /** Yapay zekâ ile üretilmiş temsili buket fotoğrafı (public URL). */
  aiGeneratedImageUrl?: string | null;
};

/**
 * Gerçek envanter eşleştirme sonucu (B2).
 * Yalnızca aktif + stoklu SKU; yoksa açıkça unavailable + nearest alternatives.
 */
export type InventoryMatchAlternative = {
  stemFlowerId: string;
  name: string;
  reason: string;
};

export type InventoryMatchResult = {
  ok: boolean;
  selectedStemFlowerIds: string[];
  selectedWrapperId?: string | null;
  selectedVaseId?: string | null;
  totalStems: number;
  /** Min. 3 sap kuralı sağlandı mı */
  meetsMinStemRule: boolean;
  unavailableRequests: string[];
  nearestAlternatives: InventoryMatchAlternative[];
  /**
   * Şemada olmadığı için SKU elemesine katılmayan sinyaller.
   * Uydurma etiket veya Wiki okuması içermez.
   */
  schemaGaps?: string[];
  notes?: string;
};

/**
 * B3 geçici metadata kararı: anlam/renk/mevsim etiketleri şimdilik intent +
 * istemci eşleştirme ipuçlarında tutulur; DB’de stem_flowers kolonları yoksa
 * uydurma SKU yok — eşleştirme her zaman gerçek aktif/stoklu kayda bağlanır.
 *
 * `unavailableSchemaFields` tahmin değildir. Bu anahtarlar stem_flowers
 * satırında ve mevcut akış şemasında yoktur; doluysa yalnızca “eşleştirilmedi”
 * raporu içindir. Wiki (`wiki_entries` / `product_wiki_entries`) ürün kartına
 * bağlıdır, sap kaydına değil. B5 onayı olmadan kolon veya okuma eklenmez.
 */
export type StemFlowerMatchHints = {
  meaningTags?: string[];
  colorTags?: string[];
  seasonalTags?: Array<'yaz' | 'kis' | 'notr'>;
  unavailableSchemaFields?: Array<'scent' | 'artificialAvoidance' | 'wikiMeaning'>;
};

export type Favorite = {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
};

export interface OrderInfo {
  id: string;
  createdAt: string;
  recipientName: string;
  recipientPhone?: string;
  address: string;
  shipping_address?: string; // Supabase sütun uyumluluğu için
  city: string;
  deliveryDate?: string;
  note?: string;

  // 🌸 Hesaplama & Kargo Alanları
  subtotal?: number;       // Ürünlerin ham/varyantlı toplamı
  deliveryFee?: number;    // Şehre/Mesafeye göre hesaplanan kargo ücreti
  delivery_fee?: number;   // Supabase sütun uyumluluğu için
  total: number;           // Genel Toplam

  status?: 'Hazırlanıyor' | 'Yola Çıktı' | 'Yolda' | 'Teslim Edildi' | 'pending' | 'processing' | 'shipped' | 'in_transit' | 'delivered' | 'cancelled' | string;
  tracking_number?: string; // Kargo takip numarası
  cancel_reason?: string;
  couponCode?: string;
  discountAmount?: number;
  items: Array<{
    product: Product;
    quantity: number;
    selectedSize?: string;  // Örn: "Büyük Boy"
    selectedVase?: string;  // Örn: "Cam Vazo"
  }> | CartItem[];
};

// types.ts içinde Route tipi:
export type Route =
  | { name: 'home' }
  | { name: 'shop'; categorySlug?: string }
  |{name: 'profile'}
  | { name: 'legal'; tab?: 'kvkk' | 'gizlilik' | 'sozlesme' } // 🌸 Burayı ekliyoruz
  | { name: 'custom-bouquet' }
  | { name: 'product'; slug: string }
  | { name: 'cart' }
  | { name: 'checkout' }
  | { name: 'about' }
  | { name: 'contact' }
  | { name: 'faq' }
  | { name: 'favorites' }
  | { name: 'orders' }
  | { name: 'order-success'; orderId: string }
  | { name: 'admin-login' }
  | { name: 'admin-dashboard' }
  | { name: 'admin-products' }
  | { name: 'admin-categories' }
  | { name: 'admin-orders' }
  | { name: 'admin-reviews' }
  | { name: 'admin-coupons' }
  | { name: 'admin-campaigns' } // 👈 BURAYI EKLİYORUZ
  | { name: 'admin-editor' }
  | { name: 'admin-faq' }
  | { name: 'admin-shipping' }
  | { name: 'admin-wiki' }
  |{name: 'admin-kargo-rota'}
  | { name: 'admin-users' } // Master Admin - Kullanıcı Yönetimi
  | { name: 'admin-activity-logs' } // Master Admin - Activity Logs
  | { name: 'courier-portal', courierId?: string }
  | { name: 'courier-dashboard' }
  | { name: 'courier-delivered' }
  | { name: 'courier-all' };

// =====================================================================
// 🌸 Kurye Yönetim Sistemi Tipleri
// =====================================================================

export type Courier = {
  id: string;
  name: string;
  email: string;
  phone: string;
  vehicle_type: 'motor' | 'araba';
  password_hash?: string;
  is_active: boolean;
  created_at: string;
};

export type CourierOrder = {
  id: string;
  recipient_name: string;
  recipient_phone: string;
  shipping_address: string;
  city: string;
  district: string;
  status: 'pending' | 'processing' | 'shipped' | 'in_transit' | 'delivered' | 'cancelled';
  total_amount: number;
  tracking_code?: string;
  delivery_order?: number;
  estimated_delivery_time?: string;
  items: any[];
  created_at: string;
  user_email?: string;
  email?: string;
  recipient_email?: string;
  recipientName?: string;
  tracking_number?: string;
};

// =====================================================================
// 🌸 MASTER ADMIN - KULLANICI YÖNETİMİ TİPLERİ
// =====================================================================

export type UserProfile = {
  id: string;
  email: string;
  full_name?: string;
  role: 'admin' | 'super_admin' | 'user';
  is_active: boolean;
  created_at: string;
  updated_at: string;
  last_login?: string;
};

export type UserStats = {
  totalUsers: number;
  adminCount: number;
  superAdminCount: number;
  activeUsers: number;
  inactiveUsers: number;
};

// =====================================================================
// 🌸 Kargo Ücretlendirme ve Teslimat Tarihi Hesaplama Modülü Tipleri
// =====================================================================

/**
 * Mağaza Ayarları (Admin panelinden güncellenebilir)
 * Tek kayıt tutulur (id = 1)
 */
export type StoreSettings = {
  id: number;
  city: string;            // İl (örn: "Ankara")
  district: string;        // İlçe (örn: "Çankaya")
  neighborhood?: string;  // Mahalle (örn: "Kızılay")
  street?: string;         // Cadde (örn: "Sakarya Cad.")
  address: string;         // Açık adres (örn: "No: 123")
  latitude?: number | null;   // Koordinat (opsiyonel)
  longitude?: number | null;  // Koordinat (opsiyonel)
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

/**
 * Kargo Kuralı (Km aralığı, fiyat, teslimat süresi)
 * Admin panelinden eklenip düzenlenebilir
 */
export type ShippingRule = {
  id: string;
  min_km: number;          // Minimum km (örn: 0)
  max_km: number;          // Maksimum km (örn: 100)
  price: number;           // Kargo ücreti (TL)
  delivery_days: number;   // Hazırlık/Teslimat süresi (gün)
  is_active: boolean;
  sort_order: number;      // Sıralama
  created_at: string;
  updated_at: string;
};

/**
 * Kargo Hesaplama Sonucu
 * Mesafe hesaplama ve kural eşleştirme sonrası dönen değer
 */
export type ShippingCalculation = {
  distance: number;        // Hesaplanan mesafe (km)
  rule: ShippingRule | null;  // Eşleşen kargo kuralı
  shippingFee: number;     // Kargo ücreti (TL)
  deliveryDays: number;    // Teslimat süresi (gün)
  earliestDeliveryDate: string; // İlk uygun teslimat tarihi (ISO string)
  storeCity: string;       // Mağaza şehri
  storeDistrict: string;   // Mağaza ilçesi
  customerCity: string;    // Müşteri şehiri
  customerDistrict: string; // Müşteri ilçesi
};

/**
 * İl ve İlçe bilgisi (Türkiye şehir/ilçe verileri)
 */
export type City = {
  id: number;
  name: string;
};

export type District = {
  id: number;
  name: string;
};

// =====================================================================
// 🌸 İndirim Kuponları Modülü Tipleri
// =====================================================================

export type Coupon = {
  id: string;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_amount: number;
  min_order_amount: number;
  usage_limit: number;
  used_count: number;
  expires_at: string;
  is_active: boolean;
  created_at: string;
};

// =====================================================================
// 🌸 Kampanya Bannerları Modülü Tipleri
// =====================================================================

export type Banner = {
  id: string;
  title: string;
  subtitle: string | null;
  image_url: string;
  background_color: string;
  text_color: string;
  link_url: string | null;
  link_text: string;
  bundle_id: string | null;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

// =====================================================================
// 🌸 Kampanyalı Paketler (Bundle) Modülü Tipleri
// =====================================================================

export type Bundle = {
  id: string;
  name: string;
  description: string | null;
  image_url: string;
  original_price: number;
  bundle_price: number;
  discount_percentage: number | null;
  is_active: boolean;
  is_limited: boolean;
  stock_quantity: number | null;
  valid_from: string;
  valid_until: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type BundleItem = {
  id: string;
  bundle_id: string;
  product_id: string;
  quantity: number;
  created_at: string;
  product?: Product; // Ürün bilgisi (join ile gelir)
};

// =====================================================================
// 🌸 Satış Analitik & Raporlar Modülü Tipleri
// =====================================================================

export type SalesAnalytics = {
  id: string;
  date: string;
  total_orders: number;
  total_revenue: number;
  average_order_value: number;
  unique_customers: number;
  coupon_usage: number;
  coupon_discount_total: number;
  created_at: string;
  updated_at: string;
};

export type ProductSalesAnalytics = {
  id: string;
  product_id: string;
  product_name: string;
  date: string;
  quantity_sold: number;
  revenue: number;
  created_at: string;
  updated_at: string;
};

export type CategorySalesAnalytics = {
  id: string;
  category_id: string;
  category_name: string;
  date: string;
  total_orders: number;
  total_revenue: number;
  created_at: string;
  updated_at: string;
};

export type CouponAnalytics = {
  id: string;
  coupon_id: string;
  coupon_code: string;
  date: string;
  usage_count: number;
  discount_total: number;
  revenue_generated: number;
  created_at: string;
  updated_at: string;
};

// =====================================================================
// 🌸 ÜRÜN YORUMLARI TİPLERİ
// =====================================================================

/**
 * Ürün yorumu
 */
export type Review = {
  id: string;
  product_id: string;
  user_id?: string | null;
  user_name: string;
  rating: number;
  comment: string;
  photo_url?: string | null;
  is_approved: boolean;
  created_at: string;
  updated_at: string;
};

/**
 * Ürün için yorum istatistikleri
 */
export type ReviewStats = {
  averageRating: number;
  totalReviews: number;
  ratingDistribution: Record<number, number>; // {1: 5, 2: 3, 3: 10, 4: 20, 5: 30}
};

// =====================================================================
// 🌸 ACTIVITY LOG TİPLERİ
// =====================================================================

export type ActivityLogAction =
  | 'login'
  | 'logout'
  | 'order_created'
  | 'order_updated'
  | 'order_cancelled'
  | 'product_created'
  | 'product_updated'
  | 'product_deleted'
  | 'category_created'
  | 'category_updated'
  | 'category_deleted'
  | 'admin_role_changed'
  | 'user_created'
  | 'user_updated'
  | 'user_deleted'
  | 'review_created'
  | 'review_approved'
  | 'review_deleted'
  | 'coupon_created'
  | 'coupon_updated'
  | 'coupon_deleted'
  | 'campaign_created'
  | 'campaign_updated'
  | 'campaign_deleted'
  | 'shipping_rule_created'
  | 'shipping_rule_updated'
  | 'shipping_rule_deleted'
  | 'wiki_entry_created'
  | 'wiki_entry_updated'
  | 'wiki_entry_deleted'
  | 'faq_created'
  | 'faq_updated'
  | 'faq_deleted';

export type ActivityLog = {
  id: string;
  user_id: string | null;
  user_email: string | null;
  action: ActivityLogAction;
  entity_type: string | null;
  entity_id: string | null;
  details: Record<string, any>;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
};
