import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  X,
  Sparkles,
  ShoppingBag,
  RefreshCw,
  Heart,
  Minimize2,
  AlertCircle,
  Check,
  ChevronRight,
  Flower2,
  ImagePlus,
  Loader2,
} from 'lucide-react';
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
  GreetingCardHistoryEntry,
  Product,
} from '../types';
import type { StemFlowerDB } from '../services/customBouquetService';
import {
  PURPOSE_OPTIONS,
  RECIPIENT_OPTIONS,
  COLOR_OPTIONS,
  SEASON_OPTIONS,
  STEM_BAND_OPTIONS,
  CARD_TONE_OPTIONS,
  STYLE_OPTIONS,
  ARRANGEMENT_OPTIONS,
  SCENT_OPTIONS,
  AVOIDANCE_OPTIONS,
  getVisibleTasteSteps,
  getNextCriticalQuestion,
  buildTransparentPrediction,
  applyPredictionToIntent,
  loadMeaningfulInventory,
  curateBouquetFromInventory,
  withWrapperVaseSelection,
  withManualStemPicks,
  intentCurationKey,
  resolveGreetingCardText,
  buildCartProductFromPreview,
  canAddPreviewToCart,
  bouquetVisualKey,
  buildBouquetImagePrompt,
  generateAIWithPrompt,
  getGreetingCardBackdropOptions,
  type GreetingCardBackdropOption,
  type MeaningfulInventoryBundle,
  type CuratedBouquetPreview,
  type MeaningfulFlowStep,
  type CardAiAction,
} from '../services/meaningfulBouquetService';
import {
  BouquetArrangementScene,
  expandBouquetStems,
  safeColorHex,
  safeImageUrl,
} from './BouquetArrangementScene';

type Props = {
  open: boolean;
  onClose: () => void;
  onAddToCart: (product: Product, qty?: number) => void;
};

const STEP_ORDER: MeaningfulFlowStep[] = [
  'purpose',
  'recipient',
  'color',
  'season',
  'stemBudget',
  'cardTone',
  'taste',
  'review',
  'preview',
];

function Chip({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3.5 py-2 rounded-2xl text-sm font-medium border transition-all ${
        selected
          ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
          : 'bg-white text-sand-700 border-sand-200 hover:border-brand-300 hover:bg-brand-50'
      }`}
    >
      {label}
    </button>
  );
}

export default function MeaningfulBouquetDrawer({ open, onClose, onAddToCart }: Props) {
  const [step, setStep] = useState<MeaningfulFlowStep>('purpose');
  const [intent, setIntent] = useState<MeaningfulBouquetIntent>({});
  const [inventory, setInventory] = useState<MeaningfulInventoryBundle | null>(null);
  const [loadingInv, setLoadingInv] = useState(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [preview, setPreview] = useState<CuratedBouquetPreview | null>(null);
  const [cardText, setCardText] = useState('');
  const [cardHistory, setCardHistory] = useState<GreetingCardHistoryEntry[]>([]);
  const [cardMode, setCardMode] = useState<'user' | 'ai'>('user');
  const [cardBusy, setCardBusy] = useState(false);
  const [clarification, setClarification] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<TransparentPrediction | null>(null);
  const [addedFlash, setAddedFlash] = useState(false);
  const [selectedWrapperId, setSelectedWrapperId] = useState<string | null | undefined>(undefined);
  const [selectedVaseId, setSelectedVaseId] = useState<string | null | undefined>(undefined);
  const previewKeyRef = useRef<string | null>(null);
  const [manualPicks, setManualPicks] = useState<CuratedBouquetPreview['picks'] | null>(null);
  const [backdropMode, setBackdropMode] = useState<'preset' | 'ai'>('preset');
  const [aiBackdropUrl, setAiBackdropUrl] = useState<string | null>(null);
  const [backdropBusy, setBackdropBusy] = useState(false);
  const [aiVisual, setAiVisual] = useState<AiVisualState>({ status: 'idle' });
  const aiRequestRef = useRef(0);
  const cardRequestRef = useRef(0);
  const cardRev = useRef(0);
  const cardModeRef = useRef<'user' | 'ai'>('user');
  cardModeRef.current = cardMode;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingInv(true);
    setInvError(null);
    loadMeaningfulInventory()
      .then((result) => {
        if (cancelled) return;
        if (result.error) {
          setInventory(null);
          setInvError(result.error);
          return;
        }
        setInventory(result.bundle);
        setInvError(null);
      })
      .catch(() => {
        if (!cancelled) setInvError('Envanter yüklenemedi. Lütfen tekrar dene.');
      })
      .finally(() => {
        if (!cancelled) setLoadingInv(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const q = getNextCriticalQuestion(intent);
    setClarification(step === 'review' || step === 'preview' ? q : null);

    // Şeffaf tahmin: kritik alanlar eksik ama amaç seçiliyse görünür öner
    const nextPred = buildTransparentPrediction(intent);
    if (!nextPred) {
      setPrediction(null);
    } else if (intent.transparentPrediction?.id === nextPred.id && intent.transparentPrediction.status === 'rejected') {
      setPrediction({ ...nextPred, status: 'rejected' });
    } else {
      setPrediction(nextPred);
    }
  }, [intent, step, open]);

  const tasteSteps = useMemo(() => getVisibleTasteSteps(intent), [intent]);

  const activeWrapper = useMemo(() => {
    if (!preview || !inventory) return null;
    if (selectedWrapperId === null) return null;
    if (selectedWrapperId) {
      return inventory.wrappers.find((w) => w.id === selectedWrapperId) ?? preview.wrapper;
    }
    return preview.wrapper;
  }, [preview, inventory, selectedWrapperId]);

  const activeVase = useMemo(() => {
    if (!preview || !inventory) return null;
    if (selectedVaseId === null) return null;
    if (selectedVaseId) {
      return inventory.vases.find((v) => v.id === selectedVaseId) ?? preview.vase;
    }
    return preview.vase;
  }, [preview, inventory, selectedVaseId]);

  const activeGrandTotal = useMemo(() => {
    if (!preview) return 0;
    const wrapperCost = activeWrapper ? Number(activeWrapper.price) || 0 : 0;
    const vaseCost = activeVase ? Number(activeVase.price) || 0 : 0;
    return preview.flowersTotal + wrapperCost + vaseCost;
  }, [preview, activeWrapper, activeVase]);

  useEffect(() => {
    if (!open || step !== 'preview' || !inventory || invError) return;
    if (getNextCriticalQuestion(intent)) return;
    const key = intentCurationKey(intent);
    if (previewKeyRef.current === key) return;
    const result = curateBouquetFromInventory(intent, inventory);
    previewKeyRef.current = key;
    setPreview(result);
    setManualPicks(null);
    setSelectedWrapperId(undefined);
    setSelectedVaseId(undefined);
  }, [open, step, intent, inventory, invError]);

  useEffect(() => {
    if (!inventory) return;
    setPreview((prev) => {
      if (!prev) return prev;
      const wrapper =
        selectedWrapperId === undefined
          ? prev.wrapper
          : selectedWrapperId === null
            ? null
            : inventory.wrappers.find((w) => w.id === selectedWrapperId) ?? null;
      const vase =
        selectedVaseId === undefined
          ? prev.vase
          : selectedVaseId === null
            ? null
            : inventory.vases.find((v) => v.id === selectedVaseId) ?? null;
      const next = withWrapperVaseSelection(prev, wrapper, vase);
      if (
        next.wrapper?.id === prev.wrapper?.id &&
        next.vase?.id === prev.vase?.id &&
        next.grandTotal === prev.grandTotal &&
        next.match.selectedWrapperId === prev.match.selectedWrapperId &&
        next.match.selectedVaseId === prev.match.selectedVaseId
      ) {
        return prev;
      }
      return next;
    });
  }, [selectedWrapperId, selectedVaseId, inventory]);

  const goNext = () => {
    const idx = STEP_ORDER.indexOf(step);
    if (step === 'taste' && tasteSteps.length === 0) {
      setStep('review');
      return;
    }
    if (idx < STEP_ORDER.length - 1) setStep(STEP_ORDER[idx + 1]);
  };

  const goPrev = () => {
    const idx = STEP_ORDER.indexOf(step);
    if (idx > 0) setStep(STEP_ORDER[idx - 1]);
  };

  const runCuration = () => {
    const blocking = getNextCriticalQuestion(intent);
    if (blocking) {
      setClarification(blocking);
      return;
    }
    if (invError || !inventory) {
      if (!invError) setInvError('Envanter henüz hazır değil.');
      return;
    }
    setStep('preview');
  };

  const acceptPrediction = () => {
    if (!prediction) return;
    const next = applyPredictionToIntent(intent, prediction, 'accepted');
    setIntent(next);
    setPrediction({ ...prediction, status: 'accepted' });
  };

  const rejectPrediction = () => {
    if (!prediction) return;
    const rejected: TransparentPrediction = { ...prediction, status: 'rejected' };
    setPrediction(rejected);
    setIntent((prev) => ({ ...prev, transparentPrediction: rejected }));
  };

  const rememberCardEdit = (text: string) => {
    cardRev.current += 1;
    setCardText(text);
  };

  const onCardAction = async (action: CardAiAction) => {
    if (!preview || cardBusy) return;
    if ((action === 'shorter' || action === 'more_emotional') && !cardText.trim()) {
      return;
    }
    const requestId = ++cardRequestRef.current;
    const revAtStart = cardRev.current;
    setCardBusy(true);
    const previousTexts = cardHistory.map((entry) => entry.text).concat(cardText).filter(Boolean);
    const result = await resolveGreetingCardText({
      action,
      currentText: cardText,
      previousTexts,
      intent,
      preview,
    });
    if (requestId !== cardRequestRef.current) return;
    setCardBusy(false);
    if (cardRev.current !== revAtStart) return;
    if (!result.text.trim()) {
      return;
    }
    setCardText(result.text);
    setCardHistory((history) => [
      ...history,
      { action, text: result.text, createdAt: new Date().toISOString() },
    ]);
  };

  const selectCardMode = (mode: 'user' | 'ai') => {
    if (mode === cardMode) return;
    cardModeRef.current = mode;
    setCardMode(mode);
    if (mode === 'ai' && !cardText.trim()) void onCardAction('generate');
  };

  const cartPreview = useMemo(
    () => (preview ? withWrapperVaseSelection(preview, activeWrapper, activeVase) : null),
    [preview, activeWrapper, activeVase],
  );
  const effectivePreview = useMemo(() => {
    if (!preview) return null;
    const base = withWrapperVaseSelection(preview, activeWrapper, activeVase);
    return manualPicks ? withManualStemPicks(base, manualPicks) : base;
  }, [preview, activeWrapper, activeVase, manualPicks]);
  const backdropOptions: GreetingCardBackdropOption[] = useMemo(
    () => (effectivePreview ? getGreetingCardBackdropOptions({ intent, preview: effectivePreview, cardText }) : []),
    [intent, effectivePreview, cardText],
  );
  const activeBackdrop = backdropOptions.find((o) => o.mode === backdropMode) ?? backdropOptions[0];
  const aiBackdropOption = backdropOptions.find((o) => o.mode === 'ai');
  const useAiBackdropImage = backdropMode === 'ai' && !!aiBackdropUrl;

  const handleGenerateCardBackdrop = async () => {
    if (!aiBackdropOption || backdropBusy) return;
    setBackdropBusy(true);
    const { url } = await generateAIWithPrompt(aiBackdropOption.imagePrompt, 'card-backdrop');
    setBackdropBusy(false);
    if (url) {
      setAiBackdropUrl(url);
      setBackdropMode('ai');
    }
  };

  const handleAdjustStem = (flower: StemFlowerDB, delta: number) => {
    if (!preview) return;
    const current = [...(manualPicks ?? preview.picks)];
    const idx = current.findIndex((p) => p.flower.id === flower.id);
    const maxStock = Math.max(0, Number(flower.stock) || 0);
    if (idx >= 0) {
      const nextQty = Math.min(maxStock, current[idx].quantity + delta);
      if (nextQty <= 0) current.splice(idx, 1);
      else current[idx] = { ...current[idx], quantity: nextQty };
    } else if (delta > 0 && maxStock > 0) {
      current.push({
        flower,
        quantity: 1,
        meaningHint: `${flower.name}: manuel eklendi`,
        imageUrl: (flower.image_url || '').trim() || null,
        unitPrice: Number(flower.price) || 0,
      });
    }
    setManualPicks(current);
  };

  const visualKey = useMemo(() => (cartPreview ? bouquetVisualKey(cartPreview) : null), [cartPreview]);
  const aiImageUrl =
    aiVisual.status === 'ready' && aiVisual.key === visualKey ? aiVisual.url : null;

  const generateAiVisual = async () => {
    if (!cartPreview || !visualKey || cartPreview.picks.length === 0) return;
    const requestId = ++aiRequestRef.current;
    const key = visualKey;
    setAiVisual({ status: 'loading', key });
    const { url } = await generateAIWithPrompt(buildBouquetImagePrompt(cartPreview), key);
    if (requestId !== aiRequestRef.current) return;
    setAiVisual(url ? { status: 'ready', key, url } : { status: 'error', key });
  };

  const handleAiImageError = () => {
    if (aiVisual.status === 'ready') setAiVisual({ status: 'error', key: aiVisual.key });
  };

  const handleAddToCart = () => {
    const basePreview = effectivePreview ?? preview;
    if (!basePreview || !canAddPreviewToCart(basePreview)) return;
    const customPreview = withWrapperVaseSelection(basePreview, activeWrapper, activeVase);
    const product = buildCartProductFromPreview(intent, customPreview, cardText, cardHistory, aiImageUrl);
    onAddToCart(product, 1);
    setAddedFlash(true);
    setTimeout(() => {
      setAddedFlash(false);
      onClose();
      window.location.hash = '#/sepet';
    }, 600);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex justify-end">
      <button
        type="button"
        className="absolute inset-0 bg-sand-900/40 backdrop-blur-[2px]"
        aria-label="Kapat"
        onClick={onClose}
      />
      <div className="relative w-full max-w-xl h-full bg-gradient-to-b from-sand-50 to-white shadow-2xl border-l border-sand-200 flex flex-col animate-slide-up">
        <header className="flex items-start justify-between gap-3 px-5 py-4 border-b border-sand-200 bg-white/90">
          <div>
            <p className="text-xs font-semibold text-brand-700 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Kendi Buketini Daha Anlamlı Yarat
            </p>
            <h2 className="font-display text-xl font-bold text-sand-900 mt-1">
              Anlamlı aranjman sihirbazı
            </h2>
            <p className="text-xs text-sand-500 mt-1">
              Yalnızca mağaza envanterindeki aktif ve stoklu çiçekler kullanılır.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-sand-100 text-sand-600"
            aria-label="Paneli kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {loadingInv && (
            <p className="text-sm text-sand-500">Gerçek envanter yükleniyor…</p>
          )}
          {invError && (
            <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-100 rounded-2xl p-3">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              {invError}
            </div>
          )}
          {inventory && !loadingInv && !invError && inventory.stems.length === 0 && (
            <div className="text-sm text-sand-700 bg-sand-50 border border-sand-200 rounded-2xl p-3">
              Aktif ve stoklu sap çiçeği bulunamadı. Hayali çiçek eklenmedi.
            </div>
          )}

          {clarification && (
            <div className="flex items-start gap-2 text-sm text-amber-900 bg-amber-50 border border-amber-100 rounded-2xl p-3">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Netleştirme sorusu</p>
                <p className="mt-0.5">{clarification}</p>
              </div>
            </div>
          )}

          {prediction && prediction.status === 'pending' && (
            <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-4 space-y-3">
              <p className="text-sm font-semibold text-brand-800 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> Şeffaf AI tahmini
              </p>
              <p className="text-sm text-sand-700 leading-relaxed">{prediction.rationale}</p>
              <ul className="text-xs text-sand-600 space-y-1">
                {prediction.fields.colorPreference && (
                  <li>Renk → {prediction.fields.colorPreference}</li>
                )}
                {prediction.fields.seasonalCharacter && (
                  <li>Karakter → {prediction.fields.seasonalCharacter}</li>
                )}
                {prediction.fields.stemBudgetBand && (
                  <li>Adet → {prediction.fields.stemBudgetBand}</li>
                )}
                {prediction.fields.cardTone && <li>Kart tonu → {prediction.fields.cardTone}</li>}
                {prediction.fields.taste?.style && (
                  <li>Tarz → {prediction.fields.taste.style}</li>
                )}
              </ul>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={acceptPrediction}
                  className="px-3 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold inline-flex items-center gap-1"
                >
                  <Check className="w-4 h-4" /> Onayla
                </button>
                <button
                  type="button"
                  onClick={rejectPrediction}
                  className="px-3 py-2 rounded-xl border border-sand-300 text-sand-700 text-sm font-medium"
                >
                  Değiştir / reddet
                </button>
              </div>
            </div>
          )}

          {step === 'purpose' && (
            <Section title="1. Gönderim amacı">
              <div className="flex flex-wrap gap-2">
                {PURPOSE_OPTIONS.map((opt) => (
                  <Chip
                    key={opt}
                    label={opt}
                    selected={intent.purpose === opt}
                    onClick={() => setIntent({ ...intent, purpose: opt as BouquetPurposeOption })}
                  />
                ))}
              </div>
              <input
                className="mt-3 w-full rounded-xl border border-sand-200 px-3 py-2 text-sm"
                placeholder="Opsiyonel özel not (amaç)"
                value={intent.purposeNote || ''}
                onChange={(e) => setIntent({ ...intent, purposeNote: e.target.value })}
              />
            </Section>
          )}

          {step === 'recipient' && (
            <Section title="2. Alıcı & bağ">
              <div className="flex flex-wrap gap-2">
                {RECIPIENT_OPTIONS.map((opt) => (
                  <Chip
                    key={opt}
                    label={opt}
                    selected={intent.recipient === opt}
                    onClick={() => setIntent({ ...intent, recipient: opt as BouquetRecipientOption })}
                  />
                ))}
              </div>
              <input
                className="mt-3 w-full rounded-xl border border-sand-200 px-3 py-2 text-sm"
                placeholder="Kişinin adı (kartta yazsın istersen — örn. Zeynep)"
                value={intent.recipientCustom || ''}
                onChange={(e) => setIntent({ ...intent, recipientCustom: e.target.value })}
              />
              <p className="text-xs text-sand-500 mt-1.5">
                Seçtiğin yakınlık (ör. Sevgilisi, Akraba) kart tonunu ayarlar; kartta ilişki adı yerine girersen kişinin adı yazılır.
              </p>
            </Section>
          )}

          {step === 'color' && (
            <Section title="3. Renk tercihi">
              <div className="flex flex-wrap gap-2">
                {COLOR_OPTIONS.map((opt) => (
                  <Chip
                    key={opt}
                    label={opt}
                    selected={intent.colorPreference === opt}
                    onClick={() => setIntent({ ...intent, colorPreference: opt as BouquetColorPreference })}
                  />
                ))}
              </div>
              <input
                className="mt-3 w-full rounded-xl border border-sand-200 px-3 py-2 text-sm"
                placeholder="Serbest renk / çiçek isteği"
                value={intent.colorFreeText || ''}
                onChange={(e) => setIntent({ ...intent, colorFreeText: e.target.value })}
              />
            </Section>
          )}

          {step === 'season' && (
            <Section title="4. Mevsimsel karakter">
              <div className="flex flex-wrap gap-2">
                {SEASON_OPTIONS.map((opt) => (
                  <Chip
                    key={opt}
                    label={opt}
                    selected={intent.seasonalCharacter === opt}
                    onClick={() =>
                      setIntent({ ...intent, seasonalCharacter: opt as BouquetSeasonalCharacter })
                    }
                  />
                ))}
              </div>
            </Section>
          )}

          {step === 'stemBudget' && (
            <Section title="5. Adet / bütçe (min. 3 sap)">
              <div className="flex flex-wrap gap-2">
                {STEM_BAND_OPTIONS.map((opt) => (
                  <Chip
                    key={opt}
                    label={opt}
                    selected={intent.stemBudgetBand === opt}
                    onClick={() => setIntent({ ...intent, stemBudgetBand: opt as BouquetStemBudgetBand })}
                  />
                ))}
              </div>
              {intent.stemBudgetBand === 'Bütçe Bandı' && (
                <input
                  type="number"
                  min={0}
                  className="mt-3 w-full rounded-xl border border-sand-200 px-3 py-2 text-sm"
                  placeholder="Yaklaşık üst bütçe (₺)"
                  value={intent.budgetAmountTry ?? ''}
                  onChange={(e) =>
                    setIntent({
                      ...intent,
                      budgetAmountTry: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                />
              )}
            </Section>
          )}

          {step === 'cardTone' && (
            <Section title="6. Tebrik kartı dili">
              <div className="flex flex-wrap gap-2">
                {CARD_TONE_OPTIONS.map((opt) => (
                  <Chip
                    key={opt}
                    label={opt}
                    selected={intent.cardTone === opt}
                    onClick={() => setIntent({ ...intent, cardTone: opt as GreetingCardTone })}
                  />
                ))}
              </div>
              <textarea
                className="mt-3 w-full rounded-xl border border-sand-200 px-3 py-2 text-sm min-h-[72px]"
                placeholder="Opsiyonel özel not (karta eklenebilir)"
                value={intent.cardSpecialNote || ''}
                onChange={(e) => setIntent({ ...intent, cardSpecialNote: e.target.value })}
              />
            </Section>
          )}

          {step === 'taste' && (
            <Section title="7. Zevk, tarz & hassasiyet (dinamik)">
              {tasteSteps.length === 0 && (
                <p className="text-sm text-sand-500">Bu amaç için ek zevk sorusu yok; devam edebilirsin.</p>
              )}
              {tasteSteps.includes('style') && (
                <Sub title="Tarz ve duruş">
                  {STYLE_OPTIONS.map((opt) => (
                    <Chip
                      key={opt}
                      label={opt}
                      selected={intent.taste?.style === opt}
                      onClick={() =>
                        setIntent({
                          ...intent,
                          taste: { ...intent.taste, style: opt as BouquetStylePreference },
                        })
                      }
                    />
                  ))}
                </Sub>
              )}
              {tasteSteps.includes('arrangement') && (
                <Sub title="Düzen">
                  {ARRANGEMENT_OPTIONS.map((opt) => (
                    <Chip
                      key={opt}
                      label={opt}
                      selected={intent.taste?.arrangement === opt}
                      onClick={() =>
                        setIntent({
                          ...intent,
                          taste: {
                            ...intent.taste,
                            arrangement: opt as BouquetArrangementPreference,
                          },
                        })
                      }
                    />
                  ))}
                </Sub>
              )}
              {tasteSteps.includes('scent') && (
                <Sub title="Koku ve hassasiyet">
                  {SCENT_OPTIONS.map((opt) => (
                    <Chip
                      key={opt}
                      label={opt}
                      selected={intent.taste?.scent === opt}
                      onClick={() =>
                        setIntent({
                          ...intent,
                          taste: { ...intent.taste, scent: opt as BouquetScentPreference },
                        })
                      }
                    />
                  ))}
                </Sub>
              )}
              {tasteSteps.includes('avoidance') && (
                <Sub title="Kaçınılacaklar">
                  {AVOIDANCE_OPTIONS.map((opt) => {
                    const selected = intent.taste?.avoidances?.includes(opt);
                    return (
                      <Chip
                        key={opt}
                        label={opt}
                        selected={!!selected}
                        onClick={() => {
                          const current = intent.taste?.avoidances || [];
                          const next = selected
                            ? current.filter((a) => a !== opt)
                            : [...current, opt as BouquetAvoidancePreference];
                          setIntent({
                            ...intent,
                            taste: { ...intent.taste, avoidances: next },
                          });
                        }}
                      />
                    );
                  })}
                </Sub>
              )}
            </Section>
          )}

          {step === 'review' && (
            <Section title="Özet & üret">
              <dl className="text-sm space-y-1.5 text-sand-700">
                <div><span className="font-semibold">Amaç:</span> {intent.purpose || '—'}</div>
                <div>
                  <span className="font-semibold">Alıcı:</span>{' '}
                  {intent.recipientCustom || intent.recipient || '—'}
                </div>
                <div>
                  <span className="font-semibold">Renk:</span>{' '}
                  {intent.colorFreeText || intent.colorPreference || '—'}
                </div>
                <div><span className="font-semibold">Karakter:</span> {intent.seasonalCharacter || '—'}</div>
                <div><span className="font-semibold">Adet:</span> {intent.stemBudgetBand || '—'}</div>
                <div><span className="font-semibold">Kart:</span> {intent.cardTone || '—'}</div>
              </dl>
              <button
                type="button"
                onClick={runCuration}
                className="mt-4 w-full py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-bold flex items-center justify-center gap-2"
              >
                <Flower2 className="w-5 h-5" />
                Gerçek envanterden buket öner
              </button>
            </Section>
          )}

          {step === 'preview' && preview && (
            <Section title="Canlı önizleme & tebrik kartı">
              {preview.match.unavailableRequests.length > 0 && (
                <div className="text-sm text-amber-900 bg-amber-50 border border-amber-100 rounded-2xl p-3 mb-3 space-y-1">
                  {preview.match.unavailableRequests.map((u) => (
                    <p key={u}>⚠ {u}</p>
                  ))}
                  {preview.match.nearestAlternatives.map((a) => (
                    <p key={a.stemFlowerId} className="text-xs">
                      Alternatif: {a.name} — {a.reason}
                    </p>
                  ))}
                </div>
              )}
              <p className="text-xs text-sand-500 mb-3">{preview.match.notes}</p>
              <ArrangementPreview
              preview={effectivePreview ?? preview}
                visual={
                  aiVisual.status === 'loading' ? (
                    <AiVisualSkeleton />
                  ) : aiImageUrl ? (
                    <AiVisualImage url={aiImageUrl} onError={handleAiImageError} />
                  ) : null
                }
              />
{effectivePreview && (
                <div className="mb-4 rounded-2xl border border-sand-200 bg-white p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-sand-800">Çiçekleri düzenle</p>
                    {manualPicks && (
                      <button type="button" onClick={() => setManualPicks(null)} className="text-xs text-brand-700 hover:underline">
                        Öneriye dön
                      </button>
                    )}
                  </div>
                  {effectivePreview.picks.map((pick) => {
                    const maxStock = Number(pick.flower.stock) || 0;
                    return (
                      <div key={pick.flower.id} className="flex items-center justify-between gap-2 text-xs py-1 border-t border-sand-100">
                        <span className="font-medium text-sand-800 truncate">{pick.flower.name} (₺{pick.unitPrice})</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button type="button" onClick={() => handleAdjustStem(pick.flower, -1)} className="w-6 h-6 rounded-lg border border-sand-200">-</button>
                          <span className="w-5 text-center font-semibold">{pick.quantity}</span>
                          <button type="button" disabled={pick.quantity >= maxStock} onClick={() => handleAdjustStem(pick.flower, 1)} className="w-6 h-6 rounded-lg border border-sand-200 disabled:opacity-40">+</button>
                          <button type="button" onClick={() => handleAdjustStem(pick.flower, -pick.quantity)} className="px-2 h-6 rounded-lg text-[11px] text-red-600">Kaldır</button>
                        </div>
                      </div>
                    );
                  })}
                  {inventory && inventory.stems.length > 0 && (
                    <select
                      className="w-full rounded-xl border border-sand-200 bg-sand-50 px-2.5 py-1.5 text-xs"
                      value=""
                      onChange={(e) => {
                        const stem = inventory.stems.find((s) => s.id === e.target.value);
                        if (stem) handleAdjustStem(stem, 1);
                      }}
                    >
                      <option value="">+ Stoktan çiçek ekle…</option>
                      {inventory.stems.map((s) => (
                        <option key={s.id} value={s.id}>{s.name} (stok: {s.stock}, ₺{Number(s.price || 0).toFixed(0)})</option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <AiVisualControls
                state={aiVisual}
                currentKey={visualKey}
                canGenerate={preview.picks.length > 0}
                onGenerate={generateAiVisual}
              />

              <div className="space-y-3 mb-4 text-sm text-sand-700 bg-sand-50/80 border border-sand-200 rounded-2xl p-3">
                <div>
                  <label className="block text-xs font-semibold text-sand-600 mb-1">
                    Ambalaj: {activeWrapper?.name || 'Yok'}
                  </label>
                  <select
                    className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-sand-800"
                    value={
                      selectedWrapperId === undefined
                        ? (preview.wrapper?.id ?? '__NONE__')
                        : (selectedWrapperId ?? '__NONE__')
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedWrapperId(val === '__NONE__' ? null : val);
                    }}
                  >
                    <option value="__NONE__">Ambalaj istemiyorum (Çıkar)</option>
                    {(inventory?.wrappers || []).map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} (+₺{Number(w.price || 0).toFixed(0)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-sand-600 mb-1">
                    Vazo: {activeVase?.name || 'Yok'}
                  </label>
                  <select
                    className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-sand-800"
                    value={
                      selectedVaseId === undefined
                        ? (preview.vase?.id ?? '__NONE__')
                        : (selectedVaseId ?? '__NONE__')
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedVaseId(val === '__NONE__' ? null : val);
                    }}
                  >
                    <option value="__NONE__">Vazo istemiyorum (Çıkar)</option>
                    {(inventory?.vases || []).map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} (+₺{Number(v.price || 0).toFixed(0)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-1 border-t border-sand-200 flex items-center justify-between">
                  <span className="text-xs">Sap: {effectivePreview?.totalStems ?? preview.totalStems}(min. 3)</span>
                  <span className="font-bold text-sand-900 text-base">
                  Toplam: ₺{(effectivePreview?.grandTotal ?? preview.grandTotal).toFixed(0)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-sm font-semibold text-sand-800">Tebrik kartı</label>
                {cardText.trim() && (
                  <button
                    type="button"
                    onClick={() => rememberCardEdit('')}
                    className="text-xs text-sand-500 hover:text-sand-800 underline"
                  >
                    Kartı temizle
                  </button>
                )}
              </div>
              <p className="text-xs text-sand-500 mb-2">
                Ton: {intent.cardTone || 'Samimi'} · İlişki: {intent.recipientCustom || intent.recipient || '—'}
              </p>
              <div className="flex gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => selectCardMode('user')}
                  className={`px-3 py-2 rounded-xl text-sm font-medium border ${
                    cardMode === 'user'
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-sand-700 border-sand-200'
                  }`}
                >
                  Ben Yazayım
                </button>
                <button
                  type="button"
                  onClick={() => selectCardMode('ai')}
                  className={`px-3 py-2 rounded-xl text-sm font-medium border inline-flex items-center gap-1 ${
                    cardMode === 'ai'
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-sand-700 border-sand-200'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" /> AI Yazsın
                </button>
              </div>
              <p className="text-xs text-sand-500 mb-2">Çiçek veya adet değişince bu metin durur.</p>
              {cardMode === 'user' && (
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {[
                    'İyi ki varsın, bugün seni düşünerek seçildi.',
                    'Tüm içten tebriklerimle; yeni adımların hep güzel olsun.',
                    'Kalbime dokunan varlığın için içten bir teşekkür ve sevgiyle.',
                  ].map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => rememberCardEdit(tpl)}
                      className="text-xs px-2.5 py-1 rounded-xl bg-sand-100 hover:bg-sand-200 text-sand-700 text-left"
                    >
                      Şablon: {tpl.slice(0, 28)}…
                    </button>
                  ))}
                </div>
              )}
              <textarea
                className="w-full rounded-2xl border border-sand-200 px-3 py-2 text-sm min-h-[110px]"
                style={{
                  borderColor: activeBackdrop?.borderColor,
                  color: activeBackdrop?.textColor,
                }}
                placeholder={
                  cardMode === 'user'
                    ? 'Kartını buraya yaz'
                    : 'AI taslağı burada görünür; istersen düzenleyebilirsin'
                }
                value={cardText}
                onChange={(e) => rememberCardEdit(e.target.value)}
              />
              
                <div className="flex flex-wrap gap-2 mt-2">
                  <button
                    type="button"
                    disabled={cardBusy}
                    onClick={() => onCardAction('shorter')}
                    className="px-3 py-2 rounded-xl border border-sand-200 text-sm inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <Minimize2 className="w-3.5 h-3.5" /> Daha kısa yap
                  </button>
                  <button
                    type="button"
                    disabled={cardBusy}
                    onClick={() => onCardAction('more_emotional')}
                    className="px-3 py-2 rounded-xl border border-sand-200 text-sm inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <Heart className="w-3.5 h-3.5" /> Daha duygusal yap
                  </button>
                  <button
                    type="button"
                    disabled={cardBusy}
                    onClick={() => onCardAction('regenerate')}
                    className="px-3 py-2 rounded-xl border border-sand-200 text-sm inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> {cardBusy ? 'Yazılıyor…' : 'Tekrar üret'}
                  </button>
                </div>
                
              <button
                type="button"
                disabled={!canAddPreviewToCart(effectivePreview ?? preview) || addedFlash}
                onClick={handleAddToCart}
                className="mt-4 w-full py-3.5 rounded-2xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-bold flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-5 h-5" />
                {addedFlash ? 'Sepete eklendi…' : 'Buket + kartı sepete ekle'}
              </button>
            </Section>
          )}
        </div>

        <footer className="border-t border-sand-200 px-5 py-3 flex items-center justify-between gap-2 bg-white">
          <button
            type="button"
            onClick={goPrev}
            disabled={step === 'purpose'}
            className="px-4 py-2 rounded-xl text-sm font-medium text-sand-600 disabled:opacity-40"
          >
            Geri
          </button>
          {step !== 'preview' && step !== 'review' && (
            <button
              type="button"
              onClick={goNext}
              className="px-4 py-2.5 rounded-xl bg-sand-900 text-white text-sm font-semibold inline-flex items-center gap-1"
            >
              İleri <ChevronRight className="w-4 h-4" />
            </button>
          )}
          {step === 'review' && (
            <button
              type="button"
              onClick={runCuration}
              className="px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold"
            >
              Öneriyi oluştur
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}

type AiVisualState =
  | { status: 'idle' }
  | { status: 'loading'; key: string }
  | { status: 'ready'; key: string; url: string }
  | { status: 'error'; key: string };

function AiVisualSkeleton() {
  return (
    <div
      className="relative flex aspect-square w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-3xl border border-sand-200 bg-gradient-to-br from-sand-100 via-brand-50 to-sand-100 animate-pulse"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
      <span className="text-xs font-medium text-sand-600">Buket görseli oluşturuluyor…</span>
    </div>
  );
}

function AiVisualImage({ url, onError }: { url: string; onError: () => void }) {
  return (
    <figure className="overflow-hidden rounded-3xl border border-sand-200 bg-white">
      <img
        src={url}
        alt="Yapay zekâ ile oluşturulmuş temsili buket fotoğrafı"
        className="aspect-square w-full object-cover"
        onError={onError}
      />
      <figcaption className="px-3 py-1.5 text-[11px] text-sand-500">
        Yapay zekâ temsili görsel
      </figcaption>
    </figure>
  );
}

function AiVisualControls({
  state,
  currentKey,
  canGenerate,
  onGenerate,
}: {
  state: AiVisualState;
  currentKey: string | null;
  canGenerate: boolean;
  onGenerate: () => void;
}) {
  const loading = state.status === 'loading';
  const stale = state.status === 'ready' && state.key !== currentKey;
  const current = state.status === 'ready' && !stale;
  const label = loading
    ? 'Görsel oluşturuluyor…'
    : state.status === 'error'
      ? 'Tekrar dene'
      : stale
        ? 'Görseli güncelle'
        : current
          ? 'Yeniden oluştur'
          : 'Buketi Yapay Zeka ile Görselleştir';

  return (
    <div className="mb-4 space-y-2">
      {state.status === 'error' && (
        <p className="flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
          Aranjman listesi hazırlandı, görsel oluşturulamadı. Sepete ekleyerek devam edebilirsin.
        </p>
      )}
      {stale && (
        <p className="rounded-xl border border-sand-200 bg-sand-50 px-3 py-2 text-xs text-sand-600">
          Buket değişti; önceki görsel güncel değil ve sepete eklenmeyecek.
        </p>
      )}
      <button
        type="button"
        onClick={onGenerate}
        disabled={loading || !canGenerate}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
        {label}
      </button>
      {state.status === 'idle' && (
        <p className="text-[11px] text-sand-500">
          Görsel yalnızca bu butona bastığında üretilir; adet veya seçim değişince otomatik üretilmez.
        </p>
      )}
    </div>
  );
}

function ArrangementPreview({ preview, visual }: { preview: CuratedBouquetPreview; visual?: ReactNode }) {
  const arrangement = preview.arrangement;
  const stems = preview.picks.map((pick) => ({
    name: pick.flower.name,
    quantity: pick.quantity,
    imageUrl: safeImageUrl(pick.imageUrl),
  }));
  const { visible, total, hidden } = expandBouquetStems(stems);

  return (
    <div className="mb-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-sand-500 mb-2">
        Yerleşim · {arrangement || 'Düzen tercihi yok'}
      </p>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_11rem] sm:items-start">
        {visual ?? <BouquetArrangementScene
          stems={stems}
          arrangement={arrangement}
          wrapperColorHex={safeColorHex(preview.wrapper?.color_hex)}
          vaseImageUrl={safeImageUrl(preview.vase?.image_url)}
        />}
        <div className="rounded-2xl border border-sand-200 bg-white/80 p-3">
          <p className="text-xs font-semibold text-sand-800">Toplam {total} sap</p>
          {!visual && hidden > 0 && (
            <p className="mt-0.5 text-[11px] text-sand-500">
              Sahnede {visible.length} sap çizildi, {hidden} sap daha var.
            </p>
          )}
          <ul className="mt-2 space-y-1.5">
            {preview.picks.map((pick) => (
              <li key={pick.flower.id} className="text-xs text-sand-700">
                <span className="font-semibold text-sand-800">{pick.flower.name}</span>
                <span className="block text-[11px] text-sand-500">
                  {pick.quantity} sap · ₺{pick.unitPrice}
                </span>
                {pick.meaningHint ? (
                  <span className="block text-[11px] text-brand-700">{pick.meaningHint}</span>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="mt-2 border-t border-sand-100 pt-2 text-[11px] text-sand-500">
            Ambalaj: {preview.wrapper?.name || 'Yok'}
            <br />
            Vazo: {preview.vase?.name || 'Yok'}
          </p>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="font-display text-lg font-bold text-sand-900">{title}</h3>
      {children}
    </section>
  );
}

function Sub({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2 mt-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-sand-500">{title}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
