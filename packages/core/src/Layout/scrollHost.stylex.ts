// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scrollHost.stylex.ts
 * @input StyleX markers
 * @output scrollHostMarker: the marker a padded container carries while it
 *   scrolls its own content
 * @position Internal. A Card with a set height carries it with the private
 *   `data-astryx-scroll-host` attribute; a sticky Table section inside reads
 *   it to stick at the scroller's own edge instead of inside its padding
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Card/Card.tsx
 * - /packages/core/src/Table/TableHeader.tsx
 * - /packages/core/src/Table/TableFooter.tsx
 */

import * as stylex from '@stylexjs/stylex';

export const scrollHostMarker: ReturnType<typeof stylex.defineMarker> =
  stylex.defineMarker();
