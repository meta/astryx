// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file mediaSurface.stylex.ts
 * @input StyleX markers
 * @output Exports mediaSurfaceMarker
 * @position Internal marker that the media surface element carries
 *   (MediaThemeSurface, under MediaTheme and Toast), and a tooltip's content. A component
 *   inside a media surface styles itself for that surface with
 *   `stylex.when.ancestor('[data-astryx-media]', mediaSurfaceMarker)`. A
 *   scoped marker, so no other `stylex.when` style inside the surface reacts
 *   to the surface's own hover, focus or press.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/theme/MediaThemeSurface.tsx
 * - /packages/core/src/Tooltip/useTooltip.tsx
 * - /packages/core/src/Code/Code.tsx
 */

import * as stylex from '@stylexjs/stylex';

export const mediaSurfaceMarker: ReturnType<typeof stylex.defineMarker> =
  stylex.defineMarker();
