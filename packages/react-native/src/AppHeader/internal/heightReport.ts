// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A drawn header slot's height sink (the router's drawn stack header). A screen-placed AppHeader lays itself out
 * absolutely over the top of the screen, so the slot around it measures nothing: the AppHeader reports its full height
 * here instead (the safe area it pads included), as it reports it through `onHeightChange`. Inert outside a slot.
 */
import React from 'react';

export const HeaderHeightReportContext = React.createContext<
  ((height: number) => void) | null
>(null);
HeaderHeightReportContext.displayName = 'AstryxHeaderHeightReportContext';
