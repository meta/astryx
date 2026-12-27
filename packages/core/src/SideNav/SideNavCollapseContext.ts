// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file SideNavCollapseContext.ts
 * @input createSharedContext, use
 * @output Exports SideNavCollapseContext, useSideNavCollapse, and the
 *   deprecated handleRef channel (publishSideNavHandle, subscribeSideNavHandle)
 * @position Internal context for sidenav collapse state
 *
 * Provides collapse state to SideNavCollapseButton and other
 * sidenav children. Set by SideNav when isCollapsible is true.
 * A button rendered outside the SideNav tree is out of context's reach and
 * takes the controlled `collapsible` config as a prop instead.
 */

import {use} from 'react';
import {createSharedContext} from '../utils/sharedContext';
import {sharedWeakMap} from '../utils/sharedRealm';

export interface SideNavCollapseState {
  /** Whether the sidenav is currently collapsed */
  isCollapsed: boolean;
  /** Toggle collapse state */
  toggle: () => void;
  /** Whether collapse is enabled */
  isCollapsible: boolean;
}

/** Object form of SideNav's `collapsible` prop. */
export interface SideNavCollapsibleConfig {
  defaultIsCollapsed?: boolean;
  isCollapsed?: boolean;
  onCollapsedChange?: (isCollapsed: boolean) => void;
  hasButton?: boolean;
  buttonLabel?: string;
}

/**
 * The controlled form: the consumer holds the state, so it can be handed to
 * both SideNav and a SideNavCollapseButton rendered outside it.
 */
export interface SideNavControlledCollapsible extends SideNavCollapsibleConfig {
  isCollapsed: boolean;
  onCollapsedChange: (isCollapsed: boolean) => void;
}

/**
 * @deprecated Pass the same controlled `collapsible` config to SideNav and to
 * the out-of-tree SideNavCollapseButton instead. The state then reaches the
 * button through props rather than through a ref.
 */
export interface SideNavImperativeCollapseHandle {
  getCollapseState: () => SideNavCollapseState | null;
}

/** What SideNav publishes for its deprecated `handleRef`. */
export interface SideNavHandleSnapshot {
  state: SideNavCollapseState;
  /** The rail's id, which the button names with `aria-controls`. */
  railId: string;
}

type SideNavHandleListener = (snapshot: SideNavHandleSnapshot | null) => void;

interface SideNavHandleChannel {
  snapshot: SideNavHandleSnapshot | null;
  listeners: Set<SideNavHandleListener>;
}

// The key is the `handleRef` value that SideNav and the button share. A button
// placed before its SideNav subscribes before the handle attaches. It listens
// on the key, so it hears SideNav's first publish in the same commit. Every
// copy of Core shares the map.
const handleChannels = sharedWeakMap<object, SideNavHandleChannel>(
  'side-nav/side-nav-collapse-context/handle-channels',
  1,
);

function channelFor(key: object): SideNavHandleChannel {
  let channel = handleChannels.get(key);
  if (channel == null) {
    channel = {snapshot: null, listeners: new Set()};
    handleChannels.set(key, channel);
  }
  return channel;
}

/** SideNav publishes its committed collapse state, or null when it unmounts. */
export function publishSideNavHandle(
  key: object,
  snapshot: SideNavHandleSnapshot | null,
): void {
  const channel = channelFor(key);
  channel.snapshot = snapshot;
  for (const listener of channel.listeners) {
    listener(snapshot);
  }
}

/** Calls the listener with the current snapshot now and on each publish. */
export function subscribeSideNavHandle(
  key: object,
  listener: SideNavHandleListener,
): () => void {
  const channel = channelFor(key);
  channel.listeners.add(listener);
  listener(channel.snapshot);
  return () => {
    channel.listeners.delete(listener);
  };
}

export const SideNavCollapseContext = createSharedContext<SideNavCollapseState>(
  'SideNavCollapseContext',
  1,
  {
    isCollapsed: false,
    toggle: () => {},
    isCollapsible: false,
  },
);
SideNavCollapseContext.displayName = 'SideNavCollapseContext';

/**
 * Read the sidenav collapse state from context.
 * Returns { isCollapsed, toggle, isCollapsible }.
 * When used outside a sidenav with isCollapsible, isCollapsible is false.
 */
export function useSideNavCollapse(): SideNavCollapseState {
  return use(SideNavCollapseContext);
}
