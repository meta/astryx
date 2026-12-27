// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TabList/internal/context.ts
 * @input None (types and the context object)
 * @output TabListContext: the strip's selected value, the select request, the strip's size and layout, and the
 *   layout registry the selected-tab indicator follows
 * @position Provided by TabList, read by Tab and TabMenu (core TabListContext). Private to the group; never exported.
 */
import React from 'react';

/** Where a tab sits inside the strip's row, in the row's own coordinates (as onLayout reports them). */
export interface TabLayout {
  readonly x: number;
  readonly width: number;
  /** The tab is a tab-bar tab (a `fill` strip tab with an icon, labelled or icon-only): the strip draws no underline for it. */
  readonly isStacked: boolean;
}

export interface TabListContextValue {
  readonly value: string;
  /** Reports a tab's value to the owner's onChange (every press, as core's click handler does). */
  select(value: string): void;
  readonly size: 'sm' | 'md' | 'lg';
  readonly layout: 'hug' | 'fill';
  /** A tab (or a TabMenu, under its selected option's value) reports where it sits; null when it unmounts. */
  reportLayout(value: string, layout: TabLayout | null): void;
  /** overflow 'menu' (library value): tabs moved into the trailing More menu; they stay mounted (measured), unseen. */
  readonly collapsed?: ReadonlySet<string>;
  /** overflow 'menu': each shown tab's position among the shown tabs plus More (what a screen reader counts). */
  readonly shownPositions?: ReadonlyMap<
    string,
    {readonly index: number; readonly count: number}
  >;
}

export const TabListContext = React.createContext<TabListContextValue | null>(
  null,
);
TabListContext.displayName = 'AstryxTabListContext';

export function useTabListContext(): TabListContextValue | null {
  return React.useContext(TabListContext);
}

export function sameTabLayout(
  a: TabLayout | undefined,
  b: TabLayout | null | undefined,
): boolean {
  if (a === undefined || b === undefined || b === null) {
    return a === b || (a === undefined && b === null);
  }
  return a.x === b.x && a.width === b.width && a.isStacked === b.isStacked;
}
