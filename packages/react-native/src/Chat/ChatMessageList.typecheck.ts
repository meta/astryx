// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatMessageList (rn-library.md section 4). No runtime.
import type {ChatMessageListProps} from './ChatMessageList';

export const accepted: ChatMessageListProps[] = [
  {children: null},
  {
    children: 'x',
    emptyState: 'e',
    scrollToTopAction: () => Promise.resolve(),
    density: 'compact',
    gap: 0.5,
    align: 'top',
    isStreaming: true,
    id: 'l',
    isHidden: false,
  },
];

export const rejected: ChatMessageListProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {},
  // prettier-ignore
  // @ts-expect-error scrollToTopAction returns a promise (the pending state)
  {children: null, scrollToTopAction: () => undefined},
  // prettier-ignore
  // @ts-expect-error gap is a space step
  {children: null, gap: 7},
  // prettier-ignore
  // @ts-expect-error align is a closed union
  {children: null, align: 'middle'},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: null, accessibilityLabel: 'x'},
];
