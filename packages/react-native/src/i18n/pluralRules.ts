// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/i18n/pluralRules.ts
 * @input The running engine's `Intl`; the optional peer `@formatjs/intl-pluralrules`
 * @output Evaluating it resolves `@formatjs/intl-pluralrules` when the app installed it (its polyfill becomes the
 *   global `Intl.PluralRules` on an engine that has none, so the locale data the app imports afterwards registers)
 * @position The root and `./i18n` entries evaluate this module (scripts/generate-index.mjs `ENTRY_SIDE_EFFECTS`), and
 *   `numbers.ts` reads plural categories through `internal/pluralSelection.ts`: the engine's rules, then
 *   `@formatjs/intl-pluralrules`, then the built-in one/other fallback. The library installs no `Intl.PluralRules` of
 *   its own, so another package reading the global sees the engine's or formatjs's, never an approximation.
 */
import {optionalFormatjsPluralRules} from './internal/pluralSelection';

optionalFormatjsPluralRules();
