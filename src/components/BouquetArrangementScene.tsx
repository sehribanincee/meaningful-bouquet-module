import { useState } from 'react';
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
  /** Klasikte orta saplar uzun, kenarlar kısa: kubbe. */
  domeDrop: number;
  lengthJitter: number;
  angleJitter: number;
  bloomJitter: number;
};

function spreadFor(arrangement: BouquetArrangementPreference | null): Spread {
  if (arrangement === 'Düzenli & klasik') {
    return { maxDeg: 20, lengthScale: 0.96, domeDrop: 0.14, lengthJitter: 0, angleJitter: 0, bloomJitter: 0 };
  }
  if (arrangement === 'Doğal & dağınık') {
    return { maxDeg: 54, lengthScale: 0.86, domeDrop: 0, lengthJitter: 0.16, angleJitter: 12, bloomJitter: 0.18 };
  }
  return { maxDeg: 34, lengthScale: 0.92, domeDrop: 0.06, lengthJitter: 0.05, angleJitter: 3, bloomJitter: 0.06 };
}

function signedNoise(index: number): number {
  const n = ((index * 17 + 3) % 7) - 3;
  return n / 3;
}

/** Geçerli #rgb / #rrggbb değerini #rrggbb olarak döndürür; değilse null. */
export function safeColorHex(value: string | null | undefined): string | null {
  const v = (value || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(v)) {
    return `#${v
      .slice(1)
      .split('')
      .map((c) => c + c)
      .join('')}`.toLowerCase();
  }
  return null;
}

/** Yalnızca kayıttaki gerçek URL; boş veya desteklenmeyen şema null olur. Yedek URL yok. */
export function safeImageUrl(value: string | null | undefined): string | null {
  const v = (value || '').trim();
  if (!v) return null;
  return /^(https?:\/\/|\/\/|\/|\.\/|data:image\/)/i.test(v) ? v : null;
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
  const [failedUrls, setFailedUrls] = useState<ReadonlySet<string>>(() => new Set());
  const markFailed = (url: string) =>
    setFailedUrls((prev) => (prev.has(url) ? prev : new Set(prev).add(url)));
  const usable = (url: string | null | undefined) => {
    const safe = safeImageUrl(url);
    return safe && !failedUrls.has(safe) ? safe : null;
  };

  const compact = variant === 'compact';
  const spread = spreadFor(arrangement);
  const { visible, hidden, total } = expandBouquetStems(stems);
  const hex = safeColorHex(wrapperColorHex);
  const vase = usable(vaseImageUrl);
  const count = visible.length;
  const baseBloom = compact ? 16 : 56;
  const pivotBottom = vase ? (compact ? '30%' : '28%') : hex ? (compact ? '18%' : '20%') : compact ? '10%' : '12%';

  const frameClass = compact
    ? 'relative h-full w-full overflow-hidden bg-[#f6f1ea]'
    : 'relative h-72 w-full overflow-hidden rounded-3xl border border-sand-200 bg-[#f6f1ea]';

  if (count === 0) {
    return (
      <div className={`${frameClass} flex items-center justify-center`} aria-label="Buket görseli yok">
        <span
          className={
            compact
              ? 'px-1 text-center text-[9px] font-medium leading-tight text-sand-500'
              : 'text-sm font-medium text-sand-500'
          }
        >
          Görsel yok
        </span>
      </div>
    );
  }

  return (
    <div
      className={frameClass}
      role="img"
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
          onError={() => markFailed(vase)}
          className="pointer-events-none absolute bottom-0 left-1/2 z-[2] -translate-x-1/2 object-contain object-bottom"
          style={{ height: compact ? '42%' : '38%', width: compact ? '78%' : '46%' }}
        />
      )}
      {visible.map((stem, index) => {
        const t = count <= 1 ? 0 : (index / (count - 1)) * 2 - 1;
        const angle = t * spread.maxDeg + signedNoise(index) * spread.angleJitter;
        const length =
          spread.lengthScale - spread.domeDrop * t * t + signedNoise(index + 2) * spread.lengthJitter;
        const bloom = Math.round(baseBloom * (1 + signedNoise(index + 4) * spread.bloomJitter));
        const url = usable(stem.imageUrl);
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
              style={{ height: '78%' }}
            />
            {url ? (
              <img
                src={url}
                alt={stem.name}
                onError={() => markFailed(url)}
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
      {hex && (
        <div
          aria-hidden
          className="absolute left-1/2 z-[40] -translate-x-1/2"
          style={{
            bottom: vase ? (compact ? '18%' : '16%') : compact ? '2%' : '4%',
            width: compact ? '62%' : '40%',
            height: compact ? '30%' : '30%',
            backgroundColor: hex,
            backgroundImage: 'linear-gradient(90deg, rgba(0,0,0,0.08), rgba(255,255,255,0.12) 50%, rgba(0,0,0,0.08))',
            clipPath: 'polygon(0% 0%, 100% 0%, 60% 100%, 40% 100%)',
          }}
        >
          <div
            className="absolute left-1/2 -translate-x-1/2 bg-white/70"
            style={{ top: '52%', width: '34%', height: compact ? 2 : 4 }}
          />
        </div>
      )}
      {hidden > 0 && (
        <span
          className={
            compact
              ? 'absolute right-0.5 top-0.5 z-50 rounded bg-white/90 px-1 text-[9px] font-semibold leading-tight text-sand-700'
              : 'absolute right-3 top-3 z-50 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-sand-800 shadow-sm'
          }
        >
          +{hidden} sap
        </span>
      )}
    </div>
  );
}
