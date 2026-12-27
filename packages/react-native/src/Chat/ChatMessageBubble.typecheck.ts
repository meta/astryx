// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatMessageBubble (rn-library.md section 4). No runtime.
import type {ChatMessageBubbleProps} from './ChatMessageBubble';

export const accepted: ChatMessageBubbleProps[] = [
  {children: 'hi'},
  {
    children: 'x',
    variant: 'ghost',
    name: 'A',
    metadata: 0,
    group: 'middle',
    width: 'fill',
    id: 'b',
    isHidden: false,
  },
];

export const rejected: ChatMessageBubbleProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {},
  // prettier-ignore
  // @ts-expect-error width takes only the portable "fill"
  {children: 'x', width: 320},
  // prettier-ignore
  // @ts-expect-error width CSS strings are web-only
  {children: 'x', width: '100%'},
  // prettier-ignore
  // @ts-expect-error group is a closed union
  {children: 'x', group: 'only'},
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
