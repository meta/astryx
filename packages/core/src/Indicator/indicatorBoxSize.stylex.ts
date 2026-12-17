// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file indicatorBoxSize.stylex.ts
 * @input Uses StyleX defineConsts
 * @output Exports indicatorBoxSize: the default checkbox and radio indicator
 *   box sizes
 * @position Shared by CheckboxIndicator, RadioIndicator, and menu leading
 *   column alignment
 *
 * StyleX inlines a cross-file constant only through defineConsts from a
 * `.stylex.ts` file. These boxes are component geometry, not theme variables.
 */

import * as stylex from '@stylexjs/stylex';

export const indicatorBoxSize = stylex.defineConsts({
  sm: '20px',
  md: '24px',
});
