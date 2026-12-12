// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/barTint.ts
 * @input The router's bar colours for the drawn chrome: a stack screen's `headerTintColor`, a tab navigator's
 *   `tabBarActiveTintColor` / `tabBarInactiveTintColor`
 * @output What BarButton (a plain item's glyph and words) and TabBar (a tab's glyph and label, by its selection) draw
 *   with instead of the theme's ink; unset, both keep the theme's
 * @position Set by the drawn default header and tab bar (navigation/chrome/drawnDefaults), read by BarButton and
 *   TabBar. Not exported: a drawn header or tab bar an app composes itself takes its colours from the Astryx theme.
 */
import React from 'react';
import type {ColorValue} from 'react-native';

/** A bar's item tint, as UIKit's bar `tintColor`: plain items' glyphs and words (not prominent or selected items). */
export const BarTintContext = React.createContext<ColorValue | undefined>(
  undefined,
);
BarTintContext.displayName = 'AstryxBarTintContext';

/** A tab bar's tints, as UITabBar's `tintColor` / `unselectedItemTintColor`: the selected tab's, the others'. */
export type TabTint = {
  readonly active?: ColorValue;
  readonly inactive?: ColorValue;
};

export const TabTintContext = React.createContext<TabTint | undefined>(
  undefined,
);
TabTintContext.displayName = 'AstryxTabTintContext';
