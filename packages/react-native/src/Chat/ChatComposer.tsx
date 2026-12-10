// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatComposer — the message-entry shell of a chat surface (core ChatComposer).
 * @input onSubmit, value + onChange (or its own draft), placeholder, isDisabled, isStopShown + onStop, density,
 *   elevation, slots drawer / headerActions / headerContext / input / footerActions / sendActions / sendButton,
 *   status + statusPosition; id/isHidden on the body; ref → InputHandle
 * @output a raised body (page radius, density padding): drawer, header row (actions · context), the input (default
 *   ChatComposerInput), footer row (actions · send actions · send button, default ChatSendButton); the status (B07
 *   FieldStatus) detached above or below
 * @position ChatLayout's composer slot, or the bottom of any chat surface
 * RN/system control: `View`s; the field is an RN TextInput through ChatComposerInput. Built on B07 InputGroup's
 *   grouping contract: the composer provides InputGroupContext, so the grouped field drops its own border and reports
 *   focus, and the body raises to shadow.med while focused. A tap on the body outside a control focuses the input
 *   (an RN `Pressable` that is not an accessibility element, padded and audited).
 * Accessibility: no element of its own; the field, actions and send button are their own elements. The status is
 *   announced when it appears or changes after mount (errors interrupt); FieldStatus is told not to announce again.
 * Leading accessory (`leadingAccessory`): content outside the body on its leading side, on the footer
 *   row's line (Messages' +). The one-row Messages shape is its own part, ChatComposerCapsule: the same slots, context
 *   and semantics in a different arrangement (composition, not a layout prop).
 * Composition: ChatComposerContext (useChatComposerContext) — value, onChange, onSubmit, canSend, isDisabled,
 *   isStopShown, onStop, placeholder, density, inputControlRef — read by ChatComposerInput, ChatSendButton and any
 *   custom input or send control in the slots.
 */
import type React from 'react';
import type {InputHandle, RNBaseProps} from '../contract/base';
import type {ChatComposerCoreProps} from './ChatComposer.contract';
import {
  useChatComposerContextValue,
  type ChatComposerContextValue,
} from './internal/context';
import {useChatComposerShell} from './internal/composerShell';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type ChatComposerProps = ChatComposerCoreProps &
  RNBaseProps & {
    /**
     * Focus, blur and isFocused on the composer's input (the default ChatComposerInput, or a custom input registered on
     * inputControlRef): `ref.current?.focus()` raises the keyboard from code. Library addition (core's ref is the body
     * element); the InputHandle of the library's fields (DECISIONS A6).
     */
    ref?: React.Ref<InputHandle>;
  };
export type {ChatComposerContextValue};

/** core's useChatComposerContext(): the composition contract a custom input or send control joins (null outside). */
export function useChatComposerContext(): ChatComposerContextValue | null {
  return useChatComposerContextValue();
}

export function ChatComposer({
  onSubmit,
  onStop,
  isStopShown,
  value,
  onChange,
  placeholder,
  isDisabled,
  density,
  elevation,
  drawer,
  headerActions,
  headerContext,
  input,
  footerActions,
  sendActions,
  sendButton,
  status,
  statusPosition,
  leadingAccessory,
  ref,
  ...base
}: ChatComposerProps): React.JSX.Element {
  useInspectable('ChatComposer', base);
  return useChatComposerShell(
    'stacked',
    'ChatComposer',
    {
      onSubmit,
      onStop,
      isStopShown,
      value,
      onChange,
      placeholder,
      isDisabled,
      density,
      elevation,
      drawer,
      headerActions,
      headerContext,
      input,
      footerActions,
      sendActions,
      sendButton,
      status,
      statusPosition,
      leadingAccessory,
    },
    base,
    ref,
  );
}

ChatComposer.astryxPart = 'ChatComposer';
