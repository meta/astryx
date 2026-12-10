// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatLayout (rn-library.md section 4). No runtime.
import type {ChatLayoutProps} from './ChatLayout';

export const accepted: ChatLayoutProps[] = [
  {children: null, composer: null},
  {
    children: 'x',
    composer: 'c',
    emptyState: 'e',
    scrollButton: null,
    density: 'spacious',
    id: 'l',
    isHidden: false,
  },
];

export const rejected: ChatLayoutProps[] = [
  // prettier-ignore
  // @ts-expect-error composer is required
  {children: null},
  // prettier-ignore
  // @ts-expect-error scrollRef is web-only
  {children: null, composer: null, scrollRef: {current: null}},
  // prettier-ignore
  // @ts-expect-error density is a closed union
  {children: null, composer: null, density: 'dense'},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {children: null, composer: null, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: null, composer: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: null, composer: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: null, composer: null, accessibilityLabel: 'x'},
];
