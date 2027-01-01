'use client';

import Image from 'next/image';
import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { IconButton } from '@/components/ui/Button';

export function HeroShot() {
  const t = useTranslations('Hero');
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <IconButton
        variant="ghost"
        aria-label={t('expand')}
        title={t('expand')}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M2 6V2h4m4 0h4v4M2 10v4h4m4 0h4v-4" />
        </svg>
      </IconButton>
      <dialog
        ref={dialog}
        className="bg-surface text-foreground backdrop:bg-surface/90 m-auto w-[96vw] max-w-[1918px] rounded-2xl p-2"
        aria-label={t('expand')}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="flex items-center justify-between px-2 pb-2 text-sm">
          {t('expand')}
          <IconButton
            variant="secondary"
            aria-label={t('close')}
            onClick={() => dialog.current?.close()}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="m3 3 10 10M3 13 13 3" />
            </svg>
          </IconButton>
        </div>
        <Image
          src="/app/hero.png"
          alt={t('shotAlt')}
          width={1918}
          height={1031}
          sizes="96vw"
          className="mx-auto h-auto max-h-[80dvh] w-auto rounded-xl object-contain"
        />
      </dialog>
    </>
  );
}
