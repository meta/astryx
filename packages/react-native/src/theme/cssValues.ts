// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Runtime CSS value reader for token overrides (LIBRARY ADDITION; tokenOverridesFromCssVariables). A runtime port of
 * the build-time converters in scripts/theme/css-values.mjs for the values core theme files hold: `var()` references
 * (resolved within the given map, fallback honoured), `light-dark(a, b)` (per mode), `color-mix(in srgb|oklab|oklch,
 * A p%, B q%)` (mixed in sRGB, an approximation for the other spaces), hex, `rgb()`/`rgba()`, `oklch()`, the named
 * colours `transparent`/`white`/`black`, and lengths in px/rem/em. Anything else is reported as unreadable.
 */
export const REM_PX = 16;

type Rgba = readonly [number, number, number, number];

const NAMED: Readonly<Record<string, Rgba>> = {
  transparent: [0, 0, 0, 0],
  white: [255, 255, 255, 1],
  black: [0, 0, 0, 1],
};

/** Splits on commas (or whitespace) at parenthesis depth 0. */
export function splitTopLevel(
  text: string,
  separator: ',' | ' ' = ',',
): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of text) {
    if (char === '(') {
      depth += 1;
    } else if (char === ')') {
      depth -= 1;
    }
    if (
      depth === 0 &&
      (separator === ' ' ? /\s/.test(char) : char === separator)
    ) {
      if (current.trim() !== '') {
        parts.push(current.trim());
      }
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim() !== '') {
    parts.push(current.trim());
  }
  return parts;
}

/** The function call `name(` … `)` starting at `start`: its argument text and the index after its `)`, or null. */
function callAt(
  text: string,
  start: number,
  name: string,
): {args: string; end: number} | null {
  let depth = 0;
  for (let i = start + name.length; i < text.length; i += 1) {
    if (text[i] === '(') {
      depth += 1;
    } else if (text[i] === ')') {
      depth -= 1;
      if (depth === 0) {
        return {args: text.slice(start + name.length + 1, i), end: i + 1};
      }
    }
  }
  return null;
}

/** `light-dark(a, b)` → a (light) or b (dark), everywhere in the value. */
export function resolveLightDark(
  value: string,
  mode: 'light' | 'dark',
): string {
  let text = value;
  for (let guard = 0; guard < 50; guard += 1) {
    const start = text.indexOf('light-dark(');
    if (start < 0) {
      return text;
    }
    const call = callAt(text, start, 'light-dark');
    if (call === null) {
      throw new Error(`unbalanced light-dark() in ${value}`);
    }
    const args = splitTopLevel(call.args);
    if (args.length !== 2) {
      throw new Error(`light-dark() needs two arguments in ${value}`);
    }
    // slice-ok: at most 50 passes over one CSS value (a theme token), not a document
    text =
      text.slice(0, start) +
      (mode === 'dark' ? args[1] : args[0]) +
      text.slice(call.end);
  }
  return text;
}

/** `var(--name, fallback)` resolved against `values` (names with or without `--`), recursively. */
export function substituteVars(
  value: string,
  values: Readonly<Record<string, string | number>>,
  depth = 0,
): string {
  if (depth > 20) {
    throw new Error(`var() cycle in ${value}`);
  }
  let text = value;
  for (let guard = 0; guard < 50; guard += 1) {
    const start = text.indexOf('var(');
    if (start < 0) {
      return text;
    }
    const call = callAt(text, start, 'var');
    if (call === null) {
      throw new Error(`unbalanced var() in ${value}`);
    }
    const [rawName, ...rest] = splitTopLevel(call.args);
    const name = (rawName ?? '').replace(/^--/, '');
    const found = values[name] ?? values[`--${name}`];
    const fallback = rest.length > 0 ? rest.join(',') : undefined;
    const replacement =
      found !== undefined
        ? substituteVars(String(found), values, depth + 1)
        : fallback;
    if (replacement === undefined) {
      throw new Error(`unresolved var(--${name})`);
    }
    // slice-ok: at most 50 passes over one CSS value (a theme token), not a document
    text = text.slice(0, start) + replacement + text.slice(call.end);
  }
  return text;
}

const hex2 = (n: number) =>
  Math.round(Math.min(255, Math.max(0, n)))
    .toString(16)
    .padStart(2, '0');
const toHex = ([r, g, b, a]: Rgba) =>
  `#${hex2(r)}${hex2(g)}${hex2(b)}${hex2(a * 255)}`;
const alpha = (text: string) =>
  text.trim().endsWith('%')
    ? Number(text.trim().slice(0, -1)) / 100
    : Number(text);

function oklchToRgb(
  l: number,
  c: number,
  hDegrees: number,
): [number, number, number] {
  const h = (hDegrees * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
  const encode = (x: number) =>
    x <= 0.0031308 ? 12.92 * x : 1.055 * Math.max(0, x) ** (1 / 2.4) - 0.055;
  const [r = 0, g = 0, bl = 0] = linear.map(x =>
    Math.min(255, Math.max(0, encode(x) * 255)),
  );
  return [r, g, bl];
}

function parseRgba(text: string): Rgba {
  const lower = text.trim().toLowerCase();
  const named = NAMED[lower];
  if (named !== undefined) {
    return named;
  }
  let match = lower.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (match) {
    let digits = match[1] ?? '';
    if (digits.length <= 4) {
      digits = digits
        .split('')
        .map(d => d + d)
        .join('');
    }
    if (digits.length === 6) {
      digits += 'ff';
    }
    const n = (i: number) => parseInt(digits.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), n(6) / 255];
  }
  match = lower.match(/^rgba?\(([^)]*)\)$/);
  if (match) {
    const body = (match[1] ?? '').includes(',')
      ? (match[1] ?? '').split(',')
      : (match[1] ?? '').replace('/', ' ').split(/\s+/).filter(Boolean);
    const [r, g, b, a = '1'] = body.map(part => part.trim());
    const out: Rgba = [Number(r), Number(g), Number(b), alpha(a)];
    if (out.some(n => !Number.isFinite(n))) {
      throw new Error(`not a colour: ${text}`);
    }
    return out;
  }
  match = lower.match(
    /^oklch\(\s*([^\s/]+)\s+([^\s/]+)\s+([^\s/]+)\s*(?:\/\s*([^)]+))?\)$/,
  );
  if (match) {
    const l = (match[1] ?? '').endsWith('%')
      ? Number((match[1] ?? '').slice(0, -1)) / 100
      : Number(match[1]);
    const [r, g, b] = oklchToRgb(l, Number(match[2]), Number(match[3]));
    return [r, g, b, match[4] === undefined ? 1 : alpha(match[4])];
  }
  if (lower.startsWith('color-mix(')) {
    const call = callAt(lower, 0, 'color-mix');
    if (call === null) {
      throw new Error(`unbalanced color-mix() in ${text}`);
    }
    const [space, first, second] = splitTopLevel(call.args);
    if (
      space === undefined ||
      !/^in\s+(srgb|oklab|oklch|srgb-linear)/.test(space) ||
      first === undefined ||
      second === undefined
    ) {
      throw new Error(`unsupported color-mix(): ${text}`);
    }
    const part = (arg: string): {color: Rgba; share: number | null} => {
      const pieces = splitTopLevel(arg, ' ');
      const percent = pieces.find(piece => /%$/.test(piece));
      const colorText = pieces.filter(piece => piece !== percent).join(' ');
      return {
        color: parseRgba(colorText),
        share:
          percent === undefined ? null : Number(percent.slice(0, -1)) / 100,
      };
    };
    const a = part(first);
    const b = part(second);
    const p = a.share ?? (b.share === null ? 0.5 : 1 - b.share);
    const q = b.share ?? 1 - p;
    // Premultiplied mix (CSS Color 5): channels weighted by alpha, then divided by the mixed alpha.
    const mixedAlpha = a.color[3] * p + b.color[3] * q;
    const channel = (i: 0 | 1 | 2) =>
      mixedAlpha === 0
        ? 0
        : (a.color[i] * a.color[3] * p + b.color[i] * b.color[3] * q) /
          mixedAlpha;
    return [channel(0), channel(1), channel(2), mixedAlpha];
  }
  throw new Error(`not a colour: ${text}`);
}

/** A CSS colour (after var()/light-dark() resolution) → `#rrggbbaa`. Throws when it cannot be read. */
export function cssColor(text: string): string {
  return toHex(parseRgba(text));
}

/** A CSS length → dp (`px` × 1, `rem`/`em` × 16, a bare number as is). Throws when it cannot be read. */
export function cssLength(value: string | number): number {
  if (typeof value === 'number') {
    return value;
  }
  const match = value.trim().match(/^(-?\d*\.?\d+)(px|rem|em)?$/);
  if (!match) {
    throw new Error(`not a length: ${value}`);
  }
  const n = Number(match[1]);
  return match[2] === 'rem' || match[2] === 'em' ? n * REM_PX : n;
}

/** Relative luminance (WCAG) of a `#rrggbbaa` colour, ignoring alpha. */
export function luminance(hex: string): number {
  const [r, g, b] = parseRgba(hex);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** `color` with its alpha replaced. */
export function withAlpha(color: string, a: number): string {
  const [r, g, b] = parseRgba(color);
  return toHex([r, g, b, a]);
}

/** The alpha (0–1) of a colour. */
export function alphaOf(color: string): number {
  return parseRgba(color)[3];
}

/** Whether two colours have the same RGB channels (alpha ignored). */
export function sameRgb(a: string, b: string): boolean {
  try {
    const x = parseRgba(a);
    const y = parseRgba(b);
    return (
      Math.round(x[0]) === Math.round(y[0]) &&
      Math.round(x[1]) === Math.round(y[1]) &&
      Math.round(x[2]) === Math.round(y[2])
    );
  } catch {
    return false;
  }
}
