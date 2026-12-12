// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatSendButton — the circular send/stop toggle of the chat composer (core ChatSendButton).
 * @input isStopShown, isDisabled (send state only), onSend, onStop, sendIcon/stopIcon (shared icon names), size;
 *   every value defaults to ChatComposer's context; id/isHidden on the button
 * @output one circle: primary with the send glyph, or secondary with the stop glyph while streaming
 * @position ChatComposer's send slot (default there), or standalone with explicit props
 * RN/system control: RN `Pressable` (floor via useHitSlop, audit, press feedback); B03
 *   IconButton was considered and not used because its frame is not a circle.
 * Accessibility: named "Send" or "Stop" from the catalog (custom glyphs stay decorative); disabled state on send;
 *   isDisabled never disables stop (core), but stop without any onStop is disabled.
 * Composition: reads ChatComposerContext (canSend, isStopShown, onSubmit, onStop) when props are omitted.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {baseTargetProps} from '../internal/base';
import type {ChatSendButtonCoreProps} from './ChatSendButton.contract';
import {CHAT_SEND_ICON, CHAT_STOP_ICON} from './ChatSendButton.styles';
import {CircleButton} from './internal/CircleButton';
import {useChatComposerContextValue} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type ChatSendButtonProps = ChatSendButtonCoreProps & RNBaseProps;

export function ChatSendButton({
  isStopShown,
  isDisabled,
  onSend,
  onStop,
  sendIcon,
  stopIcon,
  size = 'md',
  accessibilityHint,
  ...base
}: ChatSendButtonProps): React.JSX.Element {
  useInspectable('ChatSendButton', base, undefined, size);
  const strings = useStrings();
  const composer = useChatComposerContextValue();
  const isStop = isStopShown ?? composer?.isStopShown ?? false;
  const baseProps = baseTargetProps(base);
  if (isStop) {
    const stop = onStop ?? composer?.onStop;
    return (
      <CircleButton
        label={strings.chatStop}
        icon={stopIcon ?? CHAT_STOP_ICON}
        tone="secondary"
        size={size}
        isDisabled={stop === undefined}
        onClick={stop}
        component="ChatSendButton"
        part="stop"
        baseProps={baseProps}
      />
    );
  }
  const send = onSend ?? composer?.onSubmit;
  const disabled = isDisabled ?? (composer ? !composer.canSend : false);
  return (
    <CircleButton
      label={strings.chatSend}
      hint={accessibilityHint}
      icon={sendIcon ?? CHAT_SEND_ICON}
      tone="primary"
      size={size}
      isDisabled={disabled || send === undefined}
      onClick={send}
      component="ChatSendButton"
      part="send"
      baseProps={baseProps}
    />
  );
}

ChatSendButton.astryxPart = 'ChatSendButton';
