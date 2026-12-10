// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TabBar (rn-library.md section 4). No runtime.
import React from 'react';
import {createChromeScroll} from '../platform/chromeScroll';
import {IconButton} from '../IconButton/IconButton';
import {TabBarItem, type TabBarProps} from './TabBar';
import type {TabBarItemProps} from './TabBar.contract';

const items = [{key: 'a', label: 'A', icon: 'home' as const}];

const children = [
  React.createElement(TabBarItem, {
    key: 'a',
    value: 'a',
    label: 'A',
    icon: 'home',
  }),
];

export const acceptedItems: TabBarItemProps[] = [
  {value: 'a', label: 'A', icon: 'home'},
  {
    value: 'b',
    label: 'B',
    icon: 'home',
    selectedIcon: 'search',
    badge: 3,
    badgeLabel: '3 new',
    'aria-disabled': true,
  },
  {value: 'c', label: 'C', icon: 'home', badge: '!'},
  {
    value: 'd',
    label: 'D',
    icon: 'home',
    badge: 'dot',
    id: 'tab-d',
    badgeId: 'badge-d',
  },
];

export const rejectedItems: TabBarItemProps[] = [
  // prettier-ignore
  // @ts-expect-error value is required
  {label: 'A', icon: 'home'},
  // prettier-ignore
  // @ts-expect-error badge is a string or a number
  {value: 'a', label: 'A', icon: 'home', badge: true},
];

export const accepted: TabBarProps[] = [
  {
    children,
    value: 'a',
    onChange: (_value: string) => undefined,
    label: 'Tabs',
  },
  {
    children,
    value: 'a',
    onChange: () => undefined,
    accessory: React.createElement(IconButton, {
      icon: 'plus',
      label: 'Create',
      onClick: () => undefined,
    }),
    layout: 'system',
    moreValue: 'more',
  },
  {
    children,
    value: 'a',
    onChange: () => undefined,
    onReselect: (_value: string) => undefined,
    moreValue: 'more',
    label: 'Tabs',
    accessory: {label: 'Create', icon: 'plus', onClick: () => undefined},
    accessoryEdge: 'start',
    bottomAccessory: null,
    minimize: 'onScrollDown',
    onLongPress: (_value: string) => undefined,
  },
  {
    items,
    selectedKey: 'a',
    onSelect: (_key: string) => undefined,
    label: 'Tabs',
  },
  {
    items,
    selectedKey: 'a',
    onSelect: () => undefined,
    label: 'Tabs',
    layout: 'system',
    minimize: 'onScrollDown',
    bottomAccessory: null,
    scrollSource: createChromeScroll(),
    accessory: {label: 'Create', icon: 'plus', onClick: () => undefined},
    accessoryEdge: 'start',
    placement: 'inline',
    isVisible: false,
    onHeightChange: (_height: number) => undefined,
    id: 'bar',
  },
];

export const rejected: TabBarProps[] = [
  // prettier-ignore
  // @ts-expect-error accessoryEdge is start or end
  {children, value: 'a', onChange: () => undefined, label: 'Tabs', accessoryEdge: 'left'},
  // prettier-ignore
  // @ts-expect-error minimize is never, onScrollDown or onScrollUp
  {items, selectedKey: 'a', onSelect: () => undefined, label: 'Tabs', minimize: 'always'},
  // prettier-ignore
  // @ts-expect-error layout is pill or system
  {items, selectedKey: 'a', onSelect: () => undefined, label: 'Tabs', layout: 'full'},
];
