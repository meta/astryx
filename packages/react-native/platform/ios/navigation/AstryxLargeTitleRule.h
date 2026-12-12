// Copyright (c) Meta Platforms, Inc. and affiliates.

// The stack screen's first-show large-title check (the navigation design): whether the bar shows its collapsed form, so the
// screen re-seats its content scroll view once to show the large title. Pure C between the markers, compiled and run by
// src/__tests__/stackDecisions.test.ts.
#pragma once

#include <stdbool.h>

// BEGIN AstryxLargeTitleRule
typedef enum {
  AstryxLargeTitleCollapsed = 0,  // the bar shows the inline row: re-seat the offset to show the large title
  AstryxLargeTitleShown = 1,      // the bar already shows the large title: nothing to do
  AstryxLargeTitleDecideLater = 2 // the item's search field is not in the window yet: decide at a later layout
} AstryxLargeTitleState;

/**
 * The bar's form from its height. Collapsed is the inline row (`collapsedHeight`) plus, when the item's system search
 * field sits inside the navigation bar, that field's row (`inBarSearchRow`; 0 otherwise, e.g. a field in the iOS 26
 * bottom toolbar); a large title adds `largeTitleHeight`, so the midpoint separates the two. With a search controller
 * whose field is not mounted yet the bar's height cannot tell, so the decision waits.
 */
static inline AstryxLargeTitleState AstryxLargeTitleStateOf(double barHeight, double collapsedHeight, double largeTitleHeight,
                                                           double inBarSearchRow, bool hasSearchField, bool searchFieldMounted)
{
  if (barHeight <= collapsedHeight + inBarSearchRow + largeTitleHeight / 2) return AstryxLargeTitleCollapsed;
  if (hasSearchField && !searchFieldMounted) return AstryxLargeTitleDecideLater;
  return AstryxLargeTitleShown;
}
// END AstryxLargeTitleRule
