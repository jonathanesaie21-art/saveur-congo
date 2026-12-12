'use client';

import { useState } from 'react';
import { cn } from '../../lib/cn';

export interface PhotoProps {
  src: string | null | undefined;
  /** Décrire l'image. Pour une photo illustrative, l'indiquer (« Photographie illustrative — … »). */
  alt: string;
  className?: string;
  /** Image principale visible dès l'arrivée (ex. accueil) : chargée tout de suite. Les autres sont chargées au défilement. */
  priority?: boolean;
}

/** Image avec repli visuel si l'URL est absente ou en erreur. Remplaçable par next/image si les domaines sont configurés. */
export function Photo({ src, alt, className, priority = false }: PhotoProps) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={cn('flex h-full w-full items-center justify-center bg-[#d7d3bf] p-5 text-center', className)}>
        <div>
          <svg viewBox="0 0 100 70" className="mx-auto h-20 w-24" aria-hidden="true">
            <path d="M10 25h80c-5 45-75 45-80 0" fill="#244B3A" />
            <path d="M30 5q-10 10 0 15m20-15q-10 10 0 15m20-15q-10 10 0 15" stroke="#B66B43" fill="none" strokeWidth="3" />
          </svg>
          <span className="text-sm">{alt} · illustration indisponible</span>
        </div>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      onError={() => setFailed(true)}
      className={cn('h-full w-full object-cover', className)}
    />
  );
}