// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/i18n/pluralRules.ts
 * @input The running engine's `Intl`; CLDR plural data registered by `@formatjs/intl-pluralrules/locale-data/*` modules
 * @output `Intl.PluralRules` on an engine that has none: the library's own class (`internal/pluralRulesLite.ts`), with
 *   `en` data built in
 * @position Hermes in React Native 0.88 has no `Intl.PluralRules` on iOS or Android (upstream gap G49), and neither has
 *   desktop Hermes. Evaluating the library's root or `./i18n` entry installs the polyfill
 *   (`installPluralRulesPolyfill`, also run by `pluralCategory` before it reads the rules), so plural categories always
 *   come from `Intl.PluralRules`. The install happens only when the engine has no `Intl.PluralRules`
 *   (`test/hermesIntl.ts` removes it in Jest, as on device; an engine that ships it makes the polyfill dormant). It is
 *   one exported, idempotent function so the Astryx host's prelude can call it before a Preview project's bundle runs
 *   (host-installed shims); until that prelude exists, the library entry covers Preview projects too. With the import
 *   rewrite (`./babel`) an app never evaluates the root barrel; `numbers.ts` imports this module, so every component
 *   that picks a plural still installs it first.
 *   Locale data: `en` here (the catalog's language and the polyfill's default locale); other languages come from data
 *   modules evaluated before or after the install (each registers itself: with the polyfill once it is there, else in a
 *   buffer the install drains). The app shell's generated pre-entry imports one per declared localization. On an engine
 *   with its own `Intl.PluralRules` nothing is installed and the buffer is never drained: the data modules' few
 *   kilobytes stay in `globalThis.__FORMATJS_PLURALRULES_DATA__`, unused.
 *   Locales are matched with the `lookup` algorithm (`ar-EG` → `ar` → the default locale): Hermes has no `Intl.Locale`.
 *   The class is the library's own: `@formatjs/intl-pluralrules` supplies only the CLDR data (its locale-data modules,
 *   pinned at 6.3.1 because the data's shape follows the package's version); its code, with the dependencies Metro
 *   would bundle whole, is not used (budget notes in bundle-budgets.json). The `en` data is required only when the
 *   class is installed: the package is ES modules (its `type` is `module`, so even the plain-script data files are ES
 *   modules to Node), which an app's Jest does not transform and Node before 22.12 cannot `require`; Node always has
 *   `Intl.PluralRules`, so a Jest or Node run never touches the package. Metro bundles it either way (a string
 *   `require` inside a function is a static dependency).
 */
import {PluralRulesLite} from './internal/pluralRulesLite';
import type {PluralLocaleData} from './internal/pluralRulesLite';

interface IntlRecord {
  PluralRules?: unknown;
}

/** Where locale data modules evaluated before the install leave their data (the polyfill's own buffer name). */
const DATA_BUFFER = '__FORMATJS_PLURALRULES_DATA__';

function intl(): IntlRecord | undefined {
  return (globalThis as {Intl?: IntlRecord}).Intl;
}

let installed: typeof PluralRulesLite | null = null;

/** What `installPluralRulesPolyfill` found: the engine's own rules, the polyfill installed now, or installed before. */
export type PluralRulesInstall = 'native' | 'installed' | 'already-installed';

/**
 * Installs `Intl.PluralRules` (the library's class) when the engine has none, and registers any locale data that arrived
 * before it. Idempotent: the polyfill already in place (installed by an earlier call) is kept; an engine
 * with its own `Intl.PluralRules` is left alone. Returns which case it was.
 */
export function installPluralRulesPolyfill(): PluralRulesInstall {
  const target = intl();
  if (target === undefined) return 'native';
  const current = target.PluralRules;
  if (installed !== null && current === installed) return 'already-installed';
  if (typeof current === 'function') return 'native';
  Object.defineProperty(target, 'PluralRules', {
    value: PluralRulesLite,
    configurable: true,
    writable: true,
    enumerable: false,
  });
  installed = PluralRulesLite;
  // The built-in `en` data, now that the class is there (the data module registers itself with it; evaluated once).
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  require('@formatjs/intl-pluralrules/locale-data/en.js');
  const buffer = (globalThis as Record<string, unknown>)[DATA_BUFFER];
  if (Array.isArray(buffer)) {
    for (const data of buffer)
      PluralRulesLite.__addLocaleData(
        data as {data: PluralLocaleData; locale: string},
      );
    delete (globalThis as Record<string, unknown>)[DATA_BUFFER];
  }
  warnIfPluralRulesReadEarly();
  return 'installed';
}

// --- Development: modules that evaluated before the install ---------------------------------------------------------

/** One module of Metro's development module table (`__r.getModules()`). */
interface MetroModuleRecord {
  readonly isInitialized?: boolean;
  readonly verboseName?: string;
  readonly factory?: unknown;
  readonly dependencyMap?: unknown;
}

/** This file's path below the library's `src/`: its own record names the library's install root. */
const SELF = 'i18n/pluralRules.ts';
const PLURAL_RULES_READ =
  /\bIntl\s*\.\s*PluralRules\b|\bIntl\s*\[\s*['"]PluralRules['"]\s*\]/;

/**
 * The first module Metro's development table reports as evaluated whose source reads `Intl.PluralRules`, outside the
 * library and `@formatjs`, and that does not import a library module itself (an importer of the library is still
 * loading it, so it reads the rules after the install). Null when there is none, or without this file's own record
 * (the library's `src/` is read from it, as `src/preview/shims.ts` does). Accepts the table as a Map or a plain object.
 * It reads each module's factory source, so it finds nothing on an engine that keeps no function source (Hermes returns
 * bytecode placeholders): there the guard is silent rather than guessing.
 */
export function firstEarlyPluralRulesReader(modules: unknown): string | null {
  if (modules == null || typeof modules !== 'object') return null;
  const table =
    modules instanceof Map
      ? [...modules.entries()]
      : Object.entries(modules as Record<string, unknown>);
  const records = table.map(
    ([id, record]) => [String(id), record as MetroModuleRecord | null] as const,
  );
  const self = records.find(
    ([, record]) =>
      typeof record?.verboseName === 'string' &&
      (record.verboseName === `src/${SELF}` ||
        record.verboseName.endsWith(`/src/${SELF}`)),
  )?.[1]?.verboseName;
  if (self === undefined) return null;
  const librarySrc = self.slice(0, self.length - SELF.length);
  const libraryIds = new Set(
    records
      .filter(
        ([, record]) => record?.verboseName?.startsWith(librarySrc) === true,
      )
      .map(([id]) => id),
  );
  for (const [, record] of records) {
    const name = record?.verboseName;
    if (
      record?.isInitialized !== true ||
      typeof name !== 'string' ||
      name.startsWith(librarySrc) ||
      /(^|\/)node_modules\/@formatjs\//.test(name)
    )
      continue;
    const source =
      typeof record.factory === 'function'
        ? Function.prototype.toString.call(record.factory)
        : '';
    if (!PLURAL_RULES_READ.test(source)) continue;
    const dependencies = Array.isArray(record.dependencyMap)
      ? (record.dependencyMap as unknown[]).map(String)
      : [];
    if (dependencies.some(id => libraryIds.has(id))) continue;
    return name;
  }
  return null;
}

let warned = false;

/**
 * Development only: warns once when a module that reads `Intl.PluralRules` evaluated before the library installed it
 * (it saw none if it read the rules while loading). Without Metro's development table (a release bundle, Jest) it does
 * nothing. Returns the module it named, for tests.
 */
export function warnIfPluralRulesReadEarly(
  table: unknown = (
    globalThis as {__r?: {getModules?: () => unknown}}
  ).__r?.getModules?.(),
): string | null {
  if ((globalThis as {__DEV__?: boolean}).__DEV__ !== true || warned)
    return null;
  const early = firstEarlyPluralRulesReader(table);
  if (early) {
    warned = true;
    console.warn(
      `[astryx] ${early} reads Intl.PluralRules and evaluated before @astryxdesign/react-native installed it (this engine has no Intl.PluralRules). Import @astryxdesign/react-native before it, or read the rules after the app has loaded.`,
    );
  }
  return early;
}

installPluralRulesPolyfill();
