// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Views standing in for the native navigation hosts in tests (`/testing`'s `setNavigationHostViewsForTesting`). Core:
 * the navigation capability reads it (core imports no capability). It lives outside `testing/` because
 * production code reads it, and a release bundle must reach nothing under `testing/` (check:release-graph).
 */
import type {StackHostViews, TabsHostViews} from '../navigation/types';

export const navigationHostOverrides: {
  stack?: StackHostViews | null;
  tabs?: TabsHostViews | null;
} = {};

/** Views standing in for the native hosts; `undefined` puts the binary's back. */
export function setNavigationHostViewsForTesting(
  next:
    {stack?: StackHostViews | null; tabs?: TabsHostViews | null} | undefined,
): void {
  delete navigationHostOverrides.stack;
  delete navigationHostOverrides.tabs;
  if (next?.stack !== undefined) {
    navigationHostOverrides.stack = next.stack;
  }
  if (next?.tabs !== undefined) {
    navigationHostOverrides.tabs = next.tabs;
  }
}
