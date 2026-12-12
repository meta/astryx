// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatMessage (rn-library.md section 4). No runtime.
import type {ChatMessageProps} from './ChatMessage';

export const accepted: ChatMessageProps[] = [
  {sender: 'user', children: 'x'},
  {
    sender: 'system',
    children: null,
    avatar: null,
    name: 'N',
    metadata: 'm',
    density: 'compact',
    id: 'm',
    isHidden: false,
  },
];

export const rejected: ChatMessageProps[] = [
  // prettier-ignore
  // @ts-expect-error sender is required
  {children: 'x'},
  // prettier-ignore
  // @ts-expect-error sender is a closed union
  {sender: 'bot', children: 'x'},
  // prettier-ignore
  // @ts-expect-error density is a closed union
  {sender: 'user', children: 'x', density: 'dense'},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {sender: 'user', children: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {sender: 'user', children: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {sender: 'user', children: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {sender: 'user', children: 'x', accessibilityLabel: 'x'},
];
