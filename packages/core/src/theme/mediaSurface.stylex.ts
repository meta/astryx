// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file mediaSurface.stylex.ts
 * @input StyleX markers
 * @output Exports mediaSurfaceMarker
 * @position Internal marker that MediaTheme's element carries. A component
 *   inside a media surface styles itself for that surface with
 *   `stylex.when.ancestor('[data-astryx-media]', mediaSurfaceMarker)`. A
 *   scoped marker, so no other `stylex.when` style inside the surface reacts
 *   to the surface's own hover, focus or press. The package exports it, so a
 *   swizzled Code imports this marker instead of defining its own.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/theme/MediaTheme.tsx
 * - /packages/core/src/Code/Code.tsx
 */

import * as stylex from '@stylexjs/stylex';

export const mediaSurfaceMarker: ReturnType<typeof stylex.defineMarker> =
  stylex.defineMarker();
