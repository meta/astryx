// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/SearchBar/internal/fill.ts
 * @input The fill a holding header gives its search bar (Android: Material 3's search bar colour on its top app bar)
 * @output The context SearchBar reads for its Android capsule's fill; null (the default) keeps the bar's own fill
 * @position AppHeader's content-props search row sets it so the field stands a step above the scrolled bar.
 */
import React from 'react';
import type {ColorValue} from 'react-native';

export const SearchBarFillContext = React.createContext<ColorValue | null>(
  null,
);
SearchBarFillContext.displayName = 'AstryxSearchBarFillContext';
