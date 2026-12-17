// Copyright (c) Meta Platforms, Inc. and affiliates.

// CSS value converters for the build-time theme generator (rn-library.md section 2, proposal B §1.2–1.3).
// Each converter turns one resolved CSS token value from @astryxdesign/core's resolveThemeTokens into the
// value React Native draws: colours → `#rrggbbaa`, lengths → dp numbers (px × 1, rem × 16), durations → ms,
// weights and leadings → numbers, shadows → BoxShadowValue objects, font stacks → string arrays.
//
// Proposal B asks for the converters the upstream Swift generator exports; that package is not installed
// here, so they are ported. A value that cannot be converted exactly throws; the generator reports it.
// Build-time only: nothing under src/ imports this file.

export const REM_PX = 16;

const NAMED_COLORS = {transparent: [0, 0, 0, 0], white: [255, 255, 255, 1], black: [0, 0, 0, 1]};

/** Splits on `separator` at parenthesis depth 0 and outside quotes; trims each part. */
export function splitTopLevel(text, separator = ',') {
  const parts = [];
  let depth = 0;
  let quote = null;
  let current = '';
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = null;
      current += char;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if (char === '(') depth += 1;
    else if (char === ')') depth -= 1;
    if (depth === 0 && (separator === ' ' ? /\s/.test(char) : char === separator)) {
      if (current.trim()) parts.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

/** `light-dark(a, b)` → the side for `mode`, applied recursively anywhere inside the value. */
export function resolveLightDark(value, mode) {
  let text = String(value);
  for (let guard = 0; guard < 100; guard += 1) {
    const start = text.indexOf('light-dark(');
    if (start < 0) return text;
    let depth = 0;
    let end = -1;
    for (let i = start + 'light-dark'.length; i < text.length; i += 1) {
      if (text[i] === '(') depth += 1;
      else if (text[i] === ')') {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end < 0) throw new Error(`unbalanced light-dark() in ${value}`);
    const args = splitTopLevel(text.slice(start + 'light-dark('.length, end));
    if (args.length !== 2) throw new Error(`light-dark() needs two arguments in ${value}`);
    text = text.slice(0, start) + (mode === 'dark' ? args[1] : args[0]) + text.slice(end + 1);
  }
  throw new Error(`too many light-dark() in ${value}`);
}

const hex2 = n => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');

function rgbaToHex([r, g, b, a]) {
  return `#${hex2(r)}${hex2(g)}${hex2(b)}${hex2(a * 255)}`;
}

function parseAlpha(text) {
  const value = text.trim();
  if (value.endsWith('%')) return Number(value.slice(0, -1)) / 100;
  return Number(value);
}

function finite(numbers, source) {
  if (numbers.some(n => !Number.isFinite(n))) throw new Error(`not a colour: ${source}`);
  return numbers;
}

/** OKLCH → sRGB 0–255 (CSS Color 4 reference matrices). Out-of-gamut channels are reported. */
export function oklchToRgb(l, c, hDegrees) {
  const h = (hDegrees * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;
  const L = l_ ** 3;
  const M = m_ ** 3;
  const S = s_ ** 3;
  const linear = [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
  const encode = x => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
  const rgb = linear.map(x => encode(x) * 255);
  if (rgb.some(x => x < -0.5 || x > 255.5)) throw new Error(`oklch(${l} ${c} ${hDegrees}) is outside sRGB`);
  return rgb;
}

/** Any resolved CSS colour the published themes use → `#rrggbbaa` (lowercase). */
export function toColor(value, mode = 'light') {
  const source = String(value);
  const text = resolveLightDark(source, mode).trim();
  const lower = text.toLowerCase();
  if (lower in NAMED_COLORS) return rgbaToHex(NAMED_COLORS[lower]);
  let match = lower.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (match) {
    let digits = match[1];
    if (digits.length <= 4) digits = digits.split('').map(d => d + d).join('');
    if (digits.length === 6) digits += 'ff';
    return `#${digits}`;
  }
  match = lower.match(/^rgba?\(([^)]*)\)$/);
  if (match) {
    const body = match[1].includes(',') ? match[1].split(',') : match[1].replace('/', ' ').split(/\s+/).filter(Boolean);
    const [r, g, b, a = '1'] = body.map(part => part.trim());
    return rgbaToHex(finite([Number(r), Number(g), Number(b), parseAlpha(a)], source));
  }
  match = lower.match(/^oklch\(\s*([^\s/]+)\s+([^\s/]+)\s+([^\s/]+)\s*(?:\/\s*([^)]+))?\)$/);
  if (match) {
    const l = match[1].endsWith('%') ? Number(match[1].slice(0, -1)) / 100 : Number(match[1]);
    const [r, g, b] = oklchToRgb(...finite([l, Number(match[2]), Number(match[3])], source));
    return rgbaToHex(finite([r, g, b, match[4] === undefined ? 1 : parseAlpha(match[4])], source));
  }
  throw new Error(`not a colour: ${source}`);
}

export function isColor(value, mode = 'light') {
  try {
    toColor(value, mode);
    return true;
  } catch {
    return false;
  }
}

/** Shortest decimal for a converted number (no float noise such as 0.30000000000000004). */
export function tidy(n) {
  return Number(Number(n).toFixed(4));
}

/** A CSS length → dp/pt (`px` × 1, `rem`/`em` × 16, unitless 0). */
export function toPoints(value) {
  const text = String(value).trim();
  // `calc(<length> / <number>)`: an exact fraction of a length (Neutral's phone Button md, `calc(103px / 3)`).
  const fraction = text.match(/^calc\(\s*(-?\d*\.?\d+(?:px|rem|em))\s*\/\s*(\d*\.?\d+)\s*\)$/);
  if (fraction) {
    const divisor = Number(fraction[2]);
    if (divisor === 0) throw new Error(`not a length: ${value}`);
    return tidy(toPoints(fraction[1]) / divisor);
  }
  const match = text.match(/^(-?\d*\.?\d+)(px|rem|em)?$/);
  if (!match) throw new Error(`not a length: ${value}`);
  const n = Number(match[1]);
  if (!match[2] && n !== 0) throw new Error(`unitless non-zero length: ${value}`);
  return tidy(match[2] === 'rem' || match[2] === 'em' ? n * REM_PX : n);
}

export function isLength(value) {
  try {
    toPoints(value);
    return true;
  } catch {
    return false;
  }
}

/** A CSS time → milliseconds. */
export function toMilliseconds(value) {
  const match = String(value).trim().match(/^(\d*\.?\d+)(ms|s)$/);
  if (!match) throw new Error(`not a duration: ${value}`);
  return tidy(match[2] === 's' ? Number(match[1]) * 1000 : Number(match[1]));
}

const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];
const WEIGHT_NAMES = {normal: 400, bold: 700};

export function toWeight(value) {
  const text = String(value).trim();
  const n = WEIGHT_NAMES[text] ?? Number(text);
  if (!WEIGHTS.includes(n)) throw new Error(`not a font weight: ${value}`);
  return n;
}

/** A unitless line-height multiplier. */
export function toLeading(value) {
  const n = Number(String(value).trim());
  if (!Number.isFinite(n) || n <= 0) throw new Error(`not a unitless leading: ${value}`);
  return tidy(n);
}

/** `cubic-bezier(a, b, c, d)` → `[a, b, c, d]` (Easing.bezier arguments). */
export function toBezier(value) {
  const match = String(value).trim().match(/^cubic-bezier\(([^)]*)\)$/);
  if (!match) throw new Error(`not a cubic-bezier(): ${value}`);
  const args = match[1].split(',').map(part => Number(part.trim()));
  if (args.length !== 4 || args.some(n => !Number.isFinite(n))) throw new Error(`not a cubic-bezier(): ${value}`);
  return args;
}

/** A CSS font-family stack → names in order, quotes removed. */
export function toFamilies(value) {
  const families = splitTopLevel(String(value)).map(part => part.replace(/^["']|["']$/g, '').trim()).filter(Boolean);
  if (!families.length) throw new Error(`empty font stack: ${value}`);
  return families;
}

/** A CSS box-shadow list → React Native BoxShadowValue objects (`none` → []). */
export function toShadow(value, mode = 'light') {
  const text = resolveLightDark(String(value), mode).trim();
  if (text === 'none') return [];
  return splitTopLevel(text).map(layer => {
    const parts = splitTopLevel(layer, ' ');
    let inset = false;
    let color = null;
    const lengths = [];
    for (const part of parts) {
      if (part === 'inset') inset = true;
      else if (isLength(part)) lengths.push(toPoints(part));
      else if (color === null && isColor(part, mode)) color = toColor(part, mode);
      else throw new Error(`unsupported box-shadow part "${part}" in ${value}`);
    }
    if (lengths.length < 2 || lengths.length > 4 || color === null) throw new Error(`unsupported box-shadow layer "${layer}"`);
    const [offsetX, offsetY, blurRadius = 0, spreadDistance = 0] = lengths;
    const shadow = {offsetX, offsetY, blurRadius, spreadDistance, color};
    if (inset) shadow.inset = true;
    return shadow;
  });
}

/**
 * Replaces `var(--name)` and `var(--name, fallback)` with values from `resolved` (one level at a time until none
 * remain). A name `resolved` lacks takes its fallback, else fails; with `keepUnresolved` such a reference stays as
 * written instead, fallback included, for a later pass that knows more names.
 */
export function substituteVars(value, resolved, {keepUnresolved = false} = {}) {
  let text = String(value);
  for (let guard = 0; guard < 20 && text.includes('var('); guard += 1) {
    const next = text.replace(/var\((--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (whole, name, fallback) => {
      if (resolved[name] !== undefined) return resolved[name];
      if (keepUnresolved) return whole;
      if (fallback !== undefined) return fallback;
      throw new Error(`unresolved ${whole}`);
    });
    if (next === text) break;
    text = next;
  }
  return text;
}
