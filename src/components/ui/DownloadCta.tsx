'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PlatformIcon } from '@/components/download/PlatformIcon';
import { buttonClassName } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';
import { isExperimentalPlatform, type DownloadPlatform, type LatestRelease } from '@/lib/site';

/**
 * CTA de download que entrega o instalador do sistema, não uma página de
 * escolha.
 *
 * O HTML do servidor traz o rótulo genérico ("Baixar para desktop") apontando
 * para `/download`; a plataforma é detectada depois da hidratação e só então o
 * link vira o asset real da release. É de propósito: nada de adivinhar o SO no
 * servidor (o cache é compartilhado entre visitantes) e nada de layout shift —
 * só troca o href e o rótulo.
 *
 * Quando a release não tem asset para a plataforma detectada, o botão fica
 * desabilitado com o aviso "indisponível nesta versão" em vez de mandar o
 * usuário para um download quebrado.
 */

type Props = {
  release: LatestRelease;
  /** Na landing, direcione celulares para a lista de instaladores de desktop. */
  mobileHref?: string;
  size?: 'md' | 'lg';
  className?: string;
};

function detectPlatform(): DownloadPlatform | null {
  if (typeof navigator === 'undefined') return null;

  const hint = `${navigator.userAgent} ${navigator.platform ?? ''}`.toLowerCase();

  if (hint.includes('windows')) return 'windows';
  if (hint.includes('mac os') || hint.includes('macintosh') || hint.includes('macintel')) {
    return 'macos';
  }
  if (hint.includes('linux') || hint.includes('x11')) return 'linux';

  return null;
}

export function DownloadCta({ release, mobileHref, size = 'lg', className }: Props) {
  const t = useTranslations('Download');
  const [platform, setPlatform] = useState<DownloadPlatform | null>(null);

  useEffect(() => {
    // Os UAs de Android e iOS também contêm "Linux" e "Mac OS".
    if (
      mobileHref &&
      (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
    ) {
      setPlatform(null);
      return;
    }
    setPlatform(detectPlatform());
  }, [mobileHref]);

  const asset = platform ? release.downloads[platform].files[0] : undefined;
  const unavailable = platform !== null && !asset;
  const label = unavailable
    ? t('unavailable')
    : platform && asset
      ? t('downloadFor', { platform: t(`${platform}.label`) })
      : t('downloadGeneric');
  const experimental = platform && !unavailable ? isExperimentalPlatform(platform) : false;
  const actionClass = buttonClassName({
    variant: 'primary',
    size: size === 'lg' ? 'lg' : 'md',
    className,
  });

  const content = (
    <>
      {platform ? <PlatformIcon platform={platform} size={17} /> : null}
      <span>{label}</span>
      {experimental ? (
        <span className="text-accent-foreground/70">· {t('experimentalBadge')}</span>
      ) : null}
    </>
  );

  if (platform) {
    if (asset) {
      return (
        <a href={asset.url} className={actionClass}>
          {content}
        </a>
      );
    }

    return (
      <button type="button" disabled className={actionClass}>
        {content}
      </button>
    );
  }

  return (
    <Link href={mobileHref ?? '/download'} className={actionClass}>
      {content}
    </Link>
  );
}
