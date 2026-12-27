// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * InternationalizationProvider — active locale, string catalogs and direction (core InternationalizationProvider).
 * @input locale, messages, overrides, dir, children; id/isHidden
 * @output InternationalizationContext: useStrings() for components' words, useAstryx().isRTL for direction
 * @position app root or any subtree; the nearest provider wins
 * RN/system control: none fits — a context boundary, no view.
 * The `locale` is normalised once here (`normalizeLocaleTag`: legacy codes such as `iw` → `he`, `_` → `-`, casing),
 * before any catalog lookup or `Intl` call; a canonical tag is unchanged. Resolution per member: overrides[locale] →
 * overrides[base language] → messages[locale] → messages[base language] → en-US. Direction: `dir`, else the locale's
 * (Intl text info, else a known right-to-left language list). Like core, it sets the direction Astryx reads, not the
 * platform layout direction (I18nManager), which the app keeps in step.
 */
import React, {useMemo} from 'react';
import type {RNBaseProps} from '../contract/base';
import {ProviderBoundary} from '../theme/internal/base';
import type {InternationalizationProviderCoreProps} from './InternationalizationProvider.contract';
import {
  InternationalizationContext,
  getLocaleDirection,
  localeChain,
  type InternationalizationValue,
} from './context';
import {normalizeLocaleTag} from './localeTag';
import {EN_US_STRINGS, type Strings} from './strings';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {INSPECT_NO_HOST} from '../platform/inspect/registry';

export type InternationalizationProviderProps =
  InternationalizationProviderCoreProps & RNBaseProps;

const warned = new Set<string>();
/** Development only, once per key: a catalog keyed by a legacy or uncanonical tag never matches the normalised locale. */
function warnUncanonicalKeys(
  source: Readonly<Record<string, unknown>> | undefined,
  what: string,
): void {
  if (!__DEV__ || !source) {
    return;
  }
  for (const key of Object.keys(source)) {
    const canonical = normalizeLocaleTag(key);
    const message = `${what}[${JSON.stringify(key)}] never matches: the provider normalises its locale to ${JSON.stringify(canonical)}; key the catalog by that tag`;
    if (canonical === key || warned.has(message)) {
      continue;
    }
    warned.add(message);
    console.warn(`InternationalizationProvider: ${message}`);
  }
}

export function resolveStrings(
  rawLocale: string,
  messages?: InternationalizationProviderCoreProps['messages'],
  overrides?: InternationalizationProviderCoreProps['overrides'],
): Strings {
  const locale = normalizeLocaleTag(rawLocale);
  warnUncanonicalKeys(messages, 'messages');
  warnUncanonicalKeys(overrides, 'overrides');
  const lowestFirst = [...localeChain(locale)].reverse();
  const merged: Record<string, string> = {...EN_US_STRINGS};
  for (const source of [messages, overrides]) {
    for (const tag of lowestFirst) {
      for (const [key, value] of Object.entries(source?.[tag] ?? {})) {
        if (typeof value === 'string') {
          merged[key] = value;
        }
      }
    }
  }
  merged.locale = locale;
  return merged as unknown as Strings;
}

export function InternationalizationProvider({
  locale: rawLocale,
  messages,
  overrides,
  dir,
  children,
  id,
  isHidden,
}: InternationalizationProviderProps): React.JSX.Element {
  // A context provider: no view of its own to outline.
  useInspectable('InternationalizationProvider', INSPECT_NO_HOST);
  const value = useMemo<InternationalizationValue>(() => {
    const locale = normalizeLocaleTag(rawLocale);
    return {
      locale,
      strings: resolveStrings(locale, messages, overrides),
      direction: dir ?? getLocaleDirection(locale),
    };
  }, [rawLocale, messages, overrides, dir]);
  return (
    <InternationalizationContext.Provider value={value}>
      <ProviderBoundary
        {...(id !== undefined ? {id} : null)}
        {...(isHidden !== undefined ? {isHidden} : null)}>
        {children}
      </ProviderBoundary>
    </InternationalizationContext.Provider>
  );
}
