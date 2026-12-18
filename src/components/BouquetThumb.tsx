import { useState } from 'react';
import type { CustomBouquetDetails } from '../types';
import { BouquetArrangementScene, safeImageUrl, sceneFromCustomDetails } from './BouquetArrangementScene';

/** Özel buket küçük görseli: AI fotoğrafı varsa onu, yoksa/yüklenemezse demet sahnesini gösterir. */
export default function BouquetThumb({ details }: { details: CustomBouquetDetails | null | undefined }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const aiUrl = safeImageUrl(details?.aiGeneratedImageUrl);

  if (aiUrl && aiUrl !== failedUrl) {
    return (
      <span className="relative block h-full w-full">
        <img
          src={aiUrl}
          alt="Yapay zekâ temsili buket görseli"
          title="Yapay zekâ temsili görsel"
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(aiUrl)}
        />
        <span className="absolute bottom-0.5 left-0.5 rounded bg-black/55 px-1 text-[8px] font-semibold leading-tight text-white">
          AI
        </span>
      </span>
    );
  }

  return <BouquetArrangementScene variant="compact" {...sceneFromCustomDetails(details)} />;
}
