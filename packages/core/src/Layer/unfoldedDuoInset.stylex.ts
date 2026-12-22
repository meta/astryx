// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file unfoldedDuoInset.stylex.ts
 * @input None
 * @output Exports unfoldedDuoInset (the unfolded-Duo media key and the
 *   corrected top safe-area inset)
 * @position Internal to Core and not exported. The top-inset readers (the
 *   layer gutter, the toast viewport, the full-screen Dialog, and AppShell's
 *   header and sidenav-only top bar) set `--_is-unfolded-duo` to 1 under
 *   `query` and clear `topInset`.
 */

import * as stylex from '@stylexjs/stylex';

// Safari on an unfolded iPhone Duo reports a top safe-area inset under its
// compact bar, though the page already starts below the bar. It also reports
// the cover screen as the device, so its landscape viewport is wider than the
// device. 466 x 678, in both postures, comes from the iOS 27.1 simulator.
// The device bounds (440-700 wide, 600-700 tall) fit only that size among
// published device sizes. Landscape keeps out the folded Duo showing a page
// without width=device-width (a 980 px portrait viewport). Measured in the
// simulator: unfolded matches; folded, a folded page without that meta, and
// an iPhone 11 do not. Inferred: other phones, iPads and desktops are outside
// the bounds, and the folded Duo in landscape, which can match, reports no top
// inset there because its status bar is at the side.
// Review at each iOS major release. Remove when Safari on the unfolded Duo
// stops reporting a top inset under its compact bar, or stops reporting the
// cover screen as the device.
export const unfoldedDuoInset = stylex.defineConsts({
  query:
    '@media (min-width: 700px) and (orientation: landscape) and (min-device-width: 440px) and (max-device-width: 700px) and (min-device-height: 600px) and (max-device-height: 700px)',
  topInset:
    'calc(env(safe-area-inset-top, 0px) * (1 - var(--_is-unfolded-duo, 0)))',
});
