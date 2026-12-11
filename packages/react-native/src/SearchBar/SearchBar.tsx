// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SearchBar — deprecated (removed in 0.8.0): AppHeader's search row under its own name (the implementation is AppHeader's, in
 * AppHeader/internal/searchBar.tsx).
 */
import React from 'react';
import {
  SearchBarView,
  type SearchBarProps,
} from '../AppHeader/internal/searchBar';
import {useInspectable} from '../platform/inspect/InspectProvider';

export {
  searchBarShapes,
  type SearchBarProps,
} from '../AppHeader/internal/searchBar';

/**
 * @deprecated Use SearchInput, the library's search field; in a header, AppHeader's search slot takes a SearchInput and
 * collapses it into a circle as this bar does. Until 0.8.0 SearchBar keeps working unchanged (starter and field,
 * `isCollapsed`, `collapseProgress`, `collapseEdge`). Removed in 0.8.0.
 */
export function SearchBar(props: SearchBarProps): React.JSX.Element {
  const {...base} = props;
  // The base props (tagged by the inspector) pass on to the implementation, which draws on the same host.
  useInspectable('SearchBar', base);
  return <SearchBarView {...base} />;
}

SearchBar.astryxPart = 'SearchBar';
