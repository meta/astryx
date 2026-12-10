// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for FloatingTabBar (rn-library.md section 4). No runtime.
import type {FloatingTabBarProps} from './FloatingTabBar';

const items = [{key: 'a', label: 'A', icon: 'home' as const}];

export const accepted: FloatingTabBarProps[] = [
  {
    items,
    selectedKey: 'a',
    onSelect: (_key: string) => undefined,
    label: 'Tabs',
  },
  {
    items: [
      {key: 'a', label: 'A', icon: 'home', badge: 'dot', badgeLabel: 'Unread'},
      {key: 'b', label: 'B', icon: 'bell', badge: 3, isDisabled: true},
    ],
    selectedKey: 'a',
    onSelect: () => undefined,
    label: 'Tabs',
    accessory: {label: 'Create', icon: 'plus', onClick: () => undefined},
    accessoryEdge: 'start',
    placement: 'inline',
    isVisible: false,
    onHeightChange: (_height: number) => undefined,
    id: 'bar',
    isHidden: false,
  },
];

export const rejected: FloatingTabBarProps[] = [
  // prettier-ignore
  // @ts-expect-error label (the tab list's name) is required
  {items, selectedKey: 'a', onSelect: () => undefined},
  // prettier-ignore
  // @ts-expect-error a badge is "dot" or a count
  {items: [{key: 'a', label: 'A', icon: 'home', badge: 'new'}], selectedKey: 'a', onSelect: () => undefined, label: 'Tabs'},
  // prettier-ignore
  // @ts-expect-error an item's icon is a shared icon name
  {items: [{key: 'a', label: 'A', icon: 'not-an-icon'}], selectedKey: 'a', onSelect: () => undefined, label: 'Tabs'},
  // prettier-ignore
  // @ts-expect-error accessoryEdge is start or end
  {items, selectedKey: 'a', onSelect: () => undefined, label: 'Tabs', accessoryEdge: 'left'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {items, selectedKey: 'a', onSelect: () => undefined, label: 'Tabs', style: {}},
];
