// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Markdown/internal/entities.ts
 * @input The name or code point of a Markdown character reference (`&copy;`, `&#169;`, `&#xA9;`)
 * @output The character it stands for, or `undefined` when the name is not in this table
 * @position Private to Markdown (inline parser). Numeric references decode in full (0, surrogates and code points
 *   past U+10FFFF become U+FFFD, as CommonMark says). Named references cover the common subset below, not the
 *   HTML5 table of 2,231 names: an unknown name stays as written, which is also core's behaviour for unknown names
 *   (listed in Markdown's gaps).
 */

const NAMED: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00A0',
  ensp: '\u2002',
  emsp: '\u2003',
  thinsp: '\u2009',
  copy: '\u00A9',
  reg: '\u00AE',
  trade: '\u2122',
  hellip: '\u2026',
  mdash: '\u2014',
  ndash: '\u2013',
  lsquo: '\u2018',
  rsquo: '\u2019',
  sbquo: '\u201A',
  ldquo: '\u201C',
  rdquo: '\u201D',
  bdquo: '\u201E',
  laquo: '\u00AB',
  raquo: '\u00BB',
  lsaquo: '\u2039',
  rsaquo: '\u203A',
  bull: '\u2022',
  middot: '\u00B7',
  deg: '\u00B0',
  plusmn: '\u00B1',
  times: '\u00D7',
  divide: '\u00F7',
  minus: '\u2212',
  micro: '\u00B5',
  larr: '\u2190',
  rarr: '\u2192',
  uarr: '\u2191',
  darr: '\u2193',
  harr: '\u2194',
  lArr: '\u21D0',
  rArr: '\u21D2',
  euro: '\u20AC',
  pound: '\u00A3',
  yen: '\u00A5',
  cent: '\u00A2',
  curren: '\u00A4',
  sect: '\u00A7',
  para: '\u00B6',
  frac12: '\u00BD',
  frac14: '\u00BC',
  frac34: '\u00BE',
  sup1: '\u00B9',
  sup2: '\u00B2',
  sup3: '\u00B3',
  iexcl: '\u00A1',
  iquest: '\u00BF',
  shy: '\u00AD',
  dagger: '\u2020',
  Dagger: '\u2021',
  permil: '\u2030',
  prime: '\u2032',
  Prime: '\u2033',
  infin: '\u221E',
  ne: '\u2260',
  le: '\u2264',
  ge: '\u2265',
  asymp: '\u2248',
  check: '\u2713',
  cross: '\u2717',
  star: '\u2606',
  starf: '\u2605',
  hearts: '\u2665',
  spades: '\u2660',
  clubs: '\u2663',
  diams: '\u2666',
  zwj: '\u200D',
  zwnj: '\u200C',
  lrm: '\u200E',
  rlm: '\u200F',
  Auml: '\u00C4',
  auml: '\u00E4',
  Ouml: '\u00D6',
  ouml: '\u00F6',
  Uuml: '\u00DC',
  uuml: '\u00FC',
  szlig: '\u00DF',
  eacute: '\u00E9',
  Eacute: '\u00C9',
  egrave: '\u00E8',
  ecirc: '\u00EA',
  aacute: '\u00E1',
  agrave: '\u00E0',
  ccedil: '\u00E7',
  ntilde: '\u00F1',
  Ntilde: '\u00D1',
  oacute: '\u00F3',
  uacute: '\u00FA',
  iacute: '\u00ED',
};

/** `&name;` → character, or undefined when the name is unknown. */
export function decodeNamedReference(name: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(NAMED, name)
    ? NAMED[name]
    : undefined;
}

/** A decimal or hexadecimal code point → character (invalid points → U+FFFD). */
export function decodeCodePoint(code: number): string {
  if (
    !Number.isFinite(code) ||
    code === 0 ||
    code > 0x10ffff ||
    (code >= 0xd800 && code <= 0xdfff)
  ) {
    return '\uFFFD';
  }
  return String.fromCodePoint(code);
}
