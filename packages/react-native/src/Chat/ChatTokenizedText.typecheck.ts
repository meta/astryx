// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatTokenizedText (rn-library.md section 4). No runtime.
import type {ChatTokenizedTextProps} from './ChatTokenizedText';

export const accepted: ChatTokenizedTextProps[] = [
  {children: 'hi'},
  {
    children: 'hi @a',
    tokens: [{value: '@a', label: '@A', variant: 'blue'}],
    id: 't',
    isHidden: false,
  },
];

export const rejected: ChatTokenizedTextProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {},
  // prettier-ignore
  // @ts-expect-error children is a string (the stored message)
  {children: 1},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {children: 'x', xstyle: {}},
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
