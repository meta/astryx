// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file theme/mediaSurfaceMarker.stylex.ts
 * @input Nothing
 * @output mediaSurfaceMarker, the scoped StyleX marker on every media surface
 * @position Internal. MediaThemeSurface applies the marker. A style inside the
 *   surface reads it through `stylex.when.ancestor(selector, marker)`. Not
 *   exported from the package.
 */

import * as stylex from '@stylexjs/stylex';

/**
 * A scoped marker, not StyleX's default one: an unmarked ancestor `:hover`
 * style inside the surface keeps reacting only to its own marked owner.
 */
export const mediaSurfaceMarker: ReturnType<typeof stylex.defineMarker> =
  stylex.defineMarker();
