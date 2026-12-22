// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file remSizeTokens.ts
 * @input A theme token name and its resolved value
 * @output The value in rem at a 16px root for a size or radius step written in
 *   px; any other token or value unchanged
 * @position Theme system utility; consumed by resolveThemeValues and
 *   resolveOnMedia so a theme's tokens, adaptations and surface overrides
 *   convert the same way
 */

/** Size tokens a theme writes in px and the build compiles to rem. */
const REM_SIZE_TOKENS: ReadonlySet<string> = new Set([
  '--size-element-sm',
  '--size-element-md',
  '--size-element-lg',
  '--radius-inner',
  '--radius-element',
  '--radius-container',
  '--radius-page',
  '--radius-chat',
]);

const PX_LENGTH = /^([+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?)px$/i;

/**
 * A size or radius step's px value as its exact rem at a 16px root, so it
 * grows with the root font size like spacing does. Other values, and a value
 * too large to convert, stay as given.
 */
export function toRemSizeToken(name: string, value: string): string {
  if (!REM_SIZE_TOKENS.has(name)) {
    return value;
  }
  const px = PX_LENGTH.exec(value.trim());
  const rem = px == null ? Number.NaN : Number(px[1]) / 16;
  return Number.isFinite(rem) ? `${rem}rem` : value;
}
