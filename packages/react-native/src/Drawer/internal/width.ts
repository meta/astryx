// Copyright (c) Meta Platforms, Inc. and affiliates.

/** The drawer's panel width (core Drawer.doc.mjs width budget and mobile reveal). Not exported. */
import {DRAWER_METRICS} from '../Drawer.styles';

/** The panel width for a window width (core: budget, mobile reveal, experimental full width). */
export function drawerWidth(
  windowWidth: number,
  isFullWidthOnMobile: boolean,
): number {
  if (windowWidth < DRAWER_METRICS.mobileBreakpoint) {
    return isFullWidthOnMobile
      ? windowWidth
      : Math.min(
          DRAWER_METRICS.width,
          Math.max(0, windowWidth - DRAWER_METRICS.reveal),
        );
  }
  return DRAWER_METRICS.width;
}
