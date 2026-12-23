// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/platform/internal/bottomBarAway.ts
 * @input the screen's bottom bar room and the bar's height on screen (navigation/core/insets)
 * @output `BottomBarAwayContext`: how much of the screen's bottom chrome is a bar that hide-on-scroll has slid away
 * @position The screen's insets and its InsetsProvider chrome keep the bar's room, so content and docked bars do not
 *   jump while it slides. Layers read this to place against what covers the screen now (LayerProvider).
 */
import React from 'react';

export const BottomBarAwayContext = React.createContext(0);
BottomBarAwayContext.displayName = 'AstryxBottomBarAwayContext';
