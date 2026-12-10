// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BarButtonGroup — deprecated (removed in 0.2.0): the run of bar buttons AppHeader draws for one side of its bar, under its
 * own name (the implementation is AppHeader's, in AppHeader/internal/barButtonGroup.tsx).
 */
import React from 'react';
import {
  BarButtonGroupView,
  type BarButtonGroupProps,
} from '../AppHeader/internal/barButtonGroup';
import {useInspectable} from '../platform/inspect/InspectProvider';

export {
  barButtonRuns,
  renderBarButton,
  type BarButtonGroupProps,
  type BarButtonRun,
} from '../AppHeader/internal/barButtonGroup';

/**
 * @deprecated Put a ButtonGroup of IconButtons in AppHeader's `startContent` / `endContent`: the header draws it as one glass
 * capsule. Removed in 0.2.0.
 */
export function BarButtonGroup(props: BarButtonGroupProps): React.JSX.Element {
  const {...base} = props;
  // The base props (tagged by the inspector) pass on to the implementation, which draws on the same host.
  useInspectable('BarButtonGroup', base);
  return <BarButtonGroupView {...base} />;
}

BarButtonGroup.astryxPart = 'BarButtonGroup';
