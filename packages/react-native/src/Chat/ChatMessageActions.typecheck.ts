// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatMessageActions (rn-library.md section 4). No runtime.
import type {ChatMessageActionsProps} from './ChatMessageActions';

export const accepted: ChatMessageActionsProps[] = [
  {},
  {
    label: 'Reply actions',
    copyText: 'Hi',
    onCopy: () => undefined,
    onRegenerate: () => undefined,
    onShare: () => undefined,
    feedback: 'good',
    onFeedbackChange: next => next,
    isDisabled: false,
    children: null,
    id: 'a',
    isHidden: false,
  },
  {feedback: null, onFeedbackChange: () => undefined},
];

export const rejected: ChatMessageActionsProps[] = [
  // prettier-ignore
  // @ts-expect-error feedback is good, bad or null
  {feedback: 'meh'},
  // prettier-ignore
  // @ts-expect-error onCopy takes no text
  {onCopy: (text: string) => text},
  // prettier-ignore
  // @ts-expect-error onShare takes no event
  {onShare: (event: {x: number}) => event},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
];
