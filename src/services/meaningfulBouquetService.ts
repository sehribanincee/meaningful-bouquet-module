/**
 * "Kendi Buketini Daha Anlamlı Yarat" — akış mantığı
 * Gerçek envanter (ftsmqcgzpzjcebrdhysw): stem_flowers / wrappers / vases
 * Hayali SKU yok; min. 3 sap; şeffaf tahmin + kart aksiyonları
 */
import { supabase } from '../supabaseClient';
import type {
  StemFlowerDB,
  BouquetWrapperDB,
  BouquetVaseDB,
} from './customBouquetService';
import type {
  MeaningfulBouquetIntent,
  BouquetPurposeOption,
  BouquetRecipientOption,
  BouquetColorPreference,
  BouquetSeasonalCharacter,
  BouquetStemBudgetBand,
  GreetingCardTone,
  BouquetStylePreference,
  BouquetArrangementPreference,
  BouquetScentPreference,
  BouquetAvoidancePreference,
  TransparentPrediction,
  InventoryMatchResult,
  StemFlowerMatchHints,
  CustomBouquetLineItem,
  Product,
  CustomBouquetDetails,
  GreetingCardHistoryEntry,
} from '../types';

export const MIN_STEMS = 3;

export const PURPOSE_OPTIONS: BouquetPurposeOption[] = [
  'Cenaze',
  'Tebrik',
  'Doğum Günü',
  'Terfi',
  'Mezuniyet',
  'Sadece İçten Kutlama',
  'Özür',
];

export const RECIPIENT_OPTIONS: BouquetRecipientOption[] = [
  'Sevgilisi',
  'Annesi',
  'Arkadaşı',
  'İş Arkadaşı',
  'Akraba',
];

export const COLOR_OPTIONS: BouquetColorPreference[] = [
  'Pembe / Pudra',
  'Kırmızı / Bordo',
  'Beyaz / Krem',
  'Sarı / Turuncu',
  'Mor / Lila',
  'Pastel Tonlar',
  'Canlı Karışık',
];

export const SEASON_OPTIONS: BouquetSeasonalCharacter[] = [
  'Yaz İnsanı',
  'Kış İnsanı',
  'İkisinin Dengesi / Emin Değilim',
];

export const STEM_BAND_OPTIONS: BouquetStemBudgetBand[] = [
  'Mini / Zarif (3–5 sap)',
  'Orta / Dengeli (6–9 sap)',
  'Gösterişli (10+ sap)',
  'Bütçe Bandı',
];

export const CARD_TONE_OPTIONS: GreetingCardTone[] = [
  'Samimi',
  'Şiirsel',
  'Kısa & Zarif',
  'Resmi',
];

export const STYLE_OPTIONS: BouquetStylePreference[] = [
  'Sade ve doğal',
  'Gösterişli ve iddialı',
  'Romantik ve zarif',
  'Modern ve minimal',
  'Neşeli ve enerjik',
];

export const ARRANGEMENT_OPTIONS: BouquetArrangementPreference[] = [
  'Düzenli & klasik',
  'Doğal & dağınık',
  'Fark etmez',
];

export const SCENT_OPTIONS: BouquetScentPreference[] = [
  'Mis kokulu olsun',
  'Hafif kokulu olsun',
  'Kokusuz / hassas olsun',
];

export const AVOIDANCE_OPTIONS: BouquetAvoidancePreference[] = [
  'Koyu/sönük tonlar sevmez',
  'Çok yapay/abartılı sevmez',
  'Kırmızı sevmez',
  'Bilmiyorum',
];

export type MeaningfulFlowStep =
  | 'purpose'
  | 'recipient'
  | 'color'
  | 'season'
  | 'stemBudget'
  | 'cardTone'
  | 'taste'
  | 'review'
  | 'preview';

export type MeaningfulInventoryBundle = {
  stems: StemFlowerDB[];
  wrappers: BouquetWrapperDB[];
  vases: BouquetVaseDB[];
};

export type CuratedStemPick = {
  flower: StemFlowerDB;
  quantity: number;
  meaningHint: string;
  /** Gerçek stem_flowers.image_url; yoksa null (yedek görsel yok) */
  imageUrl: string | null;
  unitPrice: number;
};

export type CuratedBouquetPreview = {
  picks: CuratedStemPick[];
  wrapper: BouquetWrapperDB | null;
  vase: BouquetVaseDB | null;
  /** Niyetin düzen tercihi; demet sahnesindeki yelpaze açıklığını belirler */
  arrangement: BouquetArrangementPreference | null;
  totalStems: number;
  flowersTotal: number;
  wrapperPrice: number;
  vasePrice: number;
  grandTotal: number;
  match: InventoryMatchResult;
  meaningSummary: string[];
};

export type MeaningfulInventoryLoadResult = {
  bundle: MeaningfulInventoryBundle;
  /** null = sorgu başarılı (stok boş olabilir); dolu = ağ/izin hatası */
  error: string | null;
};

const COLOR_KEYWORDS: Record<BouquetColorPreference, string[]> = {
  'Pembe / Pudra': ['pembe', 'pudra', 'pink', 'blush', 'gül'],
  'Kırmızı / Bordo': ['kırmızı', 'bordo', 'kirmizi', 'red', 'crimson'],
  'Beyaz / Krem': ['beyaz', 'krem', 'white', 'cream', 'ivory', 'lily', 'zambak'],
  'Sarı / Turuncu': ['sarı', 'sari', 'turuncu', 'yellow', 'orange', 'ayçiçek', 'aycicek'],
  'Mor / Lila': ['mor', 'lila', 'lavender', 'eflatun', 'violet', 'lavanta'],
  'Pastel Tonlar': ['pastel', 'açık', 'acik', 'soft', 'pudra'],
  'Canlı Karışık': [],
};

function normalize(text: string): string {
  return (text || '')
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function flowerText(f: StemFlowerDB): string {
  return normalize(`${f.name} ${f.category || ''}`);
}

function stockedStems(stems: StemFlowerDB[]): StemFlowerDB[] {
  return stems.filter((s) => s.is_active && Number(s.stock) > 0);
}

export function targetStemCount(intent: MeaningfulBouquetIntent): number {
  switch (intent.stemBudgetBand) {
    case 'Mini / Zarif (3–5 sap)':
      return 4;
    case 'Orta / Dengeli (6–9 sap)':
      return 7;
    case 'Gösterişli (10+ sap)':
      return 11;
    case 'Bütçe Bandı':
      return MIN_STEMS;
    default:
      return MIN_STEMS;
  }
}

export function getVisibleTasteSteps(intent: MeaningfulBouquetIntent): Array<'style' | 'arrangement' | 'scent' | 'avoidance'> {
  const steps: Array<'style' | 'arrangement' | 'scent' | 'avoidance'> = [];
  if (!intent.purpose) return steps;

  if (intent.purpose === 'Cenaze' || intent.purpose === 'Özür') {
    steps.push('style', 'scent');
  } else if (intent.purpose === 'Doğum Günü' || intent.purpose === 'Mezuniyet' || intent.purpose === 'Tebrik') {
    steps.push('style', 'arrangement', 'scent', 'avoidance');
  } else {
    steps.push('style', 'scent', 'avoidance');
  }
  return steps;
}

export function getNextCriticalQuestion(intent: MeaningfulBouquetIntent): string | null {
  if (!intent.purpose) return 'Gönderim amacını seçer misin? (Cenaze, Doğum Günü, Özür…)';
  if (!intent.recipient && !intent.recipientCustom?.trim()) {
    return 'Buket kime gidecek? (Sevgilisi, Annesi, Arkadaşı…) veya özel alıcı yaz.';
  }
  if (!intent.colorPreference && !intent.colorFreeText?.trim()) {
    return 'Renk tercihini seçer misin, yoksa serbest renk yazar mısın?';
  }
  if (!intent.seasonalCharacter) {
    return 'Alıcı daha çok Yaz İnsanı, Kış İnsanı mı, yoksa dengede / emin değil misin?';
  }
  if (!intent.stemBudgetBand) {
    return 'Sap adedi veya bütçe bandını seç (en az 3 sap).';
  }
  if (!intent.cardTone) {
    return 'Tebrik kartı tonunu seç: Samimi, Şiirsel, Kısa & Zarif veya Resmi.';
  }
  return null;
}

export function buildTransparentPrediction(intent: MeaningfulBouquetIntent): TransparentPrediction | null {
  const fields: TransparentPrediction['fields'] = {};
  const reasons: string[] = [];

  const recipientLabel = intent.recipientCustom?.trim() || intent.recipient || '';
  const avoidances = intent.taste?.avoidances || [];
  const avoidsRed = avoidances.includes('Kırmızı sevmez');
  const avoidsDark = avoidances.includes('Koyu/sönük tonlar sevmez');

  // 1. Renk tahmini (amaç, alıcı, karakter ve kaçınılanlara göre canlı değişir)
  if (!intent.colorPreference && !intent.colorFreeText?.trim() && (intent.purpose || intent.recipient || intent.seasonalCharacter)) {
    if (intent.purpose === 'Cenaze' || intent.purpose === 'Özür') {
      fields.colorPreference = 'Beyaz / Krem';
      reasons.push(`“${intent.purpose}” amacına uygun sade ve saygılı Beyaz/Krem tonu öne çıkıyor.`);
    } else if (intent.recipient === 'Sevgilisi' && !avoidsRed) {
      fields.colorPreference = 'Kırmızı / Bordo';
      reasons.push('Alıcı “Sevgilisi” olarak seçildiği için romantik Kırmızı/Bordo tonu öne çıkıyor.');
    } else if (intent.seasonalCharacter === 'Yaz İnsanı' || intent.purpose === 'Doğum Günü') {
      fields.colorPreference = avoidsDark ? 'Canlı Karışık' : 'Sarı / Turuncu';
      reasons.push('Yaz/kutlama enerjisine göre ferah ve canlı bir renk seçimi öngörülüyor.');
    } else if (intent.seasonalCharacter === 'Kış İnsanı') {
      fields.colorPreference = avoidsDark ? 'Pastel Tonlar' : 'Mor / Lila';
      reasons.push('Kış karakterine yakışan daha derin ve sakin bir palet öneriliyor.');
    } else {
      fields.colorPreference = 'Pastel Tonlar';
      reasons.push('Mevcut seçimlere göre dengeli ve yumuşak Pastel Tonlar öneriliyor.');
    }
  }

  // 2. Mevsimsel karakter tahmini (alıcı ve amaca göre değişir)
  if (!intent.seasonalCharacter && (intent.purpose || intent.recipient)) {
    if (intent.purpose === 'Cenaze' || intent.purpose === 'Özür') {
      fields.seasonalCharacter = 'Kış İnsanı';
      reasons.push('Duygunun sakin ve derin tonu “Kış İnsanı” çizgisiyle eşleşiyor.');
    } else if (intent.purpose === 'Doğum Günü' || intent.purpose === 'Mezuniyet' || intent.purpose === 'Terfi' || intent.recipient === 'Arkadaşı') {
      fields.seasonalCharacter = 'Yaz İnsanı';
      reasons.push('Kutlama/arkadaşlık enerjisi “Yaz İnsanı” ferahlığına daha yakın.');
    } else {
      fields.seasonalCharacter = 'İkisinin Dengesi / Emin Değilim';
      reasons.push('İki uç arasında dengeli bir karakter tahmini oluşturuldu.');
    }
  }

  // 3. Adet / bütçe bandı tahmini (amaca ve alıcıya göre değişir)
  if (!intent.stemBudgetBand && (intent.purpose || intent.recipient)) {
    if (intent.recipient === 'Sevgilisi' || intent.purpose === 'Mezuniyet' || intent.purpose === 'Terfi') {
      fields.stemBudgetBand = 'Orta / Dengeli (6–9 sap)';
      reasons.push(`${recipientLabel || intent.purpose} için dengeli 6–9 sap bandı uygun görünüyor.`);
    } else if (intent.purpose === 'Cenaze' || intent.purpose === 'Özür') {
      fields.stemBudgetBand = 'Mini / Zarif (3–5 sap)';
      reasons.push('Abartıdan uzak, zarif bir duruş için 3–5 sap bandı (min. 3 sap) öneriliyor.');
    } else {
      fields.stemBudgetBand = 'Orta / Dengeli (6–9 sap)';
      reasons.push('Standart ve dengeli bir aranjman için 6–9 sap bandı öneriliyor.');
    }
  }

  // 4. Kart tonu tahmini (amaç ve alıcı bağlamına göre değişir)
  if (!intent.cardTone && (intent.purpose || intent.recipient)) {
    if (intent.purpose === 'Cenaze' || intent.recipient === 'İş Arkadaşı') {
      fields.cardTone = 'Resmi';
      reasons.push('Bağlam ölçülü ve saygılı bir ifade gerektirdiği için Resmi kart tonu öneriliyor.');
    } else if (intent.recipient === 'Sevgilisi') {
      fields.cardTone = 'Şiirsel';
      reasons.push('Yakınlık ve duygusal derinlik için Şiirsel kart tonu öne çıkıyor.');
    } else if (intent.purpose === 'Özür') {
      fields.cardTone = 'Samimi';
      reasons.push('İçten bir özür için yapmacık olmayan Samimi ton öneriliyor.');
    } else {
      fields.cardTone = 'Samimi';
      reasons.push('Doğal ve sıcak bir mesaj için Samimi ton öneriliyor.');
    }
  }

  // 5. Tarz tahmini (alıcı, amaç, koku ve kaçınılanlara göre dinamik)
  if (!intent.taste?.style && (intent.purpose || intent.recipient || intent.taste?.scent || avoidances.length > 0)) {
    const style: BouquetStylePreference =
      intent.purpose === 'Cenaze' || intent.purpose === 'Özür' || intent.taste?.scent === 'Kokusuz / hassas olsun'
        ? 'Sade ve doğal'
        : intent.recipient === 'Sevgilisi'
          ? 'Romantik ve zarif'
          : intent.purpose === 'Doğum Günü' || intent.seasonalCharacter === 'Yaz İnsanı'
            ? 'Neşeli ve enerjik'
            : 'Sade ve doğal';
    fields.taste = { ...(intent.taste || {}), style };
    reasons.push(`Seçimlerine göre “${style}” tarzı öne çıkıyor.`);
  }

  if (reasons.length === 0) return null;

  const signature = JSON.stringify({
    purpose: intent.purpose || '',
    recipient: intent.recipient || '',
    recipientCustom: intent.recipientCustom || '',
    colorPreference: intent.colorPreference || '',
    colorFreeText: intent.colorFreeText || '',
    seasonalCharacter: intent.seasonalCharacter || '',
    stemBudgetBand: intent.stemBudgetBand || '',
    cardTone: intent.cardTone || '',
    taste: intent.taste || {},
    fields,
  });

  return {
    id: `pred-${signature}`,
    fields,
    rationale: reasons.join(' '),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
}

export function applyPredictionToIntent(
  intent: MeaningfulBouquetIntent,
  prediction: TransparentPrediction,
  mode: 'accepted' | 'edited' | 'rejected',
): MeaningfulBouquetIntent {
  if (mode === 'rejected') {
    return { ...intent, transparentPrediction: { ...prediction, status: 'rejected' } };
  }
  const f = prediction.fields;
  return {
    ...intent,
    purpose: intent.purpose ?? f.purpose,
    purposeNote: intent.purposeNote ?? f.purposeNote,
    recipient: intent.recipient ?? f.recipient,
    recipientCustom: intent.recipientCustom ?? f.recipientCustom,
    colorPreference: intent.colorPreference ?? f.colorPreference,
    colorFreeText: intent.colorFreeText ?? f.colorFreeText,
    seasonalCharacter: intent.seasonalCharacter ?? f.seasonalCharacter,
    stemBudgetBand: intent.stemBudgetBand ?? f.stemBudgetBand,
    budgetAmountTry: intent.budgetAmountTry ?? f.budgetAmountTry,
    cardTone: intent.cardTone ?? f.cardTone,
    taste: { ...(f.taste || {}), ...(intent.taste || {}) },
    transparentPrediction: { ...prediction, status: mode },
  };
}

function scoreFlower(flower: StemFlowerDB, intent: MeaningfulBouquetIntent): number {
  let score = 0;
  const text = flowerText(flower);

  if (intent.colorPreference && intent.colorPreference !== 'Canlı Karışık') {
    const keys = COLOR_KEYWORDS[intent.colorPreference] || [];
    if (keys.some((k) => text.includes(normalize(k)))) score += 5;
  }
  if (intent.colorFreeText?.trim()) {
    const free = normalize(intent.colorFreeText);
    if (free && text.includes(free)) score += 4;
  }

  const avoid = intent.taste?.avoidances || [];
  if (avoid.includes('Kırmızı sevmez')) {
    if (COLOR_KEYWORDS['Kırmızı / Bordo'].some((k) => text.includes(normalize(k)))) score -= 8;
  }
  if (avoid.includes('Koyu/sönük tonlar sevmez')) {
    if (/(bordo|koyu|siyah|dark)/.test(text)) score -= 3;
  }

  if (intent.purpose === 'Cenaze' || intent.purpose === 'Özür') {
    if (/(beyaz|krem|zambak|lily|sade)/.test(text)) score += 3;
    if (/(neon|parlak|karisik|karışık)/.test(text)) score -= 2;
  }
  if (intent.seasonalCharacter === 'Yaz İnsanı') {
    if (/(sari|sarı|turuncu|canli|güneş|gunes|yaz)/.test(text)) score += 2;
  }
  if (intent.seasonalCharacter === 'Kış İnsanı') {
    if (/(beyaz|krem|bordo|lavanta|kis|kış)/.test(text)) score += 2;
  }

  // Hafif çeşitlilik: daha ucuz / stoklu tercih
  score += Math.min(2, Number(flower.stock) / 20);
  return score;
}

function stemImageUrl(flower: StemFlowerDB): string | null {
  const url = (flower.image_url || '').trim();
  return url || null;
}

function makePick(flower: StemFlowerDB, quantity: number, intent: MeaningfulBouquetIntent): CuratedStemPick {
  return {
    flower,
    quantity,
    meaningHint: meaningForFlower(flower, intent),
    imageUrl: stemImageUrl(flower),
    unitPrice: Number(flower.price) || 0,
  };
}

function meaningForFlower(flower: StemFlowerDB, intent: MeaningfulBouquetIntent): string {
  const name = flower.name;
  if (intent.purpose === 'Cenaze') return `${name}: saygı ve anma`;
  if (intent.purpose === 'Özür') return `${name}: içtenlik ve yumuşaklık`;
  if (intent.purpose === 'Doğum Günü') return `${name}: neşe ve kutlama`;
  if (intent.recipient === 'Sevgilisi') return `${name}: sevgi ve yakınlık`;
  if (intent.recipient === 'Annesi') return `${name}: şükran ve sıcaklık`;
  return `${name}: seçilen amaca uygun jest`;
}

const INVENTORY_LOAD_ERROR = 'Envanter yüklenemedi. Lütfen tekrar dene.';

/**
 * customBouquetService.fetch* imzaları aynı kalır (hata olunca []).
 * Bu yükleyici hatayı boş stoktan ayırır; CustomBouquetPage yoluna dokunmaz.
 * Filtreler fetch* ile aynı: stem/wrapper/vase is_active, sapta ayrıca stock > 0.
 */
export async function loadMeaningfulInventory(): Promise<MeaningfulInventoryLoadResult> {
  const [stemsRes, wrappersRes, vasesRes] = await Promise.all([
    supabase.from('stem_flowers').select('*').eq('is_active', true).order('name', { ascending: true }),
    supabase.from('bouquet_wrappers').select('*').eq('is_active', true),
    supabase.from('bouquet_vases').select('*').eq('is_active', true),
  ]);

  if (stemsRes.error || wrappersRes.error || vasesRes.error) {
    console.error('Anlamlı buket envanteri yüklenemedi:', stemsRes.error || wrappersRes.error || vasesRes.error);
    return {
      bundle: { stems: [], wrappers: [], vases: [] },
      error: INVENTORY_LOAD_ERROR,
    };
  }

  const stems = (stemsRes.data || []) as StemFlowerDB[];
  const wrappers = (wrappersRes.data || []) as BouquetWrapperDB[];
  const vases = (vasesRes.data || []) as BouquetVaseDB[];

  return {
    bundle: {
      stems: stockedStems(stems),
      wrappers: wrappers.filter((w) => w.is_active),
      vases: vases.filter((v) => v.is_active),
    },
    error: null,
  };
}

const WIKI_MEANING_GAP =
  'Wiki anlamı stem_flowers kaydında yok (wiki ürün kartına bağlı). B5 onayı olmadan okunmadı; anlam satırı şablon notudur.';

/**
 * Net şema notu: koku, “Çok yapay/abartılı sevmez” ve Wiki anlamı
 * `stem_flowers` satırında ve mevcut akış şemasında yok.
 * Yalnızca “eşleştirilmedi” raporu üretir; SKU skoru veya uydurma etiket yok.
 * Wiki okuma (`supabaseData` / `wiki_entries`) ve B5 şema bağlantısı açılmaz.
 */
export function reportMissingStemMetadata(intent: MeaningfulBouquetIntent): {
  hints: StemFlowerMatchHints;
  schemaGaps: string[];
} {
  const unavailableSchemaFields: NonNullable<StemFlowerMatchHints['unavailableSchemaFields']> = ['wikiMeaning'];
  const schemaGaps = [WIKI_MEANING_GAP];

  if (intent.taste?.scent) {
    unavailableSchemaFields.push('scent');
    schemaGaps.push('Koku tercihi stem_flowers şemasında yok. SKU elemesine katılmadı.');
  }
  if (intent.taste?.avoidances?.includes('Çok yapay/abartılı sevmez')) {
    unavailableSchemaFields.push('artificialAvoidance');
    schemaGaps.push('“Çok yapay/abartılı sevmez” için stem_flowers alanında kayıt yok. SKU elemesine katılmadı.');
  }

  return { hints: { unavailableSchemaFields }, schemaGaps };
}

export function curateBouquetFromInventory(
  intent: MeaningfulBouquetIntent,
  inventory: MeaningfulInventoryBundle,
): CuratedBouquetPreview {
  const unavailableRequests: string[] = [];
  const nearestAlternatives: InventoryMatchResult['nearestAlternatives'] = [];
  const { schemaGaps } = reportMissingStemMetadata(intent);
  const available = stockedStems(inventory.stems);
  const gapNote = schemaGaps.join(' ');

  if (available.length === 0) {
    return {
      picks: [],
      wrapper: null,
      vase: null,
      arrangement: intent.taste?.arrangement ?? null,
      totalStems: 0,
      flowersTotal: 0,
      wrapperPrice: 0,
      vasePrice: 0,
      grandTotal: 0,
      match: {
        ok: false,
        selectedStemFlowerIds: [],
        totalStems: 0,
        meetsMinStemRule: false,
        unavailableRequests: ['Aktif ve stoklu sap çiçeği bulunamadı'],
        nearestAlternatives: [],
        schemaGaps,
        notes: `Mağaza envanterinde uygun stem_flowers kaydı yok; hayali çiçek eklenmedi. ${gapNote}`,
      },
      meaningSummary: [],
    };
  }

  const desired = Math.max(MIN_STEMS, targetStemCount(intent));
  let pool = [...available].sort((a, b) => scoreFlower(b, intent) - scoreFlower(a, intent));

  // Renk talebi hiç kimseyle örtüşmezse açıkça belirt + en yakın gerçek alternatif
  if (intent.colorPreference && intent.colorPreference !== 'Canlı Karışık') {
    const keys = COLOR_KEYWORDS[intent.colorPreference] || [];
    const colorHits = available.filter((f) => keys.some((k) => flowerText(f).includes(normalize(k))));
    if (colorHits.length === 0 && keys.length > 0) {
      unavailableRequests.push(
        `İstenen renk “${intent.colorPreference}” için stokta eşleşen aktif çiçek bulunamadı`,
      );
      const alt = pool[0];
      if (alt) {
        nearestAlternatives.push({
          stemFlowerId: alt.id,
          name: alt.name,
          reason: 'Gerçek envanterden en yüksek uyum skorlu alternatif',
        });
      }
    } else if (colorHits.length > 0) {
      pool = [
        ...colorHits.sort((a, b) => scoreFlower(b, intent) - scoreFlower(a, intent)),
        ...pool.filter((p) => !colorHits.find((c) => c.id === p.id)),
      ];
    }
  }

  if (intent.colorFreeText?.trim()) {
    const free = normalize(intent.colorFreeText);
    const freeHits = available.filter((f) => flowerText(f).includes(free));
    if (freeHits.length === 0) {
      unavailableRequests.push(`Serbest renk/çiçek isteği “${intent.colorFreeText}” stokta/katalogda yok`);
      if (pool[0]) {
        nearestAlternatives.push({
          stemFlowerId: pool[0].id,
          name: pool[0].name,
          reason: 'Serbest istek karşılanamadı; stoktan en yakın gerçek seçenek',
        });
      }
    }
  }

  // Bütçe bandı: mümkünse toplamı yaklaşık bütçeye yaklaştır
  const budgetCap = intent.stemBudgetBand === 'Bütçe Bandı' ? intent.budgetAmountTry : undefined;

  const picks: CuratedStemPick[] = [];
  let remaining = desired;
  let flowersTotal = 0;

  for (const flower of pool) {
    if (remaining <= 0) break;
    const maxTake = Math.min(remaining, Number(flower.stock), intent.taste?.style === 'Sade ve doğal' ? 3 : 5);
    if (maxTake <= 0) continue;
    let take = Math.max(1, Math.min(maxTake, remaining <= 3 && picks.length === 0 ? Math.min(3, maxTake) : Math.min(2, maxTake)));

    if (budgetCap && flowersTotal + flower.price * take > budgetCap && take > 1) {
      take = 1;
    }
    if (budgetCap && flowersTotal + flower.price * take > budgetCap && picks.length >= MIN_STEMS) {
      break;
    }

    picks.push(makePick(flower, take, intent));
    flowersTotal += flower.price * take;
    remaining -= take;
  }

  // Min 3 sap: stok yetmiyorsa eldekiyle doldur, uydurma
  let totalStems = picks.reduce((s, p) => s + p.quantity, 0);
  if (totalStems < MIN_STEMS) {
    for (const flower of pool) {
      if (totalStems >= MIN_STEMS) break;
      const existing = picks.find((p) => p.flower.id === flower.id);
      const used = existing?.quantity || 0;
      const canAdd = Number(flower.stock) - used;
      if (canAdd <= 0) continue;
      const add = Math.min(canAdd, MIN_STEMS - totalStems);
      if (existing) existing.quantity += add;
      else picks.push(makePick(flower, add, intent));
      flowersTotal += flower.price * add;
      totalStems += add;
    }
  }

  totalStems = picks.reduce((s, p) => s + p.quantity, 0);
  flowersTotal = picks.reduce((s, p) => s + p.flower.price * p.quantity, 0);

  // Wrapper / vase: gerçek aktif kayıtlardan; yoksa null (uydurma yok)
  let wrapper: BouquetWrapperDB | null = inventory.wrappers[0] || null;
  if (intent.purpose === 'Cenaze' || intent.taste?.style === 'Sade ve doğal') {
    const plain = inventory.wrappers.find((w) => /beyaz|krem|sade|natura|kraft/i.test(w.name));
    if (plain) wrapper = plain;
  } else if (intent.taste?.style === 'Gösterişli ve iddialı' || intent.purpose === 'Doğum Günü') {
    const fancy = inventory.wrappers.find((w) => /altın|gold|parlak|premium|şık|sik/i.test(w.name));
    if (fancy) wrapper = fancy;
  }

  let vase: BouquetVaseDB | null = null;
  if (intent.taste?.style === 'Romantik ve zarif' || intent.recipient === 'Annesi') {
    vase = inventory.vases[0] || null;
  } else if (inventory.vases.length > 0 && intent.stemBudgetBand === 'Gösterişli (10+ sap)') {
    vase = inventory.vases[0];
  }

  // Ücretsiz / 0 fiyatlı vazo varsa "yok" gibi davranma — gerçek kaydı koru
  const wrapperPrice = wrapper ? Number(wrapper.price) || 0 : 0;
  const vasePrice = vase ? Number(vase.price) || 0 : 0;
  const grandTotal = flowersTotal + wrapperPrice + vasePrice;

  const meetsMin = totalStems >= MIN_STEMS;
  const ok = meetsMin && picks.length > 0;

  return {
    picks,
    wrapper,
    vase,
    arrangement: intent.taste?.arrangement ?? null,
    totalStems,
    flowersTotal,
    wrapperPrice,
    vasePrice,
    grandTotal,
    match: {
      ok,
      selectedStemFlowerIds: picks.map((p) => p.flower.id),
      selectedWrapperId: wrapper?.id ?? null,
      selectedVaseId: vase?.id ?? null,
      totalStems,
      meetsMinStemRule: meetsMin,
      unavailableRequests,
      nearestAlternatives,
      schemaGaps,
      notes: `${
        !meetsMin
          ? 'Stok, minimum 3 sap kuralını karşılamaya yetmedi; hayali çiçek eklenmedi.'
          : unavailableRequests.length
            ? 'Bazı renk/istekler stokta yoktu; gerçek alternatifler kullanıldı.'
            : 'Öneri yalnızca aktif ve stoklu envanter kalemlerinden üretildi.'
      } ${gapNote}`,
    },
    meaningSummary: picks.map((p) => p.meaningHint),
  };
}

/** Kullanıcının ambalaj/vazo seçimini fiyat ve match id’leriyle aynı kayda yazar. */
export function withWrapperVaseSelection(
  preview: CuratedBouquetPreview,
  wrapper: BouquetWrapperDB | null,
  vase: BouquetVaseDB | null,
): CuratedBouquetPreview {
  const wrapperPrice = wrapper ? Number(wrapper.price) || 0 : 0;
  const vasePrice = vase ? Number(vase.price) || 0 : 0;
  return {
    ...preview,
    wrapper,
    vase,
    wrapperPrice,
    vasePrice,
    grandTotal: preview.flowersTotal + wrapperPrice + vasePrice,
    match: {
      ...preview.match,
      selectedWrapperId: wrapper?.id ?? null,
      selectedVaseId: vase?.id ?? null,
    },
  };
}

function getCardRecipientName(intent: MeaningfulBouquetIntent): string {
  const raw = (intent.recipientCustom || '').trim();
  if (!raw) return '';
  const lower = raw.toLocaleLowerCase('tr-TR');
  const blockedLabels = [
    'sevgilisi',
    'sevgilim',
    'annesi',
    'annem',
    'arkadaşı',
    'arkadası',
    'arkadaşım',
    'arkadasim',
    'iş arkadaşı',
    'is arkadasi',
    'akraba',
    'akrabam',
  ];
  return blockedLabels.includes(lower) ? '' : raw;
}

function getRelationshipToneWeight(intent: MeaningfulBouquetIntent): 'romantic' | 'warm_family' | 'friendly' | 'professional' | 'neutral' {
  switch (intent.recipient) {
    case 'Sevgilisi':
      return 'romantic';
    case 'Annesi':
    case 'Akraba':
      return 'warm_family';
    case 'Arkadaşı':
      return 'friendly';
    case 'İş Arkadaşı':
      return 'professional';
    default:
      return 'neutral';
  }
}

export function generateGreetingCardDraft(
  intent: MeaningfulBouquetIntent,
  preview: CuratedBouquetPreview,
): string {
  const recipientName = getCardRecipientName(intent);
  const relTone = getRelationshipToneWeight(intent);
  const namePrefix = recipientName ? `${recipientName}, ` : '';
  const nameSuffix = recipientName ? ` ${recipientName}` : '';
  const flowerBit =
    preview.picks.length > 0
      ? preview.picks
          .slice(0, 2)
          .map((p) => p.flower.name)
          .join(' ve ')
      : 'bu buket';

  const tone = intent.cardTone || (relTone === 'romantic' ? 'Şiirsel' : relTone === 'professional' ? 'Resmi' : 'Samimi');
  const purpose = intent.purpose || 'jest';
  const note = intent.cardSpecialNote?.trim();

  let body = '';
  if (purpose === 'Cenaze') {
    body =
      tone === 'Şiirsel'
        ? `${namePrefix}kaybının yanında sessizce duruyorum. ${flowerBit} ile saygı ve anılarımı paylaşıyorum.`
        : tone === 'Kısa & Zarif'
          ? `${namePrefix}başın sağ olsun. Anılar ve saygıyla.`
          : tone === 'Resmi'
            ? `${recipientName ? `Sayın ${recipientName}, b` : 'B'}aşınızın sağlığı dileğiyle taziyelerimi sunarım.`
            : `${namePrefix}başın sağ olsun. Yanındayım; ${flowerBit} ile saygılarımı iletiyorum.`;
  } else if (purpose === 'Özür') {
    body =
      tone === 'Kısa & Zarif'
        ? `${namePrefix}özür dilerim. Gönlünü almayı umuyorum.`
        : tone === 'Şiirsel'
          ? `${namePrefix}sözlerim yetmese de ${flowerBit} kalbimdeki pişmanlığı taşısın. Affına sığınıyorum.`
          : `${namePrefix}özür dilerim. Seni kırdıysam düzeltmek istiyorum; bu buket içtenliğimin küçük bir ifadesi.`;
  } else if (purpose === 'Doğum Günü') {
    body =
      tone === 'Şiirsel'
        ? `${namePrefix}iyi ki doğdun${nameSuffix}. ${flowerBit} gibi günlerin renklensin.`
        : tone === 'Kısa & Zarif'
          ? `${namePrefix}iyi ki doğdun. Mutluluklar.`
          : tone === 'Resmi'
            ? `${recipientName ? `Sayın ${recipientName}, d` : 'D'}oğum gününüz kutlu olsun. Sağlık ve mutluluk dileklerimle.`
            : relTone === 'romantic'
              ? `${namePrefix}iyi ki doğdun${nameSuffix}! Kalbimi ısıtan varlığın için nice mutlu yıllara.`
              : `${namePrefix}iyi ki doğdun${nameSuffix}! Yeni yaşında güzellikler seninle olsun.`;
  } else if (purpose === 'Terfi' || purpose === 'Mezuniyet' || purpose === 'Tebrik') {
    body =
      tone === 'Resmi'
        ? `${recipientName ? `Sayın ${recipientName}, ${purpose.toLocaleLowerCase('tr-TR')}` : `${purpose}`} vesilesiyle tebriklerimi sunarım. Başarılarının devamını dilerim.`
        : tone === 'Kısa & Zarif'
          ? `${namePrefix}tebrikler! Gurur verici bir adım.`
          : `${namePrefix}tebrikler${nameSuffix}! ${purpose} için ${flowerBit} ile mutluluğunu paylaşıyorum.`;
  } else {
    body =
      tone === 'Şiirsel'
        ? `${namePrefix}${flowerBit} içtenliğimi taşısın; senin için özenle seçildi.`
        : tone === 'Kısa & Zarif'
          ? `${namePrefix}aklımdasın. İyi ki varsın.`
          : tone === 'Resmi'
            ? `${recipientName ? `Sayın ${recipientName}, b` : 'B'}u zarif jesti kabul buyurun.`
            : relTone === 'romantic'
              ? `${namePrefix}bu buketi kalbimden geçen en güzel duygularla sana hazırladım.`
              : `${namePrefix}bu buketi senin için özenle hazırladım. İyi ki varsın.`;
  }

  if (note) body = `${body}\n\n${note}`;
  return body.trim();
}

function capitalizeFirstTr(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toLocaleUpperCase('tr-TR') + trimmed.slice(1);
}

export function transformGreetingCard(
  text: string,
  action: 'shorter' | 'more_emotional' | 'regenerate',
  intent: MeaningfulBouquetIntent,
  preview: CuratedBouquetPreview,
): { text: string; historyEntry: GreetingCardHistoryEntry } {
  const now = new Date().toISOString();
  const recipientName = getCardRecipientName(intent);
  const nameLead = recipientName ? `${recipientName}, ` : '';
  const flowerBit =
    preview.picks.length > 0
      ? preview.picks
          .slice(0, 2)
          .map((p) => p.flower.name)
          .join(' ve ')
      : 'bu buket';
  const purpose = intent.purpose || 'Sadece İçten Kutlama';
  const purposeLower = purpose.toLocaleLowerCase('tr-TR');
  const tone = intent.cardTone || 'Samimi';
  const note = intent.cardSpecialNote?.trim();

  if (action === 'regenerate') {
    const poolsByPurpose: Record<string, string[]> = {
      Cenaze: [
        `${nameLead}bu zor günde kalbim seninle; ${flowerBit} ile saygı ve sevgimi bırakıyorum.`,
        `${nameLead}derin üzüntünü paylaşıyor, ${flowerBit} eşliğinde yanındayım.`,
        `${nameLead}sözcüklerin yetmediği yerde ${flowerBit} ile sessizce yanında duruyorum.`,
        `${nameLead}acını paylaşıyor, güzel anılarla yanında olduğumu bilmeni istiyorum.`,
        `${nameLead}başın sağ olsun; ${flowerBit} ile saygılarımı ve desteğimi iletiyorum.`,
        `${nameLead}bu hüzünlü günde aklım ve kalbim seninle.`,
        `${nameLead}yaşadığın kayıp için çok üzgünüm; ${flowerBit} ile yanındayım.`,
        `${nameLead}sessiz bir saygı ve içten bir dayanışma için ${flowerBit} gönderiyorum.`,
        `${nameLead}acıların paylaşıldıkça hafiflediğine inanıyor, her an yanında olduğumu hatırlatıyorum.`,
        `${nameLead}güzel anıların yaşatacağı teselliyle başın sağ olsun.`,
        `${nameLead}bu zor zamanda yalnız olmadığını bilmeni isterim; saygılarımla.`,
        `${nameLead}${flowerBit} ile huzur ve sabır dileklerimi bırakıyorum.`,
        `${nameLead}üzüntünü içtenlikle paylaşıyor, ihtiyacın olan her anda yanında duruyorum.`,
        `${nameLead}anısına duyduğum saygıyla ${flowerBit} seçtim; başın sağ olsun.`,
        `${nameLead}kelimelerin ağırlaştığı bu anda ${flowerBit} ile yanındayım.`,
        `${nameLead}kalbim seninle atıyor; sabır ve metanet diliyorum.`,
        `${nameLead}bıraktığı izlerin hiç silinmeyeceği inancıyla acını paylaşıyorum.`,
        `${nameLead}${flowerBit} eşliğinde en içten taziyelerimi sunuyorum.`,
        `${nameLead}bugün ve yarın yanında olduğumu bilmeni isterim.`,
        `${nameLead}saygı, sevgi ve derin bir üzüntüyle başın sağ olsun.`,
      ],
      Özür: [
        `${nameLead}kırdıysam gerçekten üzgünüm; ${flowerBit} içtenliğimin küçük bir ifadesi.`,
        `${nameLead}gönlünü yeniden kazanmak isterim, bu buket samimi bir özür niyetiyle geldi.`,
        `${nameLead}hatamın farkındayım; ${flowerBit} ile sana içten bir selam göndermek istedim.`,
        `${nameLead}aramızdaki sıcaklığı korumak istiyorum, içtenlikle özür dilerim.`,
        `${nameLead}seni üzdüğüm için çok pişmanım; affına sığınıyorum.`,
        `${nameLead}sözlerimle incittiysem ${flowerBit} gönlünü alsın isterim.`,
        `${nameLead}değerin benim için çok büyük; yaptığım yanlış için özür dilerim.`,
        `${nameLead}aramızdaki bağı yeniden yumuşatmak için ${flowerBit} seçtim.`,
        `${nameLead}dikkatsizliğim için üzgünüm; samimiyetimi kabul etmeni dilerim.`,
        `${nameLead}birlikte kurduğumuz güzellikler hatırına özür dilerim.`,
        `${nameLead}seni kırmak hiç istemezdim; ${flowerBit} ile gönlünü almak istiyorum.`,
        `${nameLead}hatamı telafi etmek için buradayım; çok üzgünüm.`,
        `${nameLead}içten bir özür ve sıcak bir tebessüm umuduyla ${flowerBit} gönderiyorum.`,
        `${nameLead}kırgınlıkların aramızda yer etmesini istemiyorum; özür dilerim.`,
        `${nameLead}duygularını incittiysem gerçekten üzgünüm, affını diliyorum.`,
        `${nameLead}${flowerBit} ile mahcubiyetimi ve iyi niyetimi paylaşıyorum.`,
        `${nameLead}anlayışına sığınıyor, içtenlikle özür diliyorum.`,
        `${nameLead}seninle aramızdaki huzur benim için her şeyden önemli; üzgünüm.`,
        `${nameLead}küçük bir adımla da olsa gönlünü almak istedim; özür dilerim.`,
        `${nameLead}tüm samimiyetimle özür diler, yeniden gülümsemeni umarım.`,
      ],
      'Doğum Günü': [
        `${nameLead}yeni yaşında yüzünden gülümseme eksik olmasın; iyi ki doğdun!`,
        `${nameLead}${flowerBit} kadar taze ve umut dolu bir yaş dilerim, iyi ki varsın!`,
        `${nameLead}hayatının her yeni sayfası sana mutluluk getirsin, doğum günün kutlu olsun!`,
        `${nameLead}bugün senin günün; ${flowerBit} ile nice güzel yaşlara!`,
        `${nameLead}yeni yaşın sağlık, huzur ve bolca neşe getirsin; iyi ki doğdun!`,
        `${nameLead}dilediğin tüm güzelliklerin kapını çalacağı bir yıl olsun!`,
        `${nameLead}varlığın hayatımıza ışık katıyor; doğum günün kutlu olsun!`,
        `${nameLead}${flowerBit} gibi içini ısıtan sürprizlerle dolu bir yaş dilerim!`,
        `${nameLead}yeni yaşında hayallerine bir adım daha yaklaşmanı dilerim!`,
        `${nameLead}iyi ki doğdun, iyi ki hayatımızdasın; nice mutlu yıllara!`,
        `${nameLead}her günü keyifli ve anlamlı bir yeni yaş dilerim!`,
        `${nameLead}bugün senin için ${flowerBit} seçtim; mutluluğun daim olsun!`,
        `${nameLead}yeni yaşında kalbinden geçen tüm dilekler gerçek olsun!`,
        `${nameLead}sağlıklı, dingin ve neşe dolu nice yaşlara!`,
        `${nameLead}doğum günün kutlu olsun; yeni yaşın sana çok yakışsın!`,
        `${nameLead}güzel anıların çoğalacağı harika bir yıl dilerim!`,
        `${nameLead}${flowerBit} eşliğinde en sıcak doğum günü dileklerimi gönderiyorum!`,
        `${nameLead}yeni yaşında enerjin ve umudun hiç eksilmesin!`,
        `${nameLead}iyi ki doğdun; her yeni günün bir öncekinden güzel olsun!`,
        `${nameLead}mutlulukla, sevgiyle ve sağlıkla nice güzel yaşlara!`,
      ],
    };

    const poolsByTone: Record<string, string[]> = {
      Şiirsel: [
        `${nameLead}${flowerBit} içten bir selam gibi uzansın sana bugün.`,
        `${nameLead}zamanın akışında ${flowerBit} ile zarif bir iz bırakmak istedim.`,
        `${nameLead}kalbimden geçen en sade ve güzel dileklerle bu buketi seçtim.`,
        `${nameLead}${flowerBit} eşliğinde sana huzurlu ve anlamlı bir gün dilerim.`,
        `${nameLead}günün sessizliğinde ${flowerBit} taze bir nefes gibi gelsin.`,
        `${nameLead}kelimelerin yetmediği yerde ${flowerBit} anlatsın duygularımı.`,
        `${nameLead}ışığın ve zarafetinle aydınlanan günlere ${flowerBit} eşlik etsin.`,
        `${nameLead}içten bir tebessümün izinde ${flowerBit} gönderiyorum.`,
        `${nameLead}her yaprağında ayrı bir iyi dilek taşıyan ${flowerBit} seninle olsun.`,
        `${nameLead}bugüne nazik bir dokunuş bırakmak için ${flowerBit} seçtim.`,
        `${nameLead}kalpten kalbe uzanan sessiz bir selam gibi ${flowerBit} uzansın.`,
        `${nameLead}güzelliklerin çoğaldığı bir anın hatırası olsun ${flowerBit}.`,
        `${nameLead}ruha ferahlık veren bir esinti gibi ${flowerBit} gelsin.`,
        `${nameLead}en duru dileklerimle bir araya gelen ${flowerBit} sana emanet.`,
        `${nameLead}zamanın yavaşladığı o güzel anlarda ${flowerBit} yanında olsun.`,
        `${nameLead}içtenliğimin en zarif haliyle ${flowerBit} sunuyorum.`,
        `${nameLead}umudun ve dinginliğin rengiyle ${flowerBit} bugünü süslesin.`,
        `${nameLead}sana duyduğum iyi duyguların yansıması olarak ${flowerBit} seçtim.`,
        `${nameLead}ince bir hatır ve sıcak bir dilekle ${flowerBit} gönderiyorum.`,
        `${nameLead}gönlünden geçenlerin çiçek açacağı günlere ${flowerBit} eşlik etsin.`,
      ],
      'Kısa & Zarif': [
        `${nameLead}aklımdasın; ${flowerBit} ile içten bir selam.`,
        `${nameLead}bugün seni düşünerek seçildi. Güzel anılar biriksin.`,
        `${nameLead}kısa bir not, kocaman bir iyi dilek: hep mutlu ol.`,
        `${nameLead}${flowerBit} ile sana zarif bir gülümseme bırakıyorum.`,
        `${nameLead}iyi ki varsın; ${flowerBit} ile güzel dileklerim seninle.`,
        `${nameLead}bugüne küçük ve anlamlı bir dokunuş.`,
        `${nameLead}${flowerBit} ile sade ve içten bir kutlama.`,
        `${nameLead}her şeyin en güzeli seninle olsun.`,
        `${nameLead}seni düşündüren zarif bir anı.`,
        `${nameLead}${flowerBit} ile içten sevgilerimle.`,
        `${nameLead}yeni adımlarında hep mutluluk dilerim.`,
        `${nameLead}bugün senin için ${flowerBit} seçildi.`,
        `${nameLead}kısa, net ve samimi: hep iyi ol.`,
        `${nameLead}${flowerBit} ile huzurlu ve keyifli günler.`,
        `${nameLead}gönlünce geçen güzel günler dilerim.`,
        `${nameLead}içten bir tebessüm için ${flowerBit}.`,
        `${nameLead}başarıların ve mutluluğun daim olsun.`,
        `${nameLead}${flowerBit} ile sıcacık bir selam.`,
        `${nameLead}güzel bir gün, güzel bir başlangıç olsun.`,
        `${nameLead}her anın umut ve neşeyle dolsun.`,
      ],
      Resmi: [
        `${recipientName ? `Sayın ${recipientName}, ${purposeLower}` : purpose} vesilesiyle en içten tebrik ve saygılarımı sunarım.`,
        `${recipientName ? `Sayın ${recipientName}, b` : 'B'}u aranjmanı ${purposeLower} dileklerimle takdim ederim.`,
        `${recipientName ? `Sayın ${recipientName}, y` : 'Y'}eni adımlarınızda başarı ve esenlik dilerim.`,
        `${recipientName ? `Sayın ${recipientName}, d` : 'D'}eğerli anınız için tebriklerimi ve iyi dileklerimi iletirim.`,
        `${recipientName ? `Sayın ${recipientName}, ${purposeLower}` : purpose} dolayısıyla kutlamalarımı sunar, başarılarınızın devamını dilerim.`,
        `${recipientName ? `Sayın ${recipientName}, b` : 'B'}u özel gününüzü ${flowerBit} eşliğinde en içten dileklerimle kutlarım.`,
        `${recipientName ? `Sayın ${recipientName}, y` : 'Y'}eni döneminizde sağlık, mutluluk ve muvaffakiyet dilerim.`,
        `${recipientName ? `Sayın ${recipientName}, ${purposeLower}` : purpose} için en samimi tebriklerimi sunarım.`,
        `${recipientName ? `Sayın ${recipientName}, g` : 'G'}österdiğiniz özveri ve başarı için tebriklerimi iletirim.`,
        `${recipientName ? `Sayın ${recipientName}, b` : 'B'}u anlamlı günü ${purposeLower} dileklerimle kutlarım.`,
        `${recipientName ? `Sayın ${recipientName}, k` : 'K'}ariyer ve yaşam yolculuğunuzda nice başarılar dilerim.`,
        `${recipientName ? `Sayın ${recipientName}, ${flowerBit}` : capitalizeFirstTr(flowerBit)} ile en saygılı tebriklerimi sunarım.`,
        `${recipientName ? `Sayın ${recipientName}, y` : 'Y'}eni sorumluluk ve başarılarınızda esenlikler dilerim.`,
        `${recipientName ? `Sayın ${recipientName}, b` : 'B'}ugünkü mutluluğunuzu en içten dileklerimle paylaşırım.`,
        `${recipientName ? `Sayın ${recipientName}, ${purposeLower}` : purpose} vesilesiyle saygı ve tebriklerimi sunarım.`,
        `${recipientName ? `Sayın ${recipientName}, h` : 'H'}er daim sağlık ve başarı dileklerimle.`,
        `${recipientName ? `Sayın ${recipientName}, b` : 'B'}u özel an için en iyi dileklerimi iletirim.`,
        `${recipientName ? `Sayın ${recipientName}, ${purposeLower}` : purpose} sürecinde başarılarınızın artarak devamını dilerim.`,
        `${recipientName ? `Sayın ${recipientName}, z` : 'Z'}arif bir kutlama vesilesiyle saygılarımı sunarım.`,
        `${recipientName ? `Sayın ${recipientName}, y` : 'Y'}eni başlangıçlarınızın hayırlı ve başarılı olmasını dilerim.`,
      ],
      Samimi: [
        `${nameLead}${purposeLower} için ${flowerBit} seçtim; mutluluğun daim olsun!`,
        `${nameLead}bugünü kutlamak için ${flowerBit} ile yanındayım, harika bir dönem dilerim!`,
        `${nameLead}${flowerBit} kadar içten dileklerle bu özel anını kutluyorum!`,
        `${nameLead}senin adına çok sevindim; ${flowerBit} ile güzel dileklerimi yolluyorum!`,
        `${nameLead}bu güzel anında ${flowerBit} ile mutluluğuna ortak oluyorum!`,
        `${nameLead}emeklerinin karşılığını aldığın bu günde ${flowerBit} seninle!`,
        `${nameLead}içimden geldi, ${flowerBit} ile sana kocaman bir tebrik göndermek istedim!`,
        `${nameLead}bugün senin için çok mutlu oldum; nice güzel başarılara!`,
        `${nameLead}${flowerBit} eşliğinde tüm içten dileklerimi paylaşıyorum!`,
        `${nameLead}bu özel günü ${flowerBit} ile kutlamak istedim, hep böyle güzel olsun!`,
        `${nameLead}seninle gurur duyuyorum; ${flowerBit} ile en sıcak dileklerim seninle!`,
        `${nameLead}bugünkü sevincine ${flowerBit} ile eşlik etmek istedim!`,
        `${nameLead}harika bir adım daha; ${flowerBit} ile mutluluklar dilerim!`,
        `${nameLead}gülümsemeni görmek beni de mutlu ediyor; ${flowerBit} senin için!`,
        `${nameLead}bu güzel habere ${flowerBit} ile içten bir kutlama ekliyorum!`,
        `${nameLead}yeni sayfan sana şans, sağlık ve bolca keyif getirsin!`,
        `${nameLead}senin adına çok heyecanlıyım; ${flowerBit} ile tebrikler!`,
        `${nameLead}içtenlikle kutluyor, ${flowerBit} ile güzel dileklerimi iletiyorum!`,
        `${nameLead}bugününü ${flowerBit} ile daha da anlamlı kılmak istedim!`,
        `${nameLead}her daim yanında olduğumu bil; ${flowerBit} ile sevgiler!`,
      ],
    };

    const rawPool = poolsByPurpose[purpose] || poolsByTone[tone] || poolsByTone.Samimi;
    const candidates = rawPool.map((line) => {
      const formatted = capitalizeFirstTr(line);
      return note ? `${formatted}\n\n${note}` : formatted;
    });

    const usedSet = new Set(
      [text, ...preview.meaningSummary]
        .map((s) => s.trim())
        .filter(Boolean),
    );
    const freshCandidates = candidates.filter((c) => !usedSet.has(c.trim()));
    const sourcePool = freshCandidates.length > 0 ? freshCandidates : candidates;
    const picked = sourcePool[Math.floor(Math.random() * sourcePool.length)].trim();

    return {
      text: picked,
      historyEntry: { action: 'regenerate', text: picked, createdAt: now },
    };
  }

  if (action === 'shorter') {
    const sentences = text
      .split(/(?<=[.!?…])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const short = capitalizeFirstTr((sentences[0] || text).slice(0, 120));
    return {
      text: short,
      historyEntry: { action: 'shorter', text: short, createdAt: now },
    };
  }

  // more_emotional
  const base = capitalizeFirstTr(text);
  const emotional = /kalbim|içten|yanında|mutluluk|sevg/i.test(base)
    ? `${base} Tüm içtenliğimle yanındayım.`
    : `${base} Kalbimden gelen en sıcak dileklerle yanındayım.`;

  return {
    text: emotional,
    historyEntry: { action: 'more_emotional', text: emotional, createdAt: now },
  };
}

export function buildCartProductFromPreview(
  intent: MeaningfulBouquetIntent,
  preview: CuratedBouquetPreview,
  cardNote: string,
  cardHistory: GreetingCardHistoryEntry[] = [],
): Product {
  const items: CustomBouquetLineItem[] = preview.picks.map((p) => ({
    id: p.flower.id,
    name: p.flower.name,
    quantity: p.quantity,
    unitPrice: p.unitPrice,
    imageUrl: (p.imageUrl || '').trim() || null,
  }));

  const firstImage = items.find((item) => item.imageUrl)?.imageUrl ?? '';

  const bouquetName =
    intent.purpose && intent.recipient
      ? `${intent.purpose} · ${intent.recipientCustom || intent.recipient}`
      : 'Anlamlı Özel Buket';

  const details: CustomBouquetDetails = {
    bouquetName,
    items,
    wrapper: preview.wrapper
      ? {
          name: preview.wrapper.name,
          price: Number(preview.wrapper.price) || 0,
          colorHex: (preview.wrapper.color_hex || '').trim() || null,
        }
      : null,
    vase:
      preview.vase && Number(preview.vase.price) > 0
        ? {
            name: preview.vase.name,
            price: Number(preview.vase.price) || 0,
            imageUrl: (preview.vase.image_url || '').trim() || null,
          }
        : null,
    cardNote: cardNote.trim() || undefined,
    cardTone: intent.cardTone,
    cardHistory: cardHistory.length ? cardHistory : undefined,
    meaningfulContext: { ...intent },
    arrangement: preview.arrangement,
  };

  return {
    id: `meaningful-${Date.now()}`,
    name: bouquetName,
    slug: `meaningful-bouquet-${Date.now()}`,
    categoryId: 'custom',
    price: preview.grandTotal,
    images: firstImage ? [firstImage] : [],
    description: `${preview.totalStems} sap · anlamlı özel aranjman`,
    longDescription: preview.meaningSummary.join(' · ') || bouquetName,
    ingredients: items.map((i) => `${i.name} (${i.quantity} Adet)`),
    rating: 5,
    reviewCount: 1,
    inStock: true,
    deliveryInfo: 'Aynı gün teslimat',
    stock: 999,
    isCustomBouquet: true,
    customBouquetDetails: details,
  };
}

/** Önizleme yeniden üretilsin mi kararı: niyet değişince anahtar değişir, ambalaj/vazo hariç. */
export function intentCurationKey(intent: MeaningfulBouquetIntent): string {
  return JSON.stringify({
    purpose: intent.purpose ?? null,
    purposeNote: intent.purposeNote ?? '',
    recipient: intent.recipient ?? null,
    recipientCustom: intent.recipientCustom ?? '',
    colorPreference: intent.colorPreference ?? null,
    colorFreeText: intent.colorFreeText ?? '',
    seasonalCharacter: intent.seasonalCharacter ?? null,
    stemBudgetBand: intent.stemBudgetBand ?? null,
    budgetAmountTry: intent.budgetAmountTry ?? null,
    cardTone: intent.cardTone ?? null,
    cardSpecialNote: intent.cardSpecialNote ?? '',
    taste: intent.taste ?? null,
    predictionStatus: intent.transparentPrediction?.status ?? null,
  });
}

export function canAddPreviewToCart(preview: CuratedBouquetPreview): boolean {
  return preview.match.ok && preview.match.meetsMinStemRule && preview.picks.length > 0;
}

export type CardAiAction = 'generate' | 'shorter' | 'more_emotional' | 'regenerate';

export async function requestAiGreetingCardText(params: {
  action: CardAiAction;
  currentText: string;
  previousTexts: string[];
  intent: MeaningfulBouquetIntent;
  preview: CuratedBouquetPreview;
  apiKey?: string;
}): Promise<string | null> {
  const { action, currentText, previousTexts, intent, preview, apiKey } = params;
  if (!apiKey) {
    console.warn('[AI Card] VITE_GEMINI_API_KEY bulunamadı.');
    return null;
  }

  const recipientName = getCardRecipientName(intent);
  const flowers = preview.picks.map((p) => `${p.quantity} adet ${p.flower.name}`).join(', ');
  const meanings = preview.meaningSummary.join(' | ');

  const systemPrompt = [
    'Sen bir çiçekçi tebrik kartı yazarısın. Doğal ve akıcı Türkçe yaz.',
    'Kurallar:',
    '1. İlişki kategorisini ("akraba", "arkadaş", "sevgilisi", "iş arkadaşı" vb.) hitap veya isim gibi ASLA yazma.',
    recipientName
      ? `2. Gönderilecek kişinin adı "${recipientName}". Gerektiğinde doğal biçimde kullan; aynı cümlede iki kez tekrarlama.`
      : '2. Kişi adı verilmemiş; doğrudan sıcak, doğal ve bağlama uygun bir mesaj yaz.',
    '3. Kullanıcının özel notu varsa anlamını koruyarak metne yedir.',
    '4. Sadece kart metnini döndür; açıklama veya tırnak işareti ekleme.',
    previousTexts.length > 0
      ? `5. Daha önce üretilmiş şu metinlerden FARKLI yeni bir ifade kur:\n${previousTexts
          .slice(-6)
          .map((t, i) => `   - ${i + 1}: ${t}`)
          .join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const userPrompt = [
    `Aksiyon: ${action}`,
    `Amaç: ${intent.purpose || 'Belirtilmedi'}`,
    `Alıcı yakınlığı (yalnızca ton için): ${intent.recipient || 'Belirtilmedi'}`,
    `Mevsimsel karakter: ${intent.seasonalCharacter || 'Belirtilmedi'}`,
    `Kart tonu: ${intent.cardTone || 'Samimi'}`,
    `Buketteki çiçekler: ${flowers || 'Seçili çiçekler'}`,
    meanings ? `Çiçek anlamları: ${meanings}` : '',
    intent.cardSpecialNote?.trim() ? `Özel not: ${intent.cardSpecialNote.trim()}` : '',
    currentText ? `Mevcut metin: ${currentText}` : '',
    action === 'shorter'
      ? 'İstek: Anlamı koruyarak çok daha kısa ve öz (1-2 kısa cümle) yaz.'
      : action === 'more_emotional'
        ? 'İstek: Duygusal derinliğini ve sıcaklığını artırarak yeniden yaz.'
        : action === 'regenerate'
          ? 'İstek: Tamamen farklı bir kurgu ve cümlelerle yeni bir kart metni yaz.'
          : 'İstek: Bağlama uygun ilk kart taslağını yaz.',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        }),
      },
    );
    if (!res.ok) {
      const errBody = await res.text();
      console.error('[AI Card] API yanıtı:', res.status, errBody);
      return null;
    }
    const data = await res.json();
    const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return candidateText || null;
  } catch (err) {
    console.error('[AI Card] API isteği hatası:', err);
    return null;
  }
  }
