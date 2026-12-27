// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Colour contrast for library tests (round-5 review: fallbacks and placeholders that vanished on a muted stage).
 * Pure arithmetic over `#rrggbb[aa]` token values: WCAG relative luminance and contrast ratio, with translucent
 * tokens composited over what they sit on. These check token arithmetic, not what a device's screen shows.
 */
type RGB = readonly [number, number, number];

function channels(hex: string): {rgb: RGB; alpha: number} {
  const value = hex.replace('#', '');
  const at = (index: number) =>
    parseInt(value.slice(index, index + 2), 16) / 255;
  return {rgb: [at(0), at(2), at(4)], alpha: value.length >= 8 ? at(6) : 1};
}

/** `top` painted over `bottom` (each `#rrggbb[aa]`); the result is opaque. Later layers come last. */
export function composite(...layers: readonly string[]): RGB {
  let out: RGB = [0, 0, 0];
  for (const layer of layers) {
    const {rgb, alpha} = channels(layer);
    out = [0, 1, 2].map(
      i => (rgb[i] as number) * alpha + (out[i] as number) * (1 - alpha),
    ) as unknown as RGB;
  }
  return out;
}

function luminance([r, g, b]: RGB): number {
  const linear = (v: number) =>
    v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function contrastRatio(a: RGB, b: RGB): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}

/** Contrast of `fg` painted over the opaque `bg`. */
export function contrastOver(fg: string, bg: RGB): number {
  const {rgb, alpha} = channels(fg);
  return contrastRatio(
    [0, 1, 2].map(
      i => (rgb[i] as number) * alpha + (bg[i] as number) * (1 - alpha),
    ) as unknown as RGB,
    bg,
  );
}
