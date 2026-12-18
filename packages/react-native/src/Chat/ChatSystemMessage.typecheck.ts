// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatSystemMessage (rn-library.md section 4). No runtime.
import type {ChatSystemMessageProps} from './ChatSystemMessage';

export const accepted: ChatSystemMessageProps[] = [
  {children: 'Today'},
  {children: 'x', variant: 'divider', icon: null, id: 's', isHidden: false},
];

export const rejected: ChatSystemMessageProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {},
  // prettier-ignore
  // @ts-expect-error variant is a closed union
  {children: 'x', variant: 'banner'},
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
