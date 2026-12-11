// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FloatingHeader — deprecated (removed in 0.8.0): AppHeader's floating variant under its first name. `<AppHeader
 * variant="floating">` draws the same header (the implementation is AppHeader's, in AppHeader/internal/floatingHeader.tsx).
 */
import React from 'react';
import {
  FloatingHeaderView,
  type FloatingHeaderProps,
} from '../AppHeader/internal/floatingHeader';
import {useInspectable} from '../platform/inspect/InspectProvider';

export {
  useFloatingHeaderScroll,
  type FloatingHeaderProps,
} from '../AppHeader/internal/floatingHeader';

/**
 * @deprecated Use `<AppHeader variant="floating">`: the app's mark in `startContent`, the top row's buttons in
 * `endContent`, the controls row in `controls`. Removed in 0.8.0.
 */
export function FloatingHeader(props: FloatingHeaderProps): React.JSX.Element {
  const {...base} = props;
  // The base props (tagged by the inspector) pass on to the implementation, which draws on the same host.
  useInspectable('FloatingHeader', base);
  return <FloatingHeaderView {...base} />;
}

FloatingHeader.astryxPart = 'FloatingHeader';
