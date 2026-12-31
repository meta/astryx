// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/chromeScrollReveal.ts
 * @input a chrome scroll source (platform/chromeScroll)
 * @output `ChromeScrollContext`: the provided chrome scroll source (platform/chromeScroll provides it; a modal surface
 *   clears it)
 * @position A screen whose scroll view takes `useScreenScrollProps` has no RevealScrollerProvider (ScreenScroll's).
 *   Its chrome scroll source records the scroll view, so a surface that must keep its trigger in view (a bottom sheet
 *   over the page: internal/revealAbove) scrolls through the source instead.
 */
import React from 'react';
import type {ChromeScroll} from '../platform/chromeScroll';

/** The chrome scroll source provided to a screen's content, or null. */
export const ChromeScrollContext = React.createContext<ChromeScroll | null>(
  null,
);
ChromeScrollContext.displayName = 'AstryxChromeScrollContext';
