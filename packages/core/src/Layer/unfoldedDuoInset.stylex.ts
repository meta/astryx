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
// compact bar, though the page already starts below it. Only the device-size
// features tell that state apart: Safari reports the cover screen (466 x 678
// in the iOS 27.1 simulator) as the device, in a wider landscape viewport.
// The bounds fit no other published device size; landscape keeps out a
// folded Duo page without width=device-width. A folded Duo in landscape can
// match, but its status bar is at the side, so its top inset is 0.
// Review at each iOS major release. Remove when Safari on the unfolded Duo
// stops reporting a top inset under its compact bar, or stops reporting the
// cover screen as the device.
export const unfoldedDuoInset = stylex.defineConsts({
  query:
    '@media (min-width: 700px) and (orientation: landscape) and (min-device-width: 440px) and (max-device-width: 700px) and (min-device-height: 600px) and (max-device-height: 700px)',
  topInset:
    'calc(env(safe-area-inset-top, 0px) * (1 - var(--_is-unfolded-duo, 0)))',
});
