// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ChatSendButton (rn-library.md section 4). No runtime.
import type {ChatSendButtonProps} from './ChatSendButton';

export const accepted: ChatSendButtonProps[] = [
  {},
  {
    isStopShown: true,
    isDisabled: false,
    onSend: () => undefined,
    onStop: () => undefined,
    sendIcon: 'arrowUp',
    stopIcon: 'stop',
    size: 'sm',
    id: 's',
    isHidden: false,
  },
];

export const rejected: ChatSendButtonProps[] = [
  // prettier-ignore
  // @ts-expect-error size is a closed union
  {size: 'lg'},
  // prettier-ignore
  // @ts-expect-error sendIcon is a shared icon name, not an element
  {sendIcon: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
];
