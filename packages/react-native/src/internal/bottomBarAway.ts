// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/bottomBarAway.ts
 * @input the screen's bottom bar room and the bar's height on screen (navigation/core/insets)
 * @output `BottomBarAwayContext`: the part of the screen's bottom chrome that is a slid-away bar with nothing drawn above it
 * @position Hide-on-scroll can slide the screen's bottom bar away. The insets and the inset chrome keep its room, so
 *   content does not jump. A layer host takes only the room that nothing covers now (LayerProvider).
 */
import React from 'react';

export const BottomBarAwayContext = React.createContext(0);
BottomBarAwayContext.displayName = 'AstryxBottomBarAwayContext';
