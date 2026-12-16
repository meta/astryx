// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/i18n/InternationalizationProvider.doc.mjs) with this library's additions (./InternationalizationProvider.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   calendar (non-Gregorian calendars: dates format in the Gregorian calendar)
// diverges from upstream: none
// type overrides:
//   messages (doc type replaced by `StringMessagesByLocale`, DECISIONS A5)
//   overrides (doc type replaced by `StringMessagesByLocale`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   StringMessagesByLocale (src/i18n/strings)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {StringMessagesByLocale} from '../i18n/strings';

/** InternationalizationProvider core contract: shared by iOS and Android. */
export interface InternationalizationProviderCoreProps extends AstryxSharedBaseProps {
  /** BCP 47 language tag for the active locale (e.g. "en", "pt", "pt-BR", "zh-Hans"). Regional tags fall back to their base language, then to the shipped "en" catalog. */
  locale: string;
  /** Optional map of BCP 47 tag to a rich or generated runtime catalog. Import compact shipped catalogs from `@astryxdesign/core/locales/*.generated.js`; the shipped "en" catalog is always available and does not need to be listed here. */
  messages?: StringMessagesByLocale;
  /** Sparse per-locale key overrides applied on top of shipped defaults. Overrides are locale-keyed so a runtime locale swap picks up the correct set. */
  overrides?: StringMessagesByLocale;
  /** Explicit text-direction override for the context. When omitted, direction is derived from `locale` via `Intl.Locale.getTextInfo()`. This sets the direction Astryx reads, but it does NOT set the DOM `dir` attribute; you must set `dir` on `<html>` (or a wrapping element) yourself, since Astryx components mirror layout and directional icons from the DOM `dir`, not from this prop. Set both to the same value and keep them in sync. */
  dir?: 'ltr' | 'rtl';
  /** Content to render with the internationalization provider. */
  children: React.ReactNode;
}

export const INTERNATIONALIZATION_PROVIDER_CONTRACT: ContractData = {
  name: 'InternationalizationProvider',
  baseTarget: 'root',
  core: {
    locale: {kind: 'string', required: true},
    messages: {kind: 'named', required: false},
    overrides: {kind: 'named', required: false},
    dir: {kind: 'enum', required: false, values: ['ltr', 'rtl']},
    children: {kind: 'content', required: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['calendar'],
  divergesFromUpstream: [],
  typeOverrides: ['messages', 'overrides'],
};
