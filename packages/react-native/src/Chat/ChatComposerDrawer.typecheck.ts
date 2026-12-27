// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatComposerDrawer (rn-library.md section 4). No runtime.
import type {ChatComposerDrawerProps} from './ChatComposerDrawer';

export const accepted: ChatComposerDrawerProps[] = [
  {children: null},
  {
    children: 'x',
    count: 3,
    label: 'Files',
    collapsedSummary: 'three',
    isCollapsed: true,
    onCollapsedChange: () => undefined,
    id: 'd',
    isHidden: false,
  },
  {children: 'x', count: 1, defaultIsCollapsed: true},
];

export const rejected: ChatComposerDrawerProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {},
  // prettier-ignore
  // @ts-expect-error count is a number
  {children: 'x', count: '3'},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {children: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: 'x', accessibilityLabel: 'x'},
];
