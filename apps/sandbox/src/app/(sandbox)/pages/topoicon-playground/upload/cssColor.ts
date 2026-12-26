// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file cssColor.ts
 * @input A CSS colour as text
 * @output Exports `readColor`: its red, green and blue as hex, and its alpha
 * @position TopoIcon playground upload; used by readSvg.ts
 *
 * It gives null for a colour that it does not know, such as `var(--x)`, so
 * nothing is drawn in a wrong colour without a note.
 */

const NAMES = new Map(
  `aliceblue f0f8ff, antiquewhite faebd7, aqua 00ffff, aquamarine 7fffd4,
azure f0ffff, beige f5f5dc, bisque ffe4c4, black 000000,
blanchedalmond ffebcd, blue 0000ff, blueviolet 8a2be2, brown a52a2a,
burlywood deb887, cadetblue 5f9ea0, chartreuse 7fff00, chocolate d2691e,
coral ff7f50, cornflowerblue 6495ed, cornsilk fff8dc, crimson dc143c,
cyan 00ffff, darkblue 00008b, darkcyan 008b8b, darkgoldenrod b8860b,
darkgray a9a9a9, darkgreen 006400, darkgrey a9a9a9, darkkhaki bdb76b,
darkmagenta 8b008b, darkolivegreen 556b2f, darkorange ff8c00,
darkorchid 9932cc, darkred 8b0000, darksalmon e9967a, darkseagreen 8fbc8f,
darkslateblue 483d8b, darkslategray 2f4f4f, darkslategrey 2f4f4f,
darkturquoise 00ced1, darkviolet 9400d3, deeppink ff1493,
deepskyblue 00bfff, dimgray 696969, dimgrey 696969, dodgerblue 1e90ff,
firebrick b22222, floralwhite fffaf0, forestgreen 228b22, fuchsia ff00ff,
gainsboro dcdcdc, ghostwhite f8f8ff, gold ffd700, goldenrod daa520,
gray 808080, green 008000, greenyellow adff2f, grey 808080,
honeydew f0fff0, hotpink ff69b4, indianred cd5c5c, indigo 4b0082,
ivory fffff0, khaki f0e68c, lavender e6e6fa, lavenderblush fff0f5,
lawngreen 7cfc00, lemonchiffon fffacd, lightblue add8e6, lightcoral f08080,
lightcyan e0ffff, lightgoldenrodyellow fafad2, lightgray d3d3d3,
lightgreen 90ee90, lightgrey d3d3d3, lightpink ffb6c1, lightsalmon ffa07a,
lightseagreen 20b2aa, lightskyblue 87cefa, lightslategray 778899,
lightslategrey 778899, lightsteelblue b0c4de, lightyellow ffffe0,
lime 00ff00, limegreen 32cd32, linen faf0e6, magenta ff00ff, maroon 800000,
mediumaquamarine 66cdaa, mediumblue 0000cd, mediumorchid ba55d3,
mediumpurple 9370db, mediumseagreen 3cb371, mediumslateblue 7b68ee,
mediumspringgreen 00fa9a, mediumturquoise 48d1cc, mediumvioletred c71585,
midnightblue 191970, mintcream f5fffa, mistyrose ffe4e1, moccasin ffe4b5,
navajowhite ffdead, navy 000080, oldlace fdf5e6, olive 808000,
olivedrab 6b8e23, orange ffa500, orangered ff4500, orchid da70d6,
palegoldenrod eee8aa, palegreen 98fb98, paleturquoise afeeee,
palevioletred db7093, papayawhip ffefd5, peachpuff ffdab9, peru cd853f,
pink ffc0cb, plum dda0dd, powderblue b0e0e6, purple 800080,
rebeccapurple 663399, red ff0000, rosybrown bc8f8f, royalblue 4169e1,
saddlebrown 8b4513, salmon fa8072, sandybrown f4a460, seagreen 2e8b57,
seashell fff5ee, sienna a0522d, silver c0c0c0, skyblue 87ceeb,
slateblue 6a5acd, slategray 708090, slategrey 708090, snow fffafa,
springgreen 00ff7f, steelblue 4682b4, tan d2b48c, teal 008080,
thistle d8bfd8, tomato ff6347, turquoise 40e0d0, violet ee82ee,
wheat f5deb3, white ffffff, whitesmoke f5f5f5, yellow ffff00,
yellowgreen 9acd32`
    .split(/,\s*/)
    .map(entry => entry.split(' ') as [string, string]),
);

const VALUE =
  /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%|deg|grad|rad|turn)?$/;
/** Degrees in one unit of an angle. */
const DEGREES: Readonly<Record<string, number>> = {
  deg: 1,
  grad: 0.9,
  rad: 180 / Math.PI,
  turn: 360,
};

export interface Color {
  /** `#rrggbb` */
  hex: string;
  /** 0 to 1. */
  alpha: number;
}

/** A number with one of the units, or null. An empty unit is a plain number. */
function valueOf(text: string, units: readonly string[]) {
  const [, number, unit = ''] = VALUE.exec(text) ?? [];
  return number !== undefined && units.includes(unit)
    ? {value: Number(number), unit}
    : null;
}

const clamp = (v: number, most: number): number =>
  Math.min(most, Math.max(0, v));

const hexOf = (channels: readonly number[]): string =>
  `#${channels
    .map(v => Math.round(clamp(v, 255)).toString(16).padStart(2, '0'))
    .join('')}`;

/** With commas, all three are numbers or all three are percentages. */
function rgbOf(parts: readonly string[], hasCommas: boolean): string | null {
  const values = parts.map(part => valueOf(part, ['', '%']));
  return values.every(v => v !== null) &&
    !(hasCommas && new Set(values.map(v => v.unit)).size > 1)
    ? hexOf(values.map(v => (v.unit ? v.value * 2.55 : v.value)))
    : null;
}

function hslOf([hue, saturation, lightness]: readonly string[]): string | null {
  const h = valueOf(hue, ['', ...Object.keys(DEGREES)]);
  const s = valueOf(saturation, ['%']);
  const l = valueOf(lightness, ['%']);
  if (!h || !s || !l) {
    return null;
  }
  const degrees = h.value * (DEGREES[h.unit] ?? 1);
  const light = clamp(l.value, 100) / 100;
  const reach = (clamp(s.value, 100) / 100) * Math.min(light, 1 - light);
  return hexOf(
    [0, 8, 4].map(n => {
      const k = (((n + degrees / 30) % 12) + 12) % 12;
      return 255 * (light - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    }),
  );
}

/** Reads `rgb()`, `rgba()`, `hsl()` and `hsla()`, with commas or with spaces. */
function functionOf(name: string, text: string): Color | null {
  const [main, afterSlash, ...rest] = text.trim().split(/\s*\/\s*/);
  const hasCommas = main.includes(',');
  const parts = main.split(hasCommas ? /\s*,\s*/ : /\s+/);
  const last = hasCommas && parts.length === 4 ? parts.pop() : undefined;
  if (
    parts.length !== 3 ||
    rest.length ||
    (hasCommas && afterSlash !== undefined)
  ) {
    return null;
  }
  const alpha = valueOf(last ?? afterSlash ?? '1', ['', '%']);
  const hex = name === 'rgb' ? rgbOf(parts, hasCommas) : hslOf(parts);
  return alpha && hex
    ? {hex, alpha: clamp(alpha.unit ? alpha.value / 100 : alpha.value, 1)}
    : null;
}

export function readColor(text: string): Color | null {
  const color = text.trim().toLowerCase();
  if (color === 'transparent') {
    return {hex: '#000000', alpha: 0};
  }
  const name = NAMES.get(color);
  if (name) {
    return {hex: `#${name}`, alpha: 1};
  }
  if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(color)) {
    const digits =
      color.length < 6 ? color.replace(/[0-9a-f]/g, '$&$&') : color;
    return {
      hex: digits.slice(0, 7),
      alpha: parseInt(digits.slice(7) || 'ff', 16) / 255,
    };
  }
  const call = /^(rgb|hsl)a?\(([^()]*)\)$/.exec(color);
  return call && functionOf(call[1], call[2]);
}
