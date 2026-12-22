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
// compact bar, though the page already starts below it. Safari reports the
// cover screen as the device there, so only the device-size features, with
// the viewport's shape (the unfolded display's, in either orientation), tell
// that state apart from a folded Duo and from other phones.
// Review at each iOS major release. Remove when Safari on the unfolded Duo
// stops reporting a top inset under its compact bar, or stops reporting the
// cover screen as the device.
export const unfoldedDuoInset = stylex.defineConsts({
  query:
    '@media (min-aspect-ratio: 7/10) and (max-aspect-ratio: 19/10) and (min-device-width: 440px) and (max-device-width: 700px) and (min-device-height: 600px) and (max-device-height: 700px)',
  topInset:
    'calc(env(safe-area-inset-top, 0px) * (1 - var(--_is-unfolded-duo, 0)))',
});
