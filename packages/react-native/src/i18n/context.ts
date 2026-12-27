// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Internationalization context (private): locale, resolved strings and direction from the nearest
 * InternationalizationProvider. `null` means no provider: en-US strings, direction from I18nManager.
 */
import {createContext} from 'react';
import {intlConstructor} from './intlSupport';
import type {Strings} from './strings';

export type TextDirection = 'ltr' | 'rtl';

export interface InternationalizationValue {
  readonly locale: string;
  readonly strings: Strings;
  readonly direction: TextDirection;
}

export const InternationalizationContext =
  createContext<InternationalizationValue | null>(null);
InternationalizationContext.displayName = 'InternationalizationContext';

const RTL_LANGUAGES = new Set([
  'ar',
  'arc',
  'ckb',
  'dv',
  'fa',
  'ha',
  'he',
  'iw',
  'khw',
  'ks',
  'ku',
  'ps',
  'sd',
  'ug',
  'ur',
  'yi',
]);

/**
 * A locale's writing direction: `Intl.Locale` text info where the engine provides it, else the script's
 * known right-to-left languages (Hermes may not implement getTextInfo).
 */
export function getLocaleDirection(locale: string): TextDirection {
  try {
    const IntlLocale =
      intlConstructor<new (tag: string) => Record<string, unknown>>('Locale');
    if (IntlLocale) {
      const value = new IntlLocale(locale);
      const info =
        typeof value.getTextInfo === 'function'
          ? (value.getTextInfo as () => {direction?: string})()
          : (value.textInfo as {direction?: string} | undefined);
      if (info?.direction === 'rtl' || info?.direction === 'ltr') {
        return info.direction;
      }
    }
  } catch {
    // An invalid tag falls through to the language table.
  }
  const language = locale.split(/[-_]/)[0]?.toLowerCase() ?? '';
  return RTL_LANGUAGES.has(language) ? 'rtl' : 'ltr';
}

/** `pt-BR` → [`pt-BR`, `pt`]; a bare language → [language]. */
export function localeChain(locale: string): string[] {
  const parts = locale.split(/[-_]/);
  const chain = [locale];
  if (parts.length > 1 && parts[0]) {
    chain.push(parts[0]);
  }
  return chain;
}
