// Copyright (c) Meta Platforms, Inc. and affiliates.

// The secondary text floor (accessibility correction, React Native divergence from the published themes): a theme's
// `textSecondary` must read at WCAG 4.5:1 on every background secondary words sit on in this library: the page
// (`backgroundBody`), surfaces and grouped cards (`backgroundSurface`), cards, popovers and menus, muted fills, and the
// grouped page a grouped screen paints (theme/contrast groupedBackgroundFor, mirrored here). Where a published theme's colour falls short, its lightness is
// stepped away from those backgrounds (hue and saturation kept, alpha kept) until it reaches 4.5:1 on all of them; a
// colour that already passes is untouched. The generator records each change in the theme file's header.

export const TEXT_FLOOR = 4.5;
/** iOS's card↔page lightness step (theme/contrast GROUPED_PAGE_STEP). */
const GROUPED_PAGE_STEP = {light: 4.4, dark: 10.3};

function parse(hex) {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(String(hex));
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, m[2] ? parseInt(m[2], 16) / 255 : 1];
}
const over = ([r, g, b, a], [br, bg, bb]) => [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a), 1];
const channel = v => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
const ratio = (x, y) => (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
const lStar = rgba => {
  const y = luminance(rgba);
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
};
const hex2 = v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
const toHex = ([r, g, b, a]) => `#${hex2(r)}${hex2(g)}${hex2(b)}${a < 1 ? hex2(a * 255) : 'ff'}`;

function toHsl([r, g, b]) {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === rn ? (gn - bn) / d + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  return [h / 6, s, l];
}
function fromHsl(h, s, l) {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = t => {
    const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    return 255 * (u < 1 / 6 ? p + (q - p) * 6 * u : u < 1 / 2 ? q : u < 2 / 3 ? p + (q - p) * (2 / 3 - u) * 6 : p);
  };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}

/** theme/contrast groupedBackgroundFor, in plain JavaScript for the generator; scripts/theme/text-contrast.test checks it equals the TypeScript one for every theme and mode. */
export function groupedPage(surface, body, mode) {
  const card = parse(surface);
  const page = parse(body);
  if (!card || !page) return body;
  const target = GROUPED_PAGE_STEP[mode] - 0.05;
  const cardL = lStar(over(card, [255, 255, 255, 1]));
  const bodyOnCard = over(page, card);
  if (Math.abs(lStar(bodyOnCard) - cardL) >= target) return body;
  const [h, s, l] = toHsl(bodyOnCard);
  for (let next = l - 0.005; next >= 0; next -= 0.005) {
    const candidate = [...fromHsl(h, s, next), 1];
    if (cardL - lStar(candidate) >= target) return toHex(candidate);
  }
  if (cardL >= 0.6 * target) return toHex([...fromHsl(h, s, 0), 1]);
  for (let next = l + 0.005; next <= 1; next += 0.005) {
    const candidate = [...fromHsl(h, s, next), 1];
    if (lStar(candidate) - cardL >= target) return toHex(candidate);
  }
  return body;
}

/** The lowest contrast of `text` over each background. */
export function worstContrast(text, backgrounds) {
  const fg = parse(text);
  if (!fg) return Infinity;
  let worst = Infinity;
  for (const bg of backgrounds) {
    const base = parse(bg);
    if (!base) continue;
    const solid = over(base, [255, 255, 255, 1]);
    worst = Math.min(worst, ratio(luminance(over(fg, solid)), luminance(solid)));
  }
  return worst;
}

/**
 * `text` stepped in lightness (hue, saturation and alpha kept) until it reads at TEXT_FLOOR on every background:
 * darker in light mode, lighter in dark mode. Returns the colour unchanged when it already passes.
 */
export function stepToFloor(text, backgrounds, mode) {
  if (worstContrast(text, backgrounds) >= TEXT_FLOOR) return text;
  const fg = parse(text);
  if (!fg) return text;
  const [h, s, l] = toHsl(fg);
  const step = mode === 'dark' ? 0.0025 : -0.0025;
  for (let next = l + step; next >= 0 && next <= 1; next += step) {
    const candidate = toHex([...fromHsl(h, s, next), fg[3]]);
    if (worstContrast(candidate, backgrounds) >= TEXT_FLOOR) return candidate;
  }
  return text;
}

/** The backgrounds secondary words sit on in one mode of a theme's colour tokens. */
export function secondaryBackgrounds(color, mode) {
  return [color.backgroundBody, color.backgroundSurface, color.backgroundCard, color.backgroundPopover, color.backgroundMuted, groupedPage(color.backgroundSurface, color.backgroundBody, mode)].filter(Boolean);
}
