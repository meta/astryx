// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file mediaSurface.stylex.ts
 * @input StyleX markers
 * @output Exports mediaSurfaceMarker
 * @position Internal marker MediaTheme's fixed-mode surface element carries, so a component
 *   inside a media surface can style itself for it with
 *   `stylex.when.ancestor('[data-astryx-media]', mediaSurfaceMarker)`
 *
 * SYNC: When modified, update:
 * - /packages/core/src/theme/MediaThemeSurface.tsx
 * - /packages/core/src/Code/Code.tsx
 */

import * as stylex from '@stylexjs/stylex';

export const mediaSurfaceMarker: ReturnType<typeof stylex.defineMarker> =
  stylex.defineMarker();
