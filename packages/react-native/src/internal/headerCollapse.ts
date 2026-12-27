// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/headerCollapse.ts
 * @input the screen's top chrome and the part of a drawn header its collapse has taken off screen (navigation/core/insets)
 * @output `TopChromeAwayContext`: the part of the screen's top chrome that is collapsed away with nothing else drawn in
 *   its room; `HeaderCollapseReportContext`: where a drawn header reports that part
 * @position A large title can collapse the drawn header (Android). The insets and the inset chrome keep its expanded
 *   room, so content does not jump. A layer host takes only the room that nothing covers now (LayerProvider).
 */
import React from 'react';

export const TopChromeAwayContext = React.createContext(0);
TopChromeAwayContext.displayName = 'AstryxTopChromeAwayContext';

/** A screen's drawn header slot reports here: the part of the header's reported height that is collapsed away. */
export const HeaderCollapseReportContext = React.createContext<
  ((away: number) => void) | null
>(null);
HeaderCollapseReportContext.displayName = 'AstryxHeaderCollapseReportContext';
