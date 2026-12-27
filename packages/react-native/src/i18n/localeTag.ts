// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `normalizeLocaleTag`: a device's locale tag as the canonical BCP 47 form the rest of i18n expects, applied once at
 * the locale seam (`InternationalizationProvider`) before any `Intl` call or catalog lookup.
 *
 * Android and older ICU report legacy language codes (`iw` for Hebrew, `in` for Indonesian, `ji` for Yiddish, `jw` for
 * Javanese, `tl` for Filipino, `mo` for Moldavian, `no` for Norwegian). Six of the seven are exactly what
 * `Intl.getCanonicalLocales` returns on an engine with full ICU; the table guarantees them on engines whose ICU lacks
 * the aliases (Hermes), so a catalog keyed `he` serves a device reporting `iw`. `no` → `nb` is the one divergence from
 * `Intl` (which keeps the macrolanguage): Norwegian catalogs are `nb`, and Java's legacy Nynorsk form `no_NO_NY`
 * becomes `nn-NO`. Tags also arrive with `_` separators and odd casing (`zh_hant_tw`, `PT-br`). The normalisation:
 * separators to `-`, the language subtag lowercased and mapped through `LEGACY_LANGUAGES`, up to three extlang subtags
 * (three letters) lowercased, a script subtag (four letters) in title case, a region subtag (two letters or three
 * digits) uppercased, every other subtag (variants, extensions) kept as given. Nothing is added (no script or region
 * is inferred, `zh-cmn` keeps its `zh`); an already-canonical tag comes back unchanged, and an empty or unrecognisable
 * tag comes back trimmed.
 */

/** ISO 639 codes a device may still report → the code the catalogs and `Intl` canonicalise to. */
export const LEGACY_LANGUAGES: Readonly<Record<string, string>> = Object.freeze(
  {
    iw: 'he', // Hebrew
    in: 'id', // Indonesian
    ji: 'yi', // Yiddish
    jw: 'jv', // Javanese
    tl: 'fil', // Filipino (Tagalog catalogs are published as fil)
    no: 'nb', // Norwegian: the macrolanguage code resolves to Bokmål
    mo: 'ro', // Moldavian → Romanian
  },
);

const LANGUAGE = /^[a-z]{2,3}$/i;
const EXTLANG = /^[a-z]{3}$/i;
const SCRIPT = /^[a-z]{4}$/i;
const REGION = /^([a-z]{2}|\d{3})$/i;

/** The canonical form of a locale tag (see the file comment); a canonical tag is returned as it is. */
export function normalizeLocaleTag(tag: string): string {
  const trimmed = tag.trim();
  if (!trimmed) {
    return trimmed;
  }
  const parts = trimmed.split(/[-_]/);
  const [first, ...rest] = parts;
  if (first === undefined || !LANGUAGE.test(first)) {
    return trimmed.replace(/_/g, '-');
  }
  let language = first.toLowerCase();
  // Java's legacy Nynorsk locale: `no_NO_NY` (variant NY on the macrolanguage) is `nn-NO`; the variant goes.
  if (language === 'no' && rest.some(part => part.toUpperCase() === 'NY')) {
    language = 'nn';
    rest.splice(
      rest.findIndex(part => part.toUpperCase() === 'NY'),
      1,
    );
  }
  const out = [LEGACY_LANGUAGES[language] ?? language];
  let index = 0;
  for (let extlang = 0; extlang < 3; extlang += 1) {
    const part = rest[index];
    if (part === undefined || !EXTLANG.test(part)) {
      break;
    }
    out.push(part.toLowerCase());
    index += 1;
  }
  const script = rest[index];
  if (script !== undefined && SCRIPT.test(script)) {
    out.push(script.charAt(0).toUpperCase() + script.slice(1).toLowerCase());
    index += 1;
  }
  const region = rest[index];
  if (region !== undefined && REGION.test(region)) {
    out.push(region.toUpperCase());
    index += 1;
  }
  out.push(...rest.slice(index));
  return out.join('-');
}
