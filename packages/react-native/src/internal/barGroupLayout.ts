// Copyright (c) Meta Platforms, Inc. and affiliates.

// The width a bar's BarButtonGroup lays out at, reported to the bar that holds it (AppHeader's sides take the wider side's
// content width as their least width, so a narrow bar's title truncates before the items instead of lying under
// them). A context, not a prop: the group's contract is unchanged and no wrapper View is added (a wrapper would move
// the items by a subpixel).
import React from 'react';
import type {LayoutChangeEvent} from 'react-native';

export const BarGroupLayoutContext = React.createContext<
  ((event: LayoutChangeEvent) => void) | null
>(null);
