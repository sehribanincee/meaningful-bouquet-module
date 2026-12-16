import type { BouquetArrangementPreference, CustomBouquetDetails } from '../types';

/** Sahnede çizilen sap üst sınırı. Kalan adet metinle yazılır. */
export const MAX_VISIBLE_BOUQUET_STEMS = 9;

export type BouquetSceneStem = {
  name: string;
  quantity: number;
  imageUrl: string | null;
};

type Spread = {
  maxDeg: number;
  lengthScale: number;
  lengthJitter: number;
  angleJitter: number;
};

function spreadFor(arrangement: BouquetArrangementPreference | null): Spread {
  if (arrangement === 'Düzenli & klasik') {
    return { maxDeg: 18, lengthScale: 0.94, lengthJitter: 0, angleJitter: 0 };
  }
  if (arrangement === 'Doğal & dağınık') {
    return { maxDeg: 52, lengthScale: 0.84, lengthJitter: 0.16, angleJitter: 11 };
  }
  return { maxDeg: 32, lengthScale: 0.9, lengthJitter: 0.04, angleJitter: 2 };
}

function signedNoise(index: number): number {
  const n = ((index * 17 + 3) % 7) - 3;
  return n / 3;
}

export function safeColorHex(value: string | null | undefined): string | null {
  const v = (value || '').trim();
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v) ? v : null;
}

export function safeImageUrl(value: string | null | undefined): string | null {
  const v = (value || '').trim();
  return v || null;
}

/** Adede göre sapları karıştırarak genişletir; görünenleri üst sınırda keser. */
export function expandBouquetStems(
  stems: BouquetSceneStem[],
  cap = MAX_VISIBLE_BOUQUET_STEMS,
): { visible: BouquetSceneStem[]; total: number; hidden: number } {
  const buckets = stems
    .map((stem) => ({
      stem,
      left: Math.max(0, Math.floor(Number(stem.quantity) || 0)),
    }))
    .filter((bucket) => bucket.left > 0);
  const total = buckets.reduce((sum, bucket) => sum + bucket.left, 0);
  const visible: BouquetSceneStem[] = [];
  const limit = Math.min(total, cap);
  while (visible.length < limit) {
    let progressed = false;
    for (const bucket of buckets) {
      if (bucket.left <= 0 || visible.length >= limit) continue;
      visible.push(bucket.stem);
      bucket.left -= 1;
      progressed = true;
    }
    if (!progressed) break;
  }
  return { visible, total, hidden: Math.max(0, total - visible.length) };
}

export function sceneFromCustomDetails(details: CustomBouquetDetails | null | undefined): {
  stems: BouquetSceneStem[];
  arrangement: BouquetArrangementPreference | null;
  wrapperColorHex: string | null;
  vaseImageUrl: string | null;
} {
  return {
    stems: (details?.items ?? []).map((item) => ({
      name: item.name,
      quantity: item.quantity,
      imageUrl: safeImageUrl(item.imageUrl),
    })),
    arrangement: details?.arrangement ?? details?.meaningfulContext?.taste?.arrangement ?? null,
    wrapperColorHex: safeColorHex(details?.wrapper?.colorHex),
    vaseImageUrl: safeImageUrl(details?.vase?.imageUrl),
  };
}

type Props = {
  stems: BouquetSceneStem[];
  arrangement: BouquetArrangementPreference | null;
  wrapperColorHex?: string | null;
  vaseImageUrl?: string | null;
  variant?: 'stage' | 'compact';
};

export function BouquetArrangementScene({
  stems,
  arrangement,
  wrapperColorHex,
  vaseImageUrl,
  variant = 'stage',
}: Props) {
  const compact = variant === 'compact';
  const spread = spreadFor(arrangement);
  const { visible, hidden, total } = expandBouquetStems(stems);
  const hex = safeColorHex(wrapperColorHex);
  const vase = safeImageUrl(vaseImageUrl);
  const count = visible.length;
  const bloom = compact ? 16 : 56;
  const pivotBottom = vase ? (compact ? '28%' : '26%') : hex ? (compact ? '20%' : '22%') : compact ? '10%' : '12%';

  return (
    <div
      className={
        compact
          ? 'relative h-full w-full overflow-hidden bg-[#f6f1ea]'
          : 'relative h-72 w-full overflow-hidden rounded-3xl border border-sand-200 bg-[#f6f1ea]'
      }
      aria-label={
        hidden > 0
          ? `Buket sahnesi, ${count} sap görünüyor, ${hidden} sap daha`
          : `Buket sahnesi, ${total} sap`
      }
    >
      {vase && (
        <img
          src={vase}
          alt=""
          className="pointer-events-none absolute bottom-0 left-1/2 z-[2] -translate-x-1/2 object-contain object-bottom"
          style={{ height: compact ? '48%' : '40%', width: compact ? '78%' : '46%' }}
        />
      )}
      {hex && (
        <div
          aria-hidden
          className="absolute left-1/2 z-[3] -translate-x-1/2"
          style={{
            bottom: vase ? (compact ? '16%' : '12%') : compact ? '4%' : '6%',
            width: compact ? '68%' : '48%',
            height: compact ? '36%' : '38%',
            background: `linear-gradient(180deg, ${hex}cc, ${hex})`,
            clipPath: 'polygon(20% 0%, 80% 0%, 100% 100%, 0% 100%)',
          }}
        />
      )}
      {visible.map((stem, index) => {
        const t = count <= 1 ? 0 : (index / (count - 1)) * 2 - 1;
        const angle = t * spread.maxDeg + signedNoise(index) * spread.angleJitter;
        const length = spread.lengthScale + signedNoise(index + 2) * spread.lengthJitter;
        const url = safeImageUrl(stem.imageUrl);
        return (
          <div
            key={`${stem.name}-${index}`}
            className="absolute left-1/2"
            style={{
              zIndex: 20 + Math.round((1 - Math.abs(t)) * 12),
              bottom: pivotBottom,
              height: `${Math.round((compact ? 62 : 64) * length)}%`,
              width: bloom,
              marginLeft: -bloom / 2,
              transformOrigin: '50% 100%',
              transform: `rotate(${angle}deg)`,
            }}
          >
            <div
              aria-hidden
              className="absolute bottom-0 left-1/2 w-[2px] -translate-x-1/2 bg-emerald-900/65"
              style={{ height: '72%' }}
            />
            {url ? (
              <img
                src={url}
                alt={stem.name}
                className="absolute left-1/2 top-0 -translate-x-1/2 rounded-full border border-white bg-sand-100 object-cover shadow-sm"
                style={{ width: bloom, height: bloom }}
              />
            ) : (
              <div
                className="absolute left-1/2 top-0 -translate-x-1/2 rounded-full border border-dashed border-sand-300 bg-sand-100"
                style={{ width: bloom, height: bloom }}
                title={`${stem.name} · görsel yok`}
              />
            )}
          </div>
        );
      })}
      {hidden > 0 && (
        <span
          className={
            compact
              ? 'absolute right-0.5 top-0.5 z-40 rounded bg-white/90 px-1 text-[9px] font-semibold leading-tight text-sand-700'
              : 'absolute right-3 top-3 z-40 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-sand-800 shadow-sm'
          }
        >
          +{hidden} sap
        </span>
      )}
    </div>
  );
}
