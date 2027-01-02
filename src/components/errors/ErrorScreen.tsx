'use client';

import en from '../../../messages/en.json';
import ptBR from '../../../messages/pt-BR.json';
import zhCN from '../../../messages/zh-CN.json';
import { Logo } from '@/components/brand/Logo';
import { Button, buttonClassName } from '@/components/ui/Button';
import { localizedPath } from '@/lib/locale';
import { ErrorIllustration, ErrorLandscape, type ErrorCode } from './ErrorLandscape';

const copy = { en: en.Errors, 'pt-BR': ptBR.Errors, 'zh-CN': zhCN.Errors };

export function ErrorScreen({ locale, code }: { locale: string; code: ErrorCode }) {
  const language = Object.hasOwn(copy, locale) ? (locale as keyof typeof copy) : 'en';
  const t = copy[language];
  const content = code === '404' ? t.notFound : t.unexpected;

  return (
    <div className="bg-background relative isolate flex min-h-dvh flex-col overflow-hidden">
      <ErrorLandscape />
      <header className="container-page flex h-20 shrink-0 items-center">
        <a
          href={localizedPath(language, '/')}
          className="focus-visible:outline-accent rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <Logo size={30} />
        </a>
      </header>

      <main
        id="main"
        className="container-page flex flex-1 flex-col items-center justify-center pt-6 pb-28 text-center sm:pb-36"
      >
        <ErrorIllustration code={code} />
        <div className="mx-auto mt-4 max-w-xl">
          <p className="sr-only">{code}</p>
          <h1 className="text-foreground text-4xl font-semibold tracking-tighter sm:text-5xl">
            {content.title}
          </h1>
          <p className="text-foreground-muted mx-auto mt-4 max-w-md text-lg leading-relaxed">
            {content.description}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {code === '500' ? (
              <Button size="lg" onClick={() => window.location.reload()}>
                <svg
                  aria-hidden="true"
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M13 8a5 5 0 1 1-1.3-3.4L14 7M14 3v4h-4" />
                </svg>
                {t.retry}
              </Button>
            ) : null}
            <a
              href={localizedPath(language, '/')}
              className={buttonClassName({
                variant: code === '404' ? 'primary' : 'secondary',
                size: 'lg',
              })}
            >
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m8 3-5 4.5V13h3.5V9.5h3V13H13V7.5L8 3Z" />
              </svg>
              {t.home}
            </a>
            {code === '404' && (
              <a
                href={localizedPath(language, '/docs')}
                className={buttonClassName({ variant: 'secondary', size: 'lg' })}
              >
                {t.docs}
              </a>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
