/**
- "Kendi Buketini Daha Anlamlı Yarat" — akış mantığı
- Gerçek envanter (ftsmqcgzpzjcebrdhysw): stem_flowers / wrappers / vases
- Hayali SKU yok; min. 3 sap; şeffaf tahmin + kart aksiyonları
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
- customBouquetService.fetch* imzaları aynı kalır (hata olunca []).
- Bu yükleyici hatayı boş stoktan ayırır; CustomBouquetPage yoluna dokunmaz.
- Filtreler fetch* ile aynı: stem/wrapper/vase is_active, sapta ayrıca stock > 0.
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
- Net şema notu: koku, “Çok yapay/abartılı sevmez” ve Wiki anlamı
- `stem_flowers` satırında ve mevcut akış şemasında yok.
- Yalnızca “eşleştirilmedi” raporu üretir; SKU skoru veya uydurma etiket yok.
- Wiki okuma (`supabaseData` / `wiki_entries`) ve B5 şema bağlantısı açılmaz.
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
      notes: !meetsMin
        ? 'Stok, minimum 3 sap kuralını karşılamaya yetmedi; hayali çiçek eklenmedi.'
        : unavailableRequests.length
          ? 'Bazı renk/istekler stokta yoktu; gerçek alternatifler kullanıldı.'
          : 'Öneri yalnızca aktif ve stoklu envanter kalemlerinden üretildi.',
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

export function withManualStemPicks(
  preview: CuratedBouquetPreview,
  picks: CuratedStemPick[],
): CuratedBouquetPreview {
  const normalizedPicks = picks
    .filter((p) => p.quantity > 0)
    .map((p) => ({
      ...p,
      imageUrl: stemImageUrl(p.flower),
      unitPrice: Number(p.flower.price) || 0,
    }));

  const totalStems = normalizedPicks.reduce((sum, p) => sum + p.quantity, 0);
  const flowersTotal = normalizedPicks.reduce((sum, p) => sum + p.quantity * p.unitPrice, 0);
  const grandTotal = flowersTotal + preview.wrapperPrice + preview.vasePrice;
  const meetsMin = totalStems >= MIN_STEMS;

  return {
    ...preview,
    picks: normalizedPicks,
    totalStems,
    flowersTotal,
    grandTotal,
    match: {
      ...preview.match,
      ok: meetsMin && normalizedPicks.length > 0,
      selectedStemFlowerIds: normalizedPicks.map((p) => p.flower.id),
      totalStems,
      meetsMinStemRule: meetsMin,
      notes:
        normalizedPicks.length === 0
          ? 'Bukette seçili çiçek kalmadı; en az 3 sap seçmelisin.'
          : !meetsMin
            ? 'Minimum 3 sap kuralı için çiçek ekle.'
            : preview.match.notes,
    },
    meaningSummary: normalizedPicks.map((p) => p.meaningHint),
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
    const withoutNote = text.replace(/\n\n[\s\S]*$/, '').trim();
    const sentences = withoutNote
      .split(/(?<=[.!?…])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    let short = sentences[0] || withoutNote;
    if (short.length > 95) {
      const cut = short.slice(0, 95);
      const lastSpace = cut.lastIndexOf(' ');
      short = `${(lastSpace > 35 ? cut.slice(0, lastSpace) : cut).trim()}…`;
    }

    if (short.localeCompare(withoutNote, 'tr', { sensitivity: 'base' }) === 0) {
      short =
        purpose === 'Cenaze'
          ? `${nameLead}başın sağ olsun.`
          : purpose === 'Özür'
            ? `${nameLead}içtenlikle özür dilerim.`
            : `${nameLead}iyi ki varsın.`;
    }

    const finalShort = capitalizeFirstTr(short);
    return {
      text: finalShort,
      historyEntry: { action: 'shorter', text: finalShort, createdAt: now },
    };
  }

  const emotionalPoolsByPurpose: Record<string, string[]> = {
    Cenaze: [
      `${nameLead}bu tarifsiz acıda kalbim ve dualarım seninle; ${flowerBit} ile derin saygımı bırakıyorum.`,
      `${nameLead}kelimelerin yetmediği bu anda ${flowerBit} ile sessizce yanında duruyorum.`,
      `${nameLead}yaşadığın kaybın ağırlığını yüreğimde hissediyor, sabır diliyorum.`,
      `${nameLead}güzel anıların bıraktığı sıcaklıkla başın sağ olsun; yanındayım.`,
      `${nameLead}${flowerBit} ile huzur, metanet ve içten taziyelerimi iletiyorum.`,
      `${nameLead}bu zor günde yalnız olmadığını bil; kalbim seninle.`,
      `${nameLead}derin üzüntünü paylaşıyor, ihtiyacın olan her an yanında oluyorum.`,
      `${nameLead}anısına duyduğum saygıyla ${flowerBit} eşliğinde başın sağ olsun.`,
      `${nameLead}gözyaşlarının yerini zamanla dingin anıların almasını dilerim.`,
      `${nameLead}sessiz bir sarılış gibi ${flowerBit} bırakıyorum kapına.`,
      `${nameLead}acıların paylaşıldıkça hafiflediğine inanıyor, dualarımla yanındayım.`,
      `${nameLead}bugün ve yarın omuz vermek için buradayım; saygılarımla.`,
      `${nameLead}yüreğindeki sızıyı hafifletecek küçücük bir teselli olsun ${flowerBit}.`,
      `${nameLead}bıraktığı izler hiç silinmeyecek; başın sağ olsun.`,
      `${nameLead}en içten bağlılığım ve saygımla acını paylaşıyorum.`,
      `${nameLead}hüzünlü gününde aklım ve kalbim hep seninle.`,
      `${nameLead}sözlerin bittiği yerde ${flowerBit} anlatıyor sevgimi.`,
      `${nameLead}sana ve ailene sabır, ferahlık diliyorum.`,
      `${nameLead}kalbimden geçen en duru taziyelerle yanındayım.`,
      `${nameLead}unutulmayacak bir değerin hatırası önünde saygıyla eğiliyorum.`,
    ],
    Özür: [
      `${nameLead}seni üzdüğüm için içim gerçekten sızlıyor; ${flowerBit} ile tüm samimiyetimle özür dilerim.`,
      `${nameLead}gönlünü kırdıysam keşke geri alabilsem; affına sığınıyorum.`,
      `${nameLead}değerin benim için o kadar büyük ki yaptığım hata içimi yakıyor.`,
      `${nameLead}aramızdaki o sıcak bağı yeniden kurmak için ${flowerBit} seçtim.`,
      `${nameLead}sözlerimle incittiysem kalbimden gelen bir özür kabul et.`,
      `${nameLead}senin gülüşün benim için her şeyden kıymetli; çok üzgünüm.`,
      `${nameLead}mahcubiyetimi ${flowerBit} ile bırakıyor, anlayışını diliyorum.`,
      `${nameLead}birlikte biriktirdiğimiz güzel günler hatırına özür dilerim.`,
      `${nameLead}kırgınlığımızın tek bir an bile uzamasını istemiyorum; affet beni.`,
      `${nameLead}hatamı yürekten kabul ediyor, gönlünü almak istiyorum.`,
      `${nameLead}seni üzmek en son isteyeceğim şeydi; ${flowerBit} ile özür dilerim.`,
      `${nameLead}kalbindeki sızıyı dindirecek samimi bir sarılış niyetiyle buradayım.`,
      `${nameLead}aramızdaki huzur benim için her şey; içtenlikle özür dilerim.`,
      `${nameLead}dikkatsizliğimin bedelini yüreğimde hissediyorum, affına sığınırım.`,
      `${nameLead}yeniden gözlerinin içine bakıp gülümseyebilmek için özür dilerim.`,
      `${nameLead}${flowerBit} pişmanlığımın değil, seni ne kadar sevdiğimin işareti.`,
      `${nameLead}kırdığım yerden sevgiyle onarmak isterim; çok üzgünüm.`,
      `${nameLead}tüm içtenliğimle özür diliyor, kalbini ferahlatmayı umuyorum.`,
      `${nameLead}seni kaybetme ihtimali bile beni üzüyor; lütfen affet.`,
      `${nameLead}en derin samimiyetimle gönlünü almaya geldim.`,
    ],
    'Doğum Günü': [
      `${nameLead}iyi ki doğdun, iyi ki hayatımı ısıtan o güzel varlığınla varsın!`,
      `${nameLead}yeni yaşında kalbinden geçen her dilek sevgiyle gerçek olsun!`,
      `${nameLead}varlığın bana hep güven ve neşe veriyor; nice mutlu yaşlara!`,
      `${nameLead}${flowerBit} kadar içten, senin kadar güzel bir yıl dilerim!`,
      `${nameLead}gözlerindeki ışık hiç sönmesin; doğum günün kutlu olsun!`,
      `${nameLead}seninle geçen her an ayrı bir armağan; iyi ki varsın!`,
      `${nameLead}yeni yaşın yüreğine ferahlık, yüzüne kocaman bir gülümseme getirsin!`,
      `${nameLead}hayatıma kattığın tüm güzellikler için minnettarım; iyi ki doğdun!`,
      `${nameLead}bugün senin için kalbimden taşan en sıcak dilekleri gönderiyorum!`,
      `${nameLead}emeklerin ve sevginle büyüttüğün her şey sana geri dönsün!`,
      `${nameLead}yeni yaşında umudun hiç eksilmesin, hep sevgiyle sarıl!`,
      `${nameLead}senin gibi içten bir insana rastlamak en büyük şans; mutlu yıllar!`,
      `${nameLead}her yeni günün kalbini biraz daha ısıtsın; iyi ki doğdun!`,
      `${nameLead}${flowerBit} eşliğinde sana kocaman, sımsıkı bir sarılış yolluyorum!`,
      `${nameLead}hayatın en güzel sayfalarını birlikte okumak dileğiyle!`,
      `${nameLead}yüreğinin güzelliği ömrünün tamamına yayılsın!`,
      `${nameLead}iyi ki benimlesin; yeni yaşın sana sağlık ve huzur getirsin!`,
      `${nameLead}bugün seni ne kadar sevdiğimi bir kez daha hatırlatmak istedim!`,
      `${nameLead}dilediğin tüm hayallerin kapını sevgiyle çalacağı bir yıl olsun!`,
      `${nameLead}kalbimdeki en özel yerde duruyorsun; nice güzel yaşlara!`,
    ],
  };

  const emotionalPoolsByTone: Record<string, string[]> = {
    Şiirsel: [
      `${nameLead}${flowerBit} kalbimden sana uzanan sessiz, derin bir sevgi cümlesi.`,
      `${nameLead}zamanın içinde ${flowerBit} ile en içten izimi bırakıyorum.`,
      `${nameLead}sözcüklerin yetmediği yerde yüreğim ${flowerBit} ile konuşuyor.`,
      `${nameLead}seni düşünürken içimde açan en narin çiçek bu buket.`,
      `${nameLead}günün sessizliğinde kalbimin sana en yakın haliyle yanındayım.`,
      `${nameLead}her yaprağında sana duyduğum derin sevgiyi taşıyan bir selam.`,
      `${nameLead}içimdeki en duru şükranla ${flowerBit} seçtim senin için.`,
      `${nameLead}mesafelerin ötesinde kalbim hep seninle atıyor.`,
      `${nameLead}ruhuma iyi gelen varlığın için en zarif teşekkürüm bu.`,
      `${nameLead}gönlünden geçen tüm güzellikler çiçek açsın diye yanındayım.`,
      `${nameLead}zarafetinle aydınlanan günlere kalbimden bir ışık bırakıyorum.`,
      `${nameLead}en sade, en gerçek duygularımla sana dokunmak istedim.`,
      `${nameLead}hatıralarımızın en sıcak yerinde ${flowerBit} ile duruyorum.`,
      `${nameLead}içtenliğimin en kırılgan, en güzel haliyle seninleyim.`,
      `${nameLead}umudun ve sevginin kesiştiği yerde kalbim hep yanında.`,
      `${nameLead}bir bakışınla ferahlayan gönlüme ${flowerBit} eşlik etsin.`,
      `${nameLead}seni sevmek, hayatın en dingin şiirlerinden biri.`,
      `${nameLead}gönlüne huzur, yüzüne yumuşak bir tebessüm bırakıyorum.`,
      `${nameLead}en derin bağlılığımla bu buketi kalbine emanet ediyorum.`,
      `${nameLead}bugün de kalbimden geçen ilk isim sensin.`,
    ],
    Resmi: [
      `${recipientName ? `Sayın ${recipientName}, d` : 'D'}uyduğum derin saygı ve içten dileklerle yanınızdayım.`,
      `${recipientName ? `Sayın ${recipientName}, d` : 'D'}eğerli varlığınız için en samimi teşekkürlerimi sunarım.`,
      `${recipientName ? `Sayın ${recipientName}, y` : 'Y'}üreğimden gelen en içten iyi dileklerle bu aranjmanı iletirim.`,
      `${recipientName ? `Sayın ${recipientName}, s` : 'S'}aygı ve muhabbetlerimle her daim yanınızda olduğumu belirtirim.`,
      `${recipientName ? `Sayın ${recipientName}, b` : 'B'}u özel anı en içten duygularımla paylaşırım.`,
      `${recipientName ? `Sayın ${recipientName}, e` : 'E'}meklerinize duyduğum derin takdirle tebriklerimi sunarım.`,
      `${recipientName ? `Sayın ${recipientName}, s` : 'S'}ağlık, huzur ve esenlik dileklerimle yanınızdayım.`,
      `${recipientName ? `Sayın ${recipientName}, g` : 'G'}önülden gelen saygılarımla bu jesti kabul buyurmanızı dilerim.`,
      `${recipientName ? `Sayın ${recipientName}, b` : 'B'}irlikteliğimizin bıraktığı değer için en içten dileklerimle.`,
      `${recipientName ? `Sayın ${recipientName}, h` : 'H'}er daim en iyi temennilerimle yanınızdayım.`,
    ],
    Samimi: [
      `${nameLead}senin için kalbimden geçen en sıcak sevgi ve minnetle yanındayım!`,
      `${nameLead}varlığın bana hep güç veriyor; ${flowerBit} ile kocaman sarılıyorum!`,
      `${nameLead}bugün seni ne kadar sevdiğimi ve önemsediğimi bir kez daha bil istedim!`,
      `${nameLead}gülümsemen içimi ısıtıyor; ${flowerBit} ile hep yanındayım!`,
      `${nameLead}emeğin, şefkatin ve kalbin için kelimelere sığmayan bir teşekkürle!`,
      `${nameLead}iyi ki varsın; ${flowerBit} kalbimden sana uzanan en içten bağ!`,
      `${nameLead}her koşulda yüreğim seninle; güzel günlerin hep sürsün!`,
      `${nameLead}seninle her şey daha anlamlı; ${flowerBit} ile sevgilerimle!`,
      `${nameLead}içimdeki en gerçek sevgiyle bu buketi sana hazırladım!`,
      `${nameLead}omuz omuza, kalp kalbe; her an yanında olduğumu bil!`,
      `${nameLead}yüzündeki o huzur hiç eksilmesin; tüm kalbimle yanındayım!`,
      `${nameLead}bana öğrettiğin her şey için minnetle, sımsıkı sarılıyorum!`,
      `${nameLead}bugünkü sevincine yüreğimin en derin yerinden ortak oluyorum!`,
      `${nameLead}senin mutluluğun benim de en büyük sevincim; iyi ki varsın!`,
      `${nameLead}kalbimden taşan en samimi dileklerle ${flowerBit} gönderiyorum!`,
      `${nameLead}ne zaman ihtiyacın olursa ilk yanında olacak kişi benim!`,
      `${nameLead}sevginle büyüttüğün her güzellik için sonsuz teşekkürler!`,
      `${nameLead}bugün de aklım, dualarım ve sevgim seninle!`,
      `${nameLead}içtenliğimin en sıcak haliyle yanındayım; hiç merak etme!`,
      `${nameLead}seni sevmek ve yanında durmak en güzel alışkanlığım!`,
    ],
  };

  const rawEmotionalPool =
    emotionalPoolsByPurpose[purpose] ||
    emotionalPoolsByTone[tone] ||
    emotionalPoolsByTone.Samimi;

  const emotionalCandidates = rawEmotionalPool.map((line) => {
    const formatted = capitalizeFirstTr(line);
    return note ? `${formatted}\n\n${note}` : formatted;
  });

  const normalizedCurrent = text.trim().toLocaleLowerCase('tr-TR');
  const freshEmotional = emotionalCandidates.filter(
    (c) => c.trim().toLocaleLowerCase('tr-TR') !== normalizedCurrent,
  );
  const poolToPick = freshEmotional.length > 0 ? freshEmotional : emotionalCandidates;
  const emotional = poolToPick[Math.floor(Math.random() * poolToPick.length)].trim();

  return {
    text: emotional,
    historyEntry: { action: 'more_emotional', text: emotional, createdAt: now },
  };
}  

/** AI görselinin hâlâ güncel olup olmadığını anlamak için buket parmak izi. */
export function bouquetVisualKey(preview: CuratedBouquetPreview): string {
  return JSON.stringify({
    picks: preview.picks.map((p) => [p.flower.id, p.quantity]),
    wrapper: preview.wrapper?.id ?? null,
    vase: preview.vase?.id ?? null,
    arrangement: preview.arrangement ?? null,
  });
}

const ARRANGEMENT_PROMPT: Record<string, string> = {
  'Düzenli & klasik': 'neat symmetrical dome shape',
  'Doğal & dağınık': 'loose natural garden shape',
};

/**
- Görsel modelleri Türkçe çiçek/renk adlarını güvenilir tanımaz; prompt İngilizce kurulmalı.
- Bilinen tokenlar çevrilir, bilinmeyenler olduğu gibi bırakılır (kategori ipucu korunur).
 */
const PROMPT_DICT: Record<string, string> = {
  // çiçek türleri
  'gül': 'rose', 'gul': 'rose', 'güller': 'roses',
  'papatya': 'daisy', 'papatyalar': 'daisies',
  'cipso': "baby's breath", 'gypsophila': "baby's breath",
  'lale': 'tulip', 'laleler': 'tulips',
  'orkide': 'orchid', 'sümbül': 'hyacinth', 'sumbul': 'hyacinth',
  'karanfil': 'carnation', 'karanfiller': 'carnations',
  'zambak': 'lily', 'zambaklar': 'lilies',
  'frezya': 'freesia', 'ranunkulus': 'ranunculus',
  'siklamen': 'cyclamen', 'lavanta': 'lavender',
  'ayçiçeği': 'sunflower', 'aycicegi': 'sunflower', 'papatyagiller': 'daisy',
  'hristan': 'chrysanthemum', 'kasım': 'mum', 'yasemin': 'jasmine',
  'antep': 'dianthus', 'meyan': 'eucalyptus', 'okaliptüs': 'eucalyptus', 'eucalyptus': 'eucalyptus',
  'hortensiya': 'hydrangea', 'glayöl': 'gladiolus', 'glayol': 'gladiolus',
  'dahlia': 'dahlia', 'papatyaçimen': 'baby breath',
  // renkler
  'beyaz': 'white', 'kırmızı': 'red', 'kirmizi': 'red', 'bordo': 'burgundy',
  'pembe': 'pink', 'pudra': 'blush', 'somon': 'salmon', 'mercan': 'coral',
  'fuşya': 'fuchsia', 'fusya': 'fuchsia', 'menekşe': 'violet', 'menekse': 'violet',
  'mor': 'purple', 'lila': 'lilac', 'sarı': 'yellow', 'sari': 'yellow',
  'turuncu': 'orange', 'şeftali': 'peach', 'seftali': 'peach',
  'krem': 'cream', 'bej': 'beige', 'pastel': 'pastel', 'mint': 'mint',
  'aqua': 'aqua', 'teal': 'teal', 'kahve': 'brown', 'siyah': 'black', 'yeşil': 'green', 'yesil': 'green',
  // ambalaj / vazo genel kelimeler
  'ambalaj': 'wrapping', 'ambalajı': 'wrapping', 'kağıdı': 'paper', 'kagidi': 'paper',
  'kâğıt': 'paper', 'kagit': 'paper', 'cam': 'glass', 'vazo': 'vase',
  'seramik': 'ceramic', 'porselen': 'porcelain', 'metal': 'metal',
  'mat': 'matte', 'matte': 'matte', 'lüks': 'luxury', 'lüksü': 'luxury',
  'saten': 'satin', 'kraft': 'kraft', 'hasır': 'wicker', 'hasir': 'wicker',
};

function tokenizePromptName(name: string): string[] {
  return name
    .toLocaleLowerCase('tr')
    .split(/[^a-zçğıöşüâîû]+/i)
    .filter(Boolean);
}

/** "Beyaz Gül" → "white rose"; çevrilemeyen tokenlar korunur. */
export function translateNameForImagePrompt(name: string): string {
  const tokens = tokenizePromptName(name);
  if (tokens.length === 0) return name.trim();
  const translated = tokens.map((t) => PROMPT_DICT[t] ?? t);
  return translated.join(' ').replace(/\s+/g, ' ').trim() || name.trim();
}

const EN_COLOR_WORDS = new Set(Object.values(PROMPT_DICT).filter((v) =>
  ['white','red','burgundy','pink','blush','salmon','coral','fuchsia','violet','purple','lilac','yellow','orange','peach','cream','beige','mint','aqua','teal','brown','black','green'].includes(v)));

function hasEnglishColorWord(text: string): boolean {
  const lower = text.toLowerCase();
  for (const color of EN_COLOR_WORDS) {
    if (lower.includes(color)) return true;
  }
  return false;
}

/** Sayılamayan çiçek/bitki isimleri çoğullanmaz (baby's breath, eucalyptus...). */
const UNCOUNTABLE_STEM_NOUNS = new Set([
  'breath', 'grass', 'foliage', 'eucalyptus', 'moss', 'fern', 'ivy',
]);

/** Basit İngilizce çoğul: rose→roses, daisy→daisies, lily→lilies. */
function pluralizeStem(noun: string, quantity: number): string {
  if (quantity <= 1 || UNCOUNTABLE_STEM_NOUNS.has(noun.toLowerCase())) return noun;
  if (/(s|x|z|ch|sh)$/.test(noun)) return `${noun}es`;
  if (/[^aeiou]y$/.test(noun)) return `${noun.slice(0, -1)}ies`;
  return `${noun}s`;
}

/** #rrggbb → yaklaşık İngilizce renk adı (ambalaj rengi için; hex'i modele bırakmayız). */
export function englishColorNameFromHex(hex: string | null | undefined): string | null {
  const h = (hex || '').trim();
  if (!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(h)) return null;
  const full = h.length === 4
    ? `#${h.slice(1).split('').map((c) => c + c).join('')}`
    : h;
  const r = parseInt(full.slice(1, 3), 16) / 255;
  const g = parseInt(full.slice(3, 5), 16) / 255;
  const b = parseInt(full.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const v = max;
  if (v < 0.22) return 'black';
  if (d < 0.08) {
    const warm = r > b + 0.02;
    if (v > 0.9) return warm ? 'cream' : 'white';
    if (v > 0.75) return warm ? 'beige' : 'off-white';
    if (v > 0.55) return 'grey';
    return 'charcoal';
  }
  let hue = 0;
  if (d !== 0) {
    if (max === r) hue = 60 * (((g - b) / d) % 6);
    else if (max === g) hue = 60 * ((b - r) / d + 2);
    else hue = 60 * ((r - g) / d + 4);
  }
  if (hue < 0) hue += 360;
  const s = d / max;
  const pastel = v > 0.72 && s < 0.55;
  let base: string;
  if (hue < 12 || hue >= 348) base = 'red';
  else if (hue < 32) base = s > 0.55 && v < 0.55 ? 'burgundy' : 'orange-red';
  else if (hue < 45) base = 'orange';
  else if (hue < 70) base = 'yellow';
  else if (hue < 165) base = 'green';
  else if (hue < 195) base = 'teal';
  else if (hue < 255) base = 'blue';
  else if (hue < 300) base = 'purple';
  else if (hue < 348) base = 'pink';
  else base = 'red';
  if (pastel && base !== 'white' && base !== 'black') return `soft ${base}`;
  if (s < 0.35 && v > 0.6) return `muted ${base}`;
  return base;
}

/** Boş, test veya anlamsız görünen sap adları prompt'a girmez. */
const PLACEHOLDER_STEM_NAME = /^(test|deneme|örnek|ornek|sample|xxx+|-+|yok|unknown|n\/?a|flower|çiçek|cicek|\?+)$/i;

function isPresentableStemName(name: string): boolean {
  const n = name.trim();
  return n.length > 1 && !PLACEHOLDER_STEM_NAME.test(n);
}

/**
- Yalnızca önizlemedeki gerçek envanter kalemlerinden sade bir görsel promptu kurar.
- Süs/kalabalık tarif yok: yalnızca tür, adet, düzen, ambalaj ve vazo.
 */
export function buildBouquetImagePrompt(preview: CuratedBouquetPreview): string {
  const picks = preview.picks.filter(
    (p) => p.quantity > 0 && isPresentableStemName(p.flower.name),
  );
  const clusterTotal = picks.reduce((sum, p) => sum + p.quantity, 0);
  const flowers = picks.length
    ? picks
        .map((p) => {
          const en = translateNameForImagePrompt(p.flower.name);
          const noun = en.split(' ').pop() || en;
          const plural = pluralizeStem(noun, p.quantity);
          const stem = en === noun ? plural : en.slice(0, en.length - noun.length) + plural;
          return `${p.quantity} ${stem}`;
        })
        .join(', ')
    : 'mixed fresh cut flowers';
  const style =
    (preview.arrangement && ARRANGEMENT_PROMPT[preview.arrangement]) ||
    'balanced florist bouquet shape';
  const wrapName = preview.wrapper ? translateNameForImagePrompt(preview.wrapper.name) : '';
  const wrapColor = englishColorNameFromHex(preview.wrapper?.color_hex);
  // "wrapping/paper/ribbon" gibi genel kelimeleri at; kalan özellikler (matte, black, kraft...) kağıt tarifini oluşturur.
  const wrapCore = wrapName
    .replace(/\b(wrapping|paper|ribbon|bow|packaging|florist)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const wrapColorPart =
    wrapColor && !hasEnglishColorWord(wrapCore || wrapName) ? `${wrapColor} ` : '';
  const vaseName = preview.vase && Number(preview.vase.price) > 0
    ? translateNameForImagePrompt(preview.vase.name)
    : '';

  // Tek baskın taşıyıcı: vazo varsa ambalaj ikincil kalır; vazo yoksa ambalaj öne çıkar.
  const carrier = vaseName
    ? `${/\bvase\b/i.test(vaseName) ? `in a ${vaseName}` : `in a ${vaseName} vase`}${preview.wrapper ? ', stems tied with a ribbon' : ''}`
    : preview.wrapper
      ? `wrapped in ${wrapColorPart}${wrapCore || wrapName || 'plain'} paper, no vase, no pots, no jars`
      : 'tied with a simple ribbon, no vase, no pots, no jars';

  return [
    `A flower bouquet: ${flowers}${picks.length ? `, only these flowers, ${clusterTotal} stems total` : ''}`,
    style,
    carrier,
    'clean plain studio background, single bouquet centered, no people, no hands, no text',
  ].join(', ');
}

export type AiBouquetImageResult = { url: string | null; error: string | null };

const AI_IMAGE_TIMEOUT_MS = 90_000;
const POLLINATIONS_TIMEOUT_MS = 60_000;
const POLLINATIONS_RETRY_DELAY_MS = 30_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}
type EdgeGreetingCardPayload = { text: string };
type EdgeBouquetImagePayload = { url: string };

function parseGreetingCardPayload(data: unknown): EdgeGreetingCardPayload | null {
  if (!data || typeof data !== 'object') return null;
  const raw = (data as Record<string, unknown>).text;
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/(\b[^.!?]+[.!?])\s*\1+/gi, '$1').trim();
  return cleaned ? { text: cleaned } : null;
}

function parseBouquetImagePayload(data: unknown): EdgeBouquetImagePayload | null {
  if (!data || typeof data !== 'object') return null;
  const raw = (data as Record<string, unknown>).url;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return /^https:\/\//i.test(trimmed) ? { url: trimmed } : null;
}

export function buildCartIdempotencyKey(
  intent: MeaningfulBouquetIntent,
  preview: CuratedBouquetPreview,
  cardNote: string,
  aiGeneratedImageUrl: string | null,
): string {
  return JSON.stringify({
    curation: intentCurationKey(intent),
    visual: bouquetVisualKey(preview),
    cardNote: cardNote.trim(),
    aiImage: (aiGeneratedImageUrl || '').trim() || null,
  });
}

async function invokeBouquetImageFunction(body: Record<string, string>): Promise<AiBouquetImageResult> {
  try {
    const { data, error } = await withTimeout(
      supabase.functions.invoke('generate-bouquet-image', { body }),
      AI_IMAGE_TIMEOUT_MS,
    );
    if (error) return { url: null, error: error.message || 'invoke_failed' };
  const parsed = parseBouquetImagePayload(data);
  if (!parsed) {
    return { url: null, error: typeof data?.error === 'string' ? data.error : 'no_url' };
  }
  return { url: parsed.url, error: null };
  } catch (err) {
    return { url: null, error: err instanceof Error ? err.message : 'unexpected_error' };
  }
}

function promptSeed(prompt: string): number {
  let hash = 0;
  for (let i = 0; i < prompt.length; i++) hash = (hash * 31 + prompt.charCodeAt(i)) >>> 0;
  return hash % 1_000_000;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error ?? new Error('read_failed'));
    reader.readAsDataURL(blob);
  });
}

/**
- Ücretsiz yedek: Pollinations kullanıcının tarayıcısından (kendi IP limitiyle) çağrılır.
- fetch ile alınabilen görsel bucket'a kaydedilir; alınamazsa (ağ/CORS/timeout)
- yine de doğrudan URL döner — <img> etiketi CORS gerektirmediği için
- tarayıcı görseli yine de gösterebilir. URL hiç üretilemezse null döner.
 */
async function generateWithPollinations(prompt: string, seedKey?: string): Promise<AiBouquetImageResult> {
  const pollinationsUrl =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}` +
    `?width=768&height=768&nologo=true&enhance=false&seed=${promptSeed(seedKey || prompt)}`;
  try {
    let res = await withTimeout(fetch(pollinationsUrl), POLLINATIONS_TIMEOUT_MS);
    if (res.status === 503 || res.status === 429 || res.status === 402) {
      // Ücretsiz katman ~1 görsel/45 sn; Retry-After varsa onu bekle (üst sınır 50 sn).
      const retryAfterSec = Number(res.headers.get('retry-after'));
      const waitMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? Math.min(retryAfterSec * 1000, 50_000)
        : POLLINATIONS_RETRY_DELAY_MS;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      res = await withTimeout(fetch(pollinationsUrl), POLLINATIONS_TIMEOUT_MS);
    }
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.startsWith('image/')) {
      const image = await blobToBase64(await res.blob());
      const stored = await invokeBouquetImageFunction({ image, mimeType: contentType });
      return stored.url ? stored : { url: pollinationsUrl, error: null };
    }
    console.warn('Pollinations görsel döndürmedi, doğrudan URL denenecek:', res.status, contentType);
    return { url: pollinationsUrl, error: null };
  } catch (err) {
    console.warn('Pollinations fetch başarısız, doğrudan URL denenecek:', err);
    return { url: pollinationsUrl, error: null };
  }
}

/**
- Temsili buket fotoğrafı üretir. Asla fırlatmaz; hata durumunda url: null döner.
- Sıra: Edge Function (Cloudflare FLUX → Gemini) → tarayıcıdan Pollinations yedeği.
 */
export async function generateAIWithPrompt(prompt: string, seedKey?: string): Promise<AiBouquetImageResult> {
  const trimmed = prompt.trim();
  if (!trimmed) return { url: null, error: 'empty_prompt' };
  const primary = await invokeBouquetImageFunction({ prompt: trimmed });
  if (primary.url) return primary;
  const fallback = await generateWithPollinations(trimmed, seedKey);
  if (fallback.url) return fallback;
  return { url: null, error: [primary.error, fallback.error].filter(Boolean).join(',') };
}

export function buildCartProductFromPreview(
  intent: MeaningfulBouquetIntent,
  preview: CuratedBouquetPreview,
  cardNote: string,
  cardHistory: GreetingCardHistoryEntry[] = [],
  aiGeneratedImageUrl: string | null = null,
): Product {
  const items: CustomBouquetLineItem[] = preview.picks.map((p) => ({
    id: p.flower.id,
    name: p.flower.name,
    quantity: p.quantity,
    unitPrice: p.unitPrice,
    imageUrl: (p.imageUrl || '').trim() || null,
  }));

  const aiImage = (aiGeneratedImageUrl || '').trim() || null;
  const idempotencyKey = buildCartIdempotencyKey(intent, preview, cardNote, aiImage);
  const firstImage = aiImage ?? items.find((item) => item.imageUrl)?.imageUrl ?? '';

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
    aiGeneratedImageUrl: aiImage,
  };

  return {
    id: `meaningful-${promptSeed(idempotencyKey)}`,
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

export type GreetingCardResolution = {
  text: string;
  source: 'gemini' | 'local';
  notice: string | null;
};

const CARD_AI_TIMEOUT_MS = 25_000;

function localGreetingFallback(params: {
  action: CardAiAction;
  currentText: string;
  intent: MeaningfulBouquetIntent;
  preview: CuratedBouquetPreview;
}): string {
  const { action, currentText, intent, preview } = params;
  if (action === 'generate' || (action === 'regenerate' && !currentText.trim())) {
    return generateGreetingCardDraft(intent, preview);
  }
  return transformGreetingCard(currentText, action, intent, preview).text;
}

function buildGreetingCardFunctionBody(params: {
  action: CardAiAction;
  currentText: string;
  previousTexts: string[];
  intent: MeaningfulBouquetIntent;
  preview: CuratedBouquetPreview;
}) {
  const { action, currentText, previousTexts, intent, preview } = params;
  return {
    action,
    currentText: currentText.slice(0, 2000),
    previousTexts: previousTexts.slice(-6).map((text) => text.slice(0, 1500)),
    purpose: intent.purpose || '',
    recipient: intent.recipient || '',
    recipientName: getCardRecipientName(intent),
    seasonalCharacter: intent.seasonalCharacter || '',
    cardTone: intent.cardTone || '',
    specialNote: (intent.cardSpecialNote || '').slice(0, 500),
    flowers: preview.picks.map((pick) => `${pick.quantity} adet ${pick.flower.name}`).join(', ').slice(0, 800),
    meanings: preview.meaningSummary.join(' | ').slice(0, 800),
  };
}

/** Gemini kart metni; yanıt vermezse uyarı göstermeden yerel taslak döndürür. */
export async function resolveGreetingCardText(params: {
  action: CardAiAction;
  currentText: string;
  previousTexts: string[];
  intent: MeaningfulBouquetIntent;
  preview: CuratedBouquetPreview;
}): Promise<GreetingCardResolution> {
  const local = localGreetingFallback(params);
  try {
    const { data, error } = await withTimeout(
      supabase.functions.invoke('generate-greeting-card', {
        body: buildGreetingCardFunctionBody(params),
      }),
      CARD_AI_TIMEOUT_MS,
    );
    const parsed = parseGreetingCardPayload(data);
    if (!error && parsed) {
      return { text: parsed.text, source: 'gemini', notice: null };
    }
    const errDetail =
      data && typeof data === 'object' && typeof (data as Record<string, unknown>).error === 'string'
        ? (data as Record<string, unknown>).error
        : 'empty_or_invalid_payload';
    console.warn('[AI Card] Edge function kart döndürmedi, yerel taslak kullanıldı:', error?.message || errDetail);
  } catch (err) {
    console.warn('[AI Card] Edge function çağrısı başarısız, yerel taslak kullanıldı:', err);
  }
  return { text: local, source: 'local', notice: null };
}

export type GreetingCardBackdrop = {
  id: string;
  label: string;
  cssBackground: string;
  borderColor: string;
  textColor: string;
  imagePrompt: string;
  source: 'agent-local' | 'agent-ai';
  imageUrl?: string | null;
};

export type GreetingCardBackdropOption = {
  id: string;
  mode: 'preset' | 'ai';
  label: string;
  cssBackground: string;
  borderColor: string;
  textColor: string;
  imagePrompt: string;
  imageUrl?: string | null;
};

export function resolveGreetingCardBackdrop(params: {
  intent: MeaningfulBouquetIntent;
  preview: CuratedBouquetPreview;
  cardText: string;
}): GreetingCardBackdrop {
  const { intent, preview } = params;
  const purpose = intent.purpose || 'Sadece İçten Kutlama';
  const tone = intent.cardTone || 'Samimi';
  const flowerNames = preview.picks.map((p) => p.flower.name).join(', ') || 'mixed flowers';

  if (purpose === 'Cenaze') {
    return {
      id: 'backdrop-mourning',
      label: 'Sade & Saygılı Kartlık',
      cssBackground: 'linear-gradient(135deg, #f3f4f6 0%, #e5e7eb 100%)',
      borderColor: '#d1d5db',
      textColor: '#1f2937',
      imagePrompt: `Minimalist fine-art greeting card background, soft mist grey paper texture, subtle ${flowerNames} line art, calm studio lighting, no text`,
      source: 'agent-local',
    };
  }

  if (purpose === 'Özür') {
    return {
      id: 'backdrop-apology',
      label: 'Pudra & Yumuşak Kartlık',
      cssBackground: 'linear-gradient(135deg, #fdf2f8 0%, #fce7f3 100%)',
      borderColor: '#fbcfe8',
      textColor: '#831843',
      imagePrompt: `Soft blush pink cotton paper greeting card background, delicate watercolor ${flowerNames}, gentle lighting, no text`,
      source: 'agent-local',
    };
  }

  if (tone === 'Resmi') {
    return {
      id: 'backdrop-formal',
      label: 'Krem & Altın Çerçeve',
      cssBackground: 'linear-gradient(135deg, #fafaf9 0%, #f5f5f4 100%)',
      borderColor: '#d6d3d1',
      textColor: '#292524',
      imagePrompt: `Elegant ivory stationery background with faint botanical ${flowerNames} border, clean editorial look, no text`,
      source: 'agent-local',
    };
  }

  if (purpose === 'Doğum Günü' || intent.seasonalCharacter === 'Yaz İnsanı') {
    return {
      id: 'backdrop-celebration',
      label: 'Gün Işığı & Botanik',
      cssBackground: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
      borderColor: '#fde68a',
      textColor: '#78350f',
      imagePrompt: `Warm sunlit cream greeting card backdrop with soft watercolor ${flowerNames}, airy aesthetic, no text`,
      source: 'agent-local',
    };
  }

  return {
    id: 'backdrop-default',
    label: 'Doğal Ketendoku',
    cssBackground: 'linear-gradient(135deg, #faf8f5 0%, #f3efe8 100%)',
    borderColor: '#e7e5e4',
    textColor: '#292524',
    imagePrompt: `Subtle linen paper greeting card texture with soft ${flowerNames} corner accents, no text`,
    source: 'agent-local',
  };
}

export function getGreetingCardBackdropOptions(params: {
  intent: MeaningfulBouquetIntent;
  preview: CuratedBouquetPreview;
  cardText: string;
}): GreetingCardBackdropOption[] {
  const base = resolveGreetingCardBackdrop(params);
  const flowerNames = params.preview.picks.map((p) => p.flower.name).join(', ') || 'mixed flowers';

  return [
    {
      id: 'preset-agent',
      mode: 'preset',
      label: `Hazır Doku (${base.label})`,
      cssBackground: base.cssBackground,
      borderColor: base.borderColor,
      textColor: base.textColor,
      imagePrompt: base.imagePrompt,
      imageUrl: null,
    },
    {
      id: 'ai-agent',
      mode: 'ai',
      label: 'AI Görsel Arka Plan',
      cssBackground: 'linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)',
      borderColor: '#c7d2fe',
      textColor: '#1e1b4b',
      imagePrompt: `${base.imagePrompt}, soft watercolor ${flowerNames}, subtle center space for greeting note, no text`,
      imageUrl: null,
    },
  ];
}