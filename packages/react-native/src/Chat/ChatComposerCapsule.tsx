// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatComposerCapsule — the one-row message composer of Messages.
 * @input the same props as ChatComposer, with the same names and meaning: onSubmit, value + onChange (or its own
 *   draft), placeholder, isDisabled, isStopShown + onStop, density, elevation, slots drawer / headerActions /
 *   headerContext / input / footerActions / sendActions / sendButton, status + statusPosition, leadingAccessory;
 *   id/isHidden on the field; ref → InputHandle (focus, blur, isFocused on the composer's input)
 * @output one row — footer actions, the input (default ChatComposerInput), send actions and the send button (default
 *   ChatSendButton, sm) — in a field 40 pt tall at the default text size (taller with the text size): a full capsule
 *   while it holds one row and a rounded rectangle with the one-row radius once it grows, measured from its layout; the
 *   drawer and header row stack inside it above the row; `leadingAccessory` sits outside it on its leading side, centred
 *   on the row and kept at the bottom as the field grows (Messages' +); the status (B07 FieldStatus) detached above or
 *   below
 * @position ChatLayout's composer slot (with `dockInset={16}` for Messages' side inset), or the bottom of any chat
 *   surface
 * Composition: core ChatComposer is a layout shell of named slots (drawer, header, input, footer, send, status). This
 *   part is a second arrangement of those slots, not a layout prop: it provides the same ChatComposerContext
 *   (useChatComposerContext) and InputGroup grouping, so ChatComposerInput, ChatSendButton, ChatDictationButton,
 *   ChatComposerDrawer and any custom input or send control work unchanged in either part.
 * RN/system control: `View`s; the field is an RN TextInput through ChatComposerInput. Fill and elevation are
 *   ChatComposer's resting looks (shadow.low; `elevation="none"` a hairline): Android and iOS alike, no glass on the
 *   field. No focus look: core's ring is for keyboard focus only and React Native cannot tell keyboard from touch focus,
 *   so the field stays as it is at rest while focused (Messages changes nothing). A tap on the field outside a control
 *   focuses the input; the send circle's touch target stays 44 pt (useHitSlop); keyboard docking is ChatLayout's.
 * Leading accessory: 12 pt (`space.s3`) before the field, as Messages'; its slot fits a glass IconButton to the row (GlassCircleFitContext): the circle draws at the row's
 *   height, centred on it, and ButtonFrame's hitSlop keeps the platform touch target (44 pt iOS, 48 dp Android), so it
 *   never overflows the row (Android drew a 48 dp box 4 dp past the capsule's bottom).
 * Accessibility: no element of its own; the field, actions, send button and leading accessory are their own elements
 *   with their own names and hints. The status is announced when it appears or changes after mount (errors interrupt).
 */
import type React from 'react';
import type {InputHandle, RNBaseProps} from '../contract/base';
import type {ChatComposerCapsuleCoreProps} from './ChatComposerCapsule.contract';
import {useChatComposerShell} from './internal/composerShell';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type ChatComposerCapsuleProps = ChatComposerCapsuleCoreProps &
  RNBaseProps & {
    /** Focus, blur and isFocused on the composer's input, as ChatComposer's ref (library addition). */
    ref?: React.Ref<InputHandle>;
  };

export function ChatComposerCapsule({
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
}: ChatComposerCapsuleProps): React.JSX.Element {
  useInspectable('ChatComposerCapsule', base);
  return useChatComposerShell(
    'capsule',
    'ChatComposerCapsule',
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

ChatComposerCapsule.astryxPart = 'ChatComposerCapsule';
