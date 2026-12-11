// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BarButton — deprecated (removed in 0.8.0): the bar button AppHeader draws for its bar items, under its own name (the
 * implementation is AppHeader's, in AppHeader/internal/barButton.tsx).
 */
import React from 'react';
import {
  BarButtonView,
  type BarButtonProps,
} from '../AppHeader/internal/barButton';
import {useInspectable} from '../platform/inspect/InspectProvider';

export {
  BarButtonSharedContext,
  barButtonBadgeWords,
  type BarButtonProps,
} from '../AppHeader/internal/barButton';

/**
 * @deprecated Put the app's own IconButton (a glyph) or Button (words) in AppHeader's `startContent` / `endContent`: the
 * header draws them in the bar's look. A menu is a DropdownMenu whose `renderTrigger` draws an IconButton.
 * Removed in 0.8.0.
 */
export function BarButton(props: BarButtonProps): React.JSX.Element | null {
  const {...base} = props;
  // The base props (tagged by the inspector) pass on to the implementation, which draws on the same host.
  useInspectable('BarButton', base);
  return <BarButtonView {...base} />;
}

BarButton.astryxPart = 'BarButton';
