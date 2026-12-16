// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The calling surface (proposal docs/architecture/proposals/platform-lessons-from-production-app.md §3.4): React
 * Native's root tag for the surface a component renders in (`RootTagContext`), handed to a native host so it presents
 * from that surface's view controller or activity instead of the top-most one — the project host's second runtime, a
 * second window or activity. `undefined` outside a native surface (Jest's renderer, web).
 */
import React from 'react';
import {RootTagContext} from 'react-native';

/** The root tag of the surface this component renders in, or `undefined` when there is none. */
export function useSurfaceRootTag(): number | undefined {
  const tag = Number(React.useContext(RootTagContext));
  return Number.isFinite(tag) && tag > 0 ? tag : undefined;
}
