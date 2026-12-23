// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Font resolution (rn-library.md section 3.3; proposal B §3.4). The library bundles no font: a theme's family
 * is a CSS stack, and the app registers the faces it bundles:
 *   <AstryxProvider fonts={{Figtree: {400: 'Figtree-Regular', 600: 'Figtree-SemiBold'}}}>
 * The walk takes the first registered family in the stack (nearest registered weight; ties go heavier). A
 * system name ends the walk with the platform face (San Francisco / Roboto, numeric weight); a monospace name
 * ends it with Menlo on iOS and `monospace` on Android (SF Mono is not app-available). Unregistered names are
 * skipped; a stack with no match uses the system face.
 */
import {Platform} from 'react-native';
import type {FontWeightValue} from './generated/Tokens';

export type FontRegistry = Readonly<
  Record<string, Readonly<Partial<Record<FontWeightValue, string>>>>
>;
export interface FontFace {
  fontFamily?: string;
  fontWeight: `${FontWeightValue}`;
}
export interface FontResolver {
  resolve(stack: readonly string[], weight: FontWeightValue): FontFace;
}

const SYSTEM_NAMES = new Set([
  '-apple-system',
  'system-ui',
  'blinkmacsystemfont',
  'sans-serif',
  'roboto',
  'ui-sans-serif',
]);
const MONOSPACE_NAMES = new Set([
  'ui-monospace',
  'sf mono',
  'monospace',
  'menlo',
]);
const WEIGHTS: readonly FontWeightValue[] = [
  100, 200, 300, 400, 500, 600, 700, 800, 900,
];

/** The registered weight closest to `weight`; ties prefer the heavier face. */
export function nearestWeight(
  available: readonly FontWeightValue[],
  weight: FontWeightValue,
): FontWeightValue | undefined {
  let best: FontWeightValue | undefined;
  for (const candidate of available) {
    if (best === undefined) {
      best = candidate;
    } else {
      const distance = Math.abs(candidate - weight);
      const bestDistance = Math.abs(best - weight);
      if (
        distance < bestDistance ||
        (distance === bestDistance && candidate > best)
      ) {
        best = candidate;
      }
    }
  }
  return best;
}

/** iOS Bold Text step for a registered face: regular→semibold, medium→semibold, semibold→bold, bold→heavy. */
export function heavierWeight(weight: FontWeightValue): FontWeightValue {
  if (weight <= 500) {
    return weight < 400 ? ((weight + 100) as FontWeightValue) : 600;
  }
  return Math.min(900, weight + 100) as FontWeightValue;
}

/** A face plus whether it came from the app's registry (Bold Text only steps registered faces). */
export function resolveFace(
  registry: FontRegistry | undefined,
  stack: readonly string[],
  weight: FontWeightValue,
): FontFace & {registered: boolean} {
  const fontWeight = `${weight}` as const;
  for (const family of stack) {
    const faces = registry?.[family];
    if (faces) {
      const available = WEIGHTS.filter(
        candidate => faces[candidate] !== undefined,
      );
      const chosen = nearestWeight(available, weight);
      // A registered face names one exact font file. On Android, React Native 0.88 treats fontWeight >= 700 as a
      // request for `<family>_bold`, and falls back to the system font when no such file exists, so a registered
      // face is drawn at weight 400 (the file itself carries the weight). iOS resolves the face by name.
      if (chosen !== undefined) {
        return {
          fontFamily: faces[chosen] as string,
          fontWeight: Platform.OS === 'android' ? '400' : fontWeight,
          registered: true,
        };
      }
    }
    const lower = family.toLowerCase();
    if (SYSTEM_NAMES.has(lower)) {
      return {fontWeight, registered: false};
    }
    if (MONOSPACE_NAMES.has(lower)) {
      return {
        fontFamily: Platform.select({ios: 'Menlo', default: 'monospace'}),
        fontWeight,
        registered: false,
      };
    }
  }
  return {fontWeight, registered: false};
}

export function createFontResolver(
  registry: FontRegistry | undefined,
): FontResolver {
  return {
    resolve(stack, weight) {
      const face = resolveFace(registry, stack, weight);
      return face.fontFamily === undefined
        ? {fontWeight: face.fontWeight}
        : {fontFamily: face.fontFamily, fontWeight: face.fontWeight};
    },
  };
}
