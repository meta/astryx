// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatDictationButton — the voice-dictation toggle of the chat composer, in its unsupported form (core ChatDictationButton).
 * @input size, isHiddenWhenUnsupported (default true), label; id/isHidden on the button. core's `dictation` state
 *   (useChatDictation / Web Speech API) is web-only: React Native core has no speech runtime and the library adds no
 *   dependency, so no recogniser is bound and the button always takes core's unsupported branch.
 * @output nothing (default, as core hides itself when unsupported), or with isHiddenWhenUnsupported={false} a disabled
 *   ghost microphone circle that says dictation is not available
 * @position ChatComposer's sendActions slot
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: RN `Pressable` shown disabled; the platform keyboards' own dictation keys
 *   remain the way to dictate into the composer's RN TextInput.
 * Accessibility: named by `label` or "Start dictation", disabled, with the hint "Dictation is not available".
 * Composition: none.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {baseTargetProps} from '../internal/base';
import {useContentAlignSelf} from '../Stack/internal/selfAlign';
import type {ChatDictationButtonCoreProps} from './ChatDictationButton.contract';
import {
  CHAT_DICTATION_ICON,
  useChatDictationButtonStyles,
} from './ChatDictationButton.styles';
import {CircleButton} from './internal/CircleButton';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type ChatDictationButtonProps = ChatDictationButtonCoreProps &
  RNBaseProps;

export function ChatDictationButton({
  size = 'md',
  isHiddenWhenUnsupported = true,
  label,
  ...base
}: ChatDictationButtonProps): React.JSX.Element | null {
  useInspectable('ChatDictationButton', base, undefined, size);
  const s = useChatDictationButtonStyles();
  const strings = useStrings();
  const selfAlign = useContentAlignSelf();
  if (isHiddenWhenUnsupported) {
    return null;
  }
  return (
    <View style={[s.frame, selfAlign]}>
      <CircleButton
        label={
          label !== undefined && label !== ''
            ? label
            : strings.chatStartDictation
        }
        hint={strings.chatDictationUnavailable}
        icon={CHAT_DICTATION_ICON}
        tone="ghost"
        size={size}
        isDisabled
        component="ChatDictationButton"
        baseProps={baseTargetProps(base)}
      />
    </View>
  );
}

ChatDictationButton.astryxPart = 'ChatDictationButton';
