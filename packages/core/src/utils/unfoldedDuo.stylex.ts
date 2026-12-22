// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file unfoldedDuo.stylex.ts
 * @input none
 * @output The unfolded-Duo media key and the top safe-area inset that reads
 *   Core's private flag `--_is-unfolded-duo`.
 * @position Shared by the five top-inset readers: AppShell's header and
 *   sidenav-only top bar, the fullscreen Dialog, the layer top gutter
 *   (layerViewportInset.stylex.ts) and ToastViewport.
 *
 * Unfolded, an iPhone Duo's Safari reports a top safe-area inset while its
 * compact bar shows, though the page already starts below the bar. Safari
 * also reports the cover screen as the device there, so the viewport is
 * wider than the device; no other device does that. Each reader sets the
 * flag to 1 on its own element under `query` and clears `topInset`.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Layer/layerViewportInset.stylex.ts
 */

import * as stylex from '@stylexjs/stylex';

export const unfoldedDuo = stylex.defineConsts({
  query:
    '@media (min-width: 700px) and (max-device-width: 700px) and (max-device-height: 700px)',
  topInset:
    'calc(env(safe-area-inset-top, 0px) * (1 - var(--_is-unfolded-duo, 0)))',
});
