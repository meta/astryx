// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Outline (rn-library.md section 4). No runtime.
import type {OutlineProps} from './Outline';

const items = [{id: 'a', label: 'A', level: 2}] as const;

export const accepted: OutlineProps[] = [
  {items},
  {
    items,
    activeId: 'a',
    onActiveIdChange: (id: string): string => id,
    label: 'On this page',
    density: 'compact',
    onNavigateStart: (id: string): string => id,
    onNavigateEnd: (id: string): string => id,
    offset: 64,
    hasScrollOnClick: false,
    id: 'o',
    isHidden: false,
  },
];

export const rejected: OutlineProps[] = [
  // prettier-ignore
  // @ts-expect-error items is required
  {},
  // prettier-ignore
  // @ts-expect-error a heading level is 1–6
  {items: [{id: 'a', label: 'A', level: 7}]},
  // prettier-ignore
  // @ts-expect-error scrollContainerRef is web-only
  {items, scrollContainerRef: {current: null}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {items, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {items, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {items, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {items, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop (label is)
  {items, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error density is a closed set
  {items, density: 'spacious'},
];
