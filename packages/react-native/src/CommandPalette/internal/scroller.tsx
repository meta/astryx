// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CommandPalette/internal/scroller.tsx
 * @input A subtree
 * @output `ScrollerBoundary`: ends an outer ScrollView's reach for the results list
 * @position The modal palette's results must window with React Native's `FlatList`. CommandPaletteList renders in flow
 *   (no FlatList) when it reads an owner's vertical ScrollView from React Native's `ScrollView.Context`, as B14's
 *   RowList does. React context passes through a `Modal`, so a palette opened from a screen inside a ScrollView would
 *   read that screen's scroller and lose windowing although its own panel bounds the list. The modal forms wrap their
 *   panel in this boundary (context value null); the inline form does not, so an inline palette inside a page
 *   ScrollView stays in flow.
 */
import React from 'react';
import {ScrollView} from 'react-native';

type ScrollContextValue = {horizontal: boolean} | null;
const NO_SCROLLER = React.createContext<ScrollContextValue>(null);
/** React Native's own scroller context (the same static B14's RowList reads). */
const ScrollViewContext: React.Context<ScrollContextValue> =
  (ScrollView as unknown as {Context?: React.Context<ScrollContextValue>})
    .Context ?? NO_SCROLLER;

export function ScrollerBoundary({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <ScrollViewContext.Provider value={null}>
      {children}
    </ScrollViewContext.Provider>
  );
}
