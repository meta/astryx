// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/i18n/internal/pluralSelection.ts
 * @input A locale tag, a number and a plural type; the running engine's `Intl.PluralRules` (or the polyfill an app
 *   installed as the global)
 * @output The number's CLDR plural category, from the first source that has rules for the locale
 * @position The library's one way to a plural category (`pluralCategory` in `../numbers.ts`). The sources, in order:
 *   1. the engine's own `Intl.PluralRules`, when it exists and supports the locale (Hermes in React Native 0.88 has
 *      none on iOS or Android; Node and JavaScriptCore have full rules).
 *      An app on such an engine can install an `Intl.PluralRules` polyfill as the global (for example
 *      `@formatjs/intl-pluralrules/polyfill` with the locale data of the languages it ships; a generated app shell
 *      imports it for `en` and every language in `astryx.shell.localizations` when the app lists that package), and
 *      it serves here as the engine's;
 *   2. a built-in fallback: `one` for exactly 1 and `other` for every other count (cardinal), `other` for every ordinal.
 *      That is right for English and the languages in `ONE_OTHER_LANGUAGES`; for any other language a development build
 *      warns once per language, naming it, so an app localized into Russian, Polish, Arabic or Czech knows to install
 *      an `Intl.PluralRules` polyfill for it. A production build never warns.
 *   A locale a source does not support (`supportedLocalesOf` returns nothing for it) goes to the next source, so a
 *   source never answers with another language's rules.
 */

/** CLDR plural categories (`Intl.PluralRules#select`). */
export type SelectedPluralCategory =
  'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

/** `Intl.PluralRules`'s `type` option. */
export type PluralRulesType = 'cardinal' | 'ordinal';

/** Which source answered (for tests and diagnostics). */
export type PluralRulesSource = 'engine' | 'formatjs' | 'fallback';

interface PluralRulesInstance {
  select(value: number): string;
}

interface PluralRulesClass {
  new (
    locale: string,
    options?: {type?: PluralRulesType; localeMatcher?: 'lookup'},
  ): PluralRulesInstance;
  supportedLocalesOf(
    locales: readonly string[],
    options?: {localeMatcher?: 'lookup'},
  ): string[];
  /** Set by `@formatjs/intl-pluralrules`'s class. */
  readonly polyfilled?: boolean;
}

/**
 * Languages whose cardinal rules, for whole numbers, are English's: `one` for 1, `other` for the rest. The fallback is
 * right for them, so it serves them without a warning. Matched by the whole tag first, then by the language subtag.
 * Spanish, Italian and Portuguese are not here: CLDR gives them `many` at whole multiples of a million (and Portuguese
 * as spoken in Brazil gives 0 `one`), so the fallback serves them with the warning.
 */
export const ONE_OTHER_LANGUAGES: readonly string[] = [
  'en',
  'de',
  'nl',
  'sv',
  'da',
  'nb',
];

function globalRules(): PluralRulesClass | undefined {
  const rules = (globalThis as {Intl?: {PluralRules?: unknown}}).Intl
    ?.PluralRules;
  return typeof rules === 'function'
    ? (rules as unknown as PluralRulesClass)
    : undefined;
}

/** The sources to try: the engine's rules (or the polyfill an app installed as the global). */
function sources(): Array<{
  rules: PluralRulesClass;
  source: PluralRulesSource;
}> {
  const out: Array<{rules: PluralRulesClass; source: PluralRulesSource}> = [];
  const global = globalRules();
  if (global !== undefined) {
    out.push({
      rules: global,
      source: global.polyfilled === true ? 'formatjs' : 'engine',
    });
  }
  // The engine's own rules come first even when a formatjs class is the global: a later source never shadows it.
  out.sort((a, b) =>
    a.source === b.source ? 0 : a.source === 'engine' ? -1 : 1,
  );
  return out;
}

const instances = new WeakMap<
  PluralRulesClass,
  Map<string, PluralRulesInstance>
>();

/** A source's rules for `tag` and `type`, or null when it does not support the locale (or refuses the tag). */
function rulesFor(
  rules: PluralRulesClass,
  tag: string,
  type: PluralRulesType,
): PluralRulesInstance | null {
  const key = `${tag}|${type}`;
  let byKey = instances.get(rules);
  const cached = byKey?.get(key);
  if (cached !== undefined) {
    return cached;
  }
  try {
    // The lookup matcher (BCP 47 truncation: `ru-RU` → `ru`): Hermes has no `Intl.Locale`, which a best-fit matcher reads.
    if (
      rules.supportedLocalesOf([tag], {localeMatcher: 'lookup'}).length === 0
    ) {
      return null;
    }
    const instance = new rules(tag, {type, localeMatcher: 'lookup'});
    if (byKey === undefined) {
      byKey = new Map();
      instances.set(rules, byKey);
    }
    byKey.set(key, instance);
    return instance;
  } catch {
    // An invalid tag, or a formatjs class with no locale data at all.
    return null;
  }
}

function isOneOtherLanguage(tag: string): boolean {
  const lower = tag.toLowerCase();
  return (
    ONE_OTHER_LANGUAGES.includes(lower) ||
    ONE_OTHER_LANGUAGES.includes(lower.split(/[-_]/)[0] ?? lower)
  );
}

const warned = new Set<string>();

/** Development only: one warning per language the fallback serves without being right for it. */
function warnFallback(tag: string, type: PluralRulesType): void {
  if ((globalThis as {__DEV__?: boolean}).__DEV__ !== true) {
    return;
  }
  // A tag that is no language tag at all names no language to install rules for.
  if (!/^[A-Za-z]{2,8}(?:[-_][A-Za-z0-9]{1,8})*$/.test(tag)) {
    return;
  }
  if (type === 'cardinal' && isOneOtherLanguage(tag)) {
    return;
  }
  const language = (tag.split(/[-_]/)[0] ?? tag).toLowerCase();
  const key = `${language}|${type}`;
  if (warned.has(key)) {
    return;
  }
  warned.add(key);
  console.warn(
    `[astryx] No ${type} plural rules for "${tag}": this engine has no Intl.PluralRules for it, so counts use "one" for 1 and "other" otherwise. The app can install an Intl.PluralRules polyfill for "${language}" (for example @formatjs/intl-pluralrules/polyfill with its "${language}" locale data; a generated app shell loads it for the languages in astryx.shell.localizations when the app lists that package).`,
  );
}

/** The fallback's category: `one` for exactly 1 (cardinal), else `other`. */
export function fallbackPluralCategory(
  count: number,
  type: PluralRulesType = 'cardinal',
): SelectedPluralCategory {
  return type === 'cardinal' && count === 1 ? 'one' : 'other';
}

/** The plural category of `count` in `tag`, and the source that gave it. */
export function selectPlural(
  tag: string,
  count: number,
  type: PluralRulesType = 'cardinal',
): {category: SelectedPluralCategory; source: PluralRulesSource} {
  for (const {rules, source} of sources()) {
    const instance = rulesFor(rules, tag, type);
    if (instance === null) {
      continue;
    }
    try {
      return {
        category: instance.select(count) as SelectedPluralCategory,
        source,
      };
    } catch {
      // A count the rules refuse: the next source.
    }
  }
  warnFallback(tag, type);
  return {category: fallbackPluralCategory(count, type), source: 'fallback'};
}

/** Tests only: forget the resolved package, the cached rules and the warnings given. */
export function resetPluralSelectionForTests(): void {
  warned.clear();
}
