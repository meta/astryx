// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file resolve.ts
 * @input Key + values + locale + catalog + overrides
 * @output Formatted message string
 * @position Shared lookup + ICU formatting core, used by useTranslator().
 *
 * Lookup order:
 *   1. Per-locale override for the exact locale
 *   2. Per-locale override for a parent locale (pt-BR → pt)
 *   3. Shipped catalog entry for the exact locale
 *   4. Shipped catalog entry for a parent locale (pt-BR → pt)
 *   5. Shipped English: the English registered by the loaded modules that
 *      name the key (englishFallback.ts), or the whole catalog on public
 *      paths that resolve arbitrary keys
 *   6. The key itself (dev-visible fallback, warns once)
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/i18n/useTranslator.ts
 * - /packages/core/src/i18n/englishFallback.ts
 * - /packages/core/src/i18n/__tests__/resolve.test.ts
 */

import IntlMessageFormat from 'intl-messageformat';
import type {
  Locale,
  Overrides,
  ProviderMessagesByLocale,
  RuntimeCatalog,
} from './types';
import {englishFallback} from './englishFallback';
import {warnOnce, __resetDevWarnings} from '../utils/devWarning';

/**
 * Cache of parsed ICU MessageFormat objects keyed by `${locale}::${message}`.
 * IntlMessageFormat parsing is non-trivial; caching avoids reparsing on every
 * render. The cache is unbounded in principle but bounded in practice by the
 * static set of astryx keys.
 */
const formatterCache = new Map<string, IntlMessageFormat>();

function getFormatter(message: string, locale: Locale): IntlMessageFormat {
  const cacheKey = `${locale}::${message}`;
  let f = formatterCache.get(cacheKey);
  if (f === undefined) {
    f = new IntlMessageFormat(message, locale);
    formatterCache.set(cacheKey, f);
  }
  return f;
}

/**
 * Walk a BCP 47 tag from most-specific to least-specific.
 * Input is canonicalized via `Intl.Locale.baseName` so `pt-br` and `PT-BR`
 * both produce `['pt-BR', 'pt']`.
 *
 * Examples:
 *   'pt-BR'      → ['pt-BR', 'pt']
 *   'zh-Hans-CN' → ['zh-Hans-CN', 'zh-Hans', 'zh']
 *   'en'         → ['en']
 *
 * `en` is intentionally NOT appended here — the caller falls back to the
 * shipped en catalog separately as the final source-of-truth.
 */
export function resolveLocaleChain(locale: Locale): Locale[] {
  let canonical: string;
  try {
    canonical = new Intl.Locale(locale).baseName;
  } catch {
    // Malformed input — fall back to the raw string so callers still get a chain.
    canonical = locale;
  }
  const parts = canonical.split('-');
  const chain: Locale[] = [];
  for (let i = parts.length; i > 0; i--) {
    chain.push(parts.slice(0, i).join('-'));
  }
  return chain;
}

function getLookup(
  locale: Locale,
  messages: ProviderMessagesByLocale,
  overrides?: Overrides,
): Record<string, string> {
  const lookup: Record<string, string> = {};
  const chain = resolveLocaleChain(locale);
  // 1 + 2. Overrides (most specific to least specific in the chain)
  if (overrides !== undefined) {
    for (const tag of chain) {
      if (overrides[tag]) {
        for (const [key, value] of Object.entries(overrides[tag])) {
          if (lookup[key] === undefined && value !== null) {
            lookup[key] = value;
          }
        }
      }
    }
  }
  for (const tag of chain) {
    if (messages[tag]) {
      for (const [key, value] of Object.entries(messages[tag])) {
        const message =
          typeof value === 'string' ? value : value?.defaultMessage;
        if (lookup[key] === undefined && message != null) {
          lookup[key] = message;
        }
      }
    }
  }

  return lookup;
}

/**
 * `english` defaults to the shipped English registry; tests pass a fixed map
 * to compare one module's English with the whole catalog.
 */
export function getResolve(
  locale: Locale,
  messages: ProviderMessagesByLocale,
  overrides?: Overrides,
  english: RuntimeCatalog = englishFallback,
) {
  const lookup = getLookup(locale, messages, overrides);

  return (key: string, values: Record<string, unknown> | undefined) => {
    const result = lookup[key] ?? english[key];
    if (result === undefined) {
      // Fires ONLY when a key is missing from every source including the
      // shipped `en` catalog — a real bug (typo, stale catalog, deleted key).
      // Fallback to `en` from a non-en locale is expected and stays silent,
      // matching the FormatJS / i18next default.
      warnOnce(
        `astryx-i18n:${locale}::${key}`,
        'astryx-i18n',
        `missing key: ${key} (locale: ${locale})`,
      );
      return key;
    }

    if (values === undefined) {
      // A message with no apostrophe needs no unquoting: it is returned as
      // written, with no parse. An apostrophe can quote a literal brace or
      // stand for itself doubled ('' is one apostrophe), so such a message is
      // formatted. One that also needs values it was not given stays as
      // written.
      if (!result.includes("'")) {
        return result;
      }
      try {
        return getFormatter(result, locale).format() as string;
      } catch {
        return result;
      }
    }

    const formatted = getFormatter(result, locale).format(values);
    // IntlMessageFormat.format returns string | (string | React elements) — we
    // only ever pass string values so it will be a string; assert for the type
    // system.
    return formatted as string;
  };
}

/**
 * Reset internal caches. Test-only.
 * @internal
 */
export function __resetForTests(): void {
  formatterCache.clear();
  __resetDevWarnings();
}
