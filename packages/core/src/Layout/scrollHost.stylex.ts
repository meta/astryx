// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scrollHost.stylex.ts
 * @input StyleX markers
 * @output scrollHostMarker: the marker a padded container carries while it
 *   scrolls its own content
 * @position Internal. A Card with a set height carries it with the private
 *   scroll host attribute (privateAttributes/scrollHost.stylex.ts), whose
 *   sticky edge styles read it
 */

import * as stylex from '@stylexjs/stylex';

export const scrollHostMarker: ReturnType<typeof stylex.defineMarker> =
  stylex.defineMarker();
