// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DockedBar — deprecated (removed in 0.8.0): the router's docked band (`useDockedBar`, `DockedBarBand`) under its own
 * name (the implementation is in BottomAccessory/internal/dockedBar.tsx).
 */
import React from 'react';
import {
  DockedBarView,
  type DockedBarProps,
} from '../BottomAccessory/internal/dockedBar';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type {DockedBarProps} from '../BottomAccessory/internal/dockedBar';

/** @deprecated DockedBar leaves the library: use TabBar's `bottomAccessory` with a BottomAccessory. Removed in 0.8.0. */
export function DockedBar(props: DockedBarProps): React.JSX.Element {
  const {...base} = props;
  // The base props (tagged by the inspector) pass on to the implementation, which draws on the same host.
  useInspectable('DockedBar', base);
  return <DockedBarView {...base} />;
}

DockedBar.astryxPart = 'DockedBar';
