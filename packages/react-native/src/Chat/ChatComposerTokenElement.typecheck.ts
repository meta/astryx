// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatComposerTokenElement (rn-library.md section 4). No runtime.
import type {ChatComposerTokenElementProps} from './ChatComposerTokenElement';

export const accepted: ChatComposerTokenElementProps[] = [
  {token: {value: '@a', label: '@a'}},
  {
    token: {value: '/c', label: '/c', variant: 'purple', icon: 'search'},
    id: 't',
    isHidden: false,
  },
];

export const rejected: ChatComposerTokenElementProps[] = [
  // prettier-ignore
  // @ts-expect-error token is required
  {},
  // prettier-ignore
  // @ts-expect-error label is required in the portable badge config
  {token: {value: '@a'}},
  // prettier-ignore
  // @ts-expect-error custom render tokens are not portable
  {token: {value: '@a', label: '@a', render: () => null}},
  // prettier-ignore
  // @ts-expect-error variant is a closed Badge union
  {token: {value: '@a', label: '@a', variant: 'magenta'}},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {token: {value: '@a', label: '@a'}, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {token: {value: '@a', label: '@a'}, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {token: {value: '@a', label: '@a'}, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {token: {value: '@a', label: '@a'}, accessibilityLabel: 'x'},
];
