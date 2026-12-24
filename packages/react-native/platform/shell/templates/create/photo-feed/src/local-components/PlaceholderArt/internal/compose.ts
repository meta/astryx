// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Deterministic composition for PlaceholderArt: a string seed → FNV-1a hash → mulberry32 stream → a recipe, two
 * tones, a gradient angle and shapes placed in percentages of the frame. Pure and platform-free, so the same seed
 * draws the same art on every launch and on both platforms. Colours are not chosen here: shapes name a palette
 * slot, and PlaceholderArt.styles.ts maps slots to the theme's tokens.
 */
export const ART_RECIPES = [
  'split',
  'stripes',
  'orbs',
  'grid',
  'horizon',
] as const;
export type ArtRecipe = (typeof ART_RECIPES)[number];
export const ART_TONES = [
  'blue',
  'cyan',
  'green',
  'orange',
  'pink',
  'purple',
  'red',
  'teal',
  'yellow',
] as const;
export type ArtTone = (typeof ART_TONES)[number];

/** A palette slot: 0 = the tone's background, 1–4 = its data ramp from light to deep. */
export type PaletteSlot = 0 | 1 | 2 | 3 | 4;

export interface ArtShape {
  readonly kind: 'rect' | 'circle';
  /** Percentages of the frame; a circle's `size` is a share of the frame's width. */
  readonly start: number;
  readonly top: number;
  readonly size: number;
  readonly height: number;
  readonly palette: 'primary' | 'accent';
  readonly from: PaletteSlot;
  readonly to: PaletteSlot;
  readonly angle: number;
}

export interface ArtComposition {
  readonly recipe: ArtRecipe;
  readonly tone: ArtTone;
  readonly accentTone: ArtTone;
  readonly angle: number;
  readonly shapes: readonly ArtShape[];
}

/* eslint-disable no-bitwise -- a 32-bit string hash and PRNG are bit arithmetic by definition */
export function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function mulberry32(start: number): () => number {
  let a = start >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* eslint-enable no-bitwise */

export function composeArt(
  seed: string,
  recipe?: ArtRecipe,
  tone?: ArtTone,
): ArtComposition {
  const random = mulberry32(hashSeed(seed));
  const between = (low: number, high: number) => low + (high - low) * random();
  const int = (low: number, high: number) => Math.floor(between(low, high + 1));
  const pickedRecipe = ART_RECIPES[int(0, ART_RECIPES.length - 1)] as ArtRecipe;
  const pickedTone = ART_TONES[int(0, ART_TONES.length - 1)] as ArtTone;
  const chosenRecipe = recipe ?? pickedRecipe;
  const chosenTone = tone ?? pickedTone;
  const others = ART_TONES.filter(name => name !== chosenTone);
  const accentTone = others[int(0, others.length - 1)] as ArtTone;
  const angle = int(0, 7) * 45;
  const slot = (low: PaletteSlot, high: PaletteSlot) =>
    int(low, high) as PaletteSlot;
  const shapes: ArtShape[] = [];
  const rect = (
    start: number,
    top: number,
    size: number,
    height: number,
    palette: ArtShape['palette'],
    from: PaletteSlot,
    to: PaletteSlot,
  ) =>
    shapes.push({
      kind: 'rect',
      start,
      top,
      size,
      height,
      palette,
      from,
      to,
      angle: int(0, 7) * 45,
    });
  const circle = (
    start: number,
    top: number,
    size: number,
    palette: ArtShape['palette'],
    from: PaletteSlot,
    to: PaletteSlot,
  ) =>
    shapes.push({
      kind: 'circle',
      start,
      top,
      size,
      height: size,
      palette,
      from,
      to,
      angle: int(0, 7) * 45,
    });

  switch (chosenRecipe) {
    case 'split': {
      const width = between(35, 65);
      rect(0, 0, width, 100, 'accent', slot(1, 2), slot(3, 4));
      circle(
        width - between(8, 16),
        between(20, 60),
        between(16, 28),
        'primary',
        slot(2, 3),
        4,
      );
      break;
    }
    case 'stripes': {
      const bands = int(3, 5);
      const height = 100 / bands;
      for (let band = 0; band < bands; band += 1) {
        if (band % 2 === 0) {
          continue;
        }
        rect(
          0,
          band * height,
          100,
          height,
          band % 4 === 1 ? 'accent' : 'primary',
          slot(1, 2),
          slot(2, 4),
        );
      }
      rect(0, 100 - height / 2, 100, height / 2, 'primary', 3, 4);
      break;
    }
    case 'orbs': {
      const count = int(2, 3);
      for (let orb = 0; orb < count; orb += 1) {
        const size = between(30, 65);
        circle(
          between(-15, 100 - size / 2),
          between(-15, 70),
          size,
          orb === 0 ? 'accent' : 'primary',
          slot(1, 3),
          slot(2, 4),
        );
      }
      break;
    }
    case 'grid': {
      rect(0, 0, 50, 50, 'primary', slot(1, 2), slot(2, 3));
      rect(50, 0, 50, 50, 'accent', slot(1, 2), slot(3, 4));
      rect(0, 50, 50, 50, 'accent', slot(2, 3), 4);
      rect(50, 50, 50, 50, 'primary', slot(2, 3), 4);
      break;
    }
    case 'horizon': {
      const ground = between(30, 45);
      const disc = between(20, 34);
      circle(
        between(10, 90 - disc),
        100 - ground - disc * between(0.6, 1.1),
        disc,
        'accent',
        1,
        slot(2, 3),
      );
      rect(0, 100 - ground, 100, ground, 'primary', slot(2, 3), 4);
      break;
    }
  }
  return {recipe: chosenRecipe, tone: chosenTone, accentTone, angle, shapes};
}
