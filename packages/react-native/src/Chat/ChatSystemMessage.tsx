// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatSystemMessage — a centred non-sender notice in a transcript: a date break or a status change (core ChatSystemMessage).
 * @input children (words or caller content), variant ('default' | 'divider'), icon (caller content, default variant
 *   only); id/isHidden on the row
 * @output default: icon + centred supporting words that wrap; divider: a B03 Divider with the words as its label (lines
 *   on both sides), or lines around caller content
 * @position between messages in a ChatMessageList; never a bubble, no avatar, no sender context
 * RN/system control: none fits (no system notice row); RN `View`/`Text` and B03 Divider for the separator.
 * Accessibility: the words read as text (core carries no live role; the list's own announcements cover new notices);
 *   the icon is decorative unless the caller names it; divider lines are hidden.
 * Composition: plain words take the supporting secondary style; element children inherit it through SurroundingText.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Divider} from '../Divider/Divider';
import {baseTargetProps} from '../internal/base';
import {SlotSizeContext} from '../internal/size';
import type {ChatSystemMessageCoreProps} from './ChatSystemMessage.contract';
import {
  CHAT_SYSTEM_ICON_SLOT,
  useChatSystemMessageStyles,
} from './ChatSystemMessage.styles';
import {isRenderable} from './internal/context';
import {SlotText} from './internal/slotText';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type ChatSystemMessageProps = ChatSystemMessageCoreProps & RNBaseProps;

export function ChatSystemMessage({
  children,
  variant = 'default',
  icon,
  ...base
}: ChatSystemMessageProps): React.JSX.Element {
  useInspectable('ChatSystemMessage', base, variant);
  const s = useChatSystemMessageStyles();
  const baseProps = baseTargetProps(base);
  if (variant === 'divider') {
    const isWords =
      typeof children === 'string' || typeof children === 'number';
    return (
      <View {...baseProps} style={[s.root, baseProps.style]}>
        {isWords ? (
          <Divider label={String(children)} />
        ) : (
          <View style={s.dividerRow}>
            <View style={s.line}>
              <Divider />
            </View>
            <SlotText node={children} style={s.words} ramp="supporting" />
            <View style={s.line}>
              <Divider />
            </View>
          </View>
        )}
      </View>
    );
  }
  return (
    <View {...baseProps} style={[s.root, s.row, baseProps.style]}>
      {isRenderable(icon) ? (
        <SlotSizeContext.Provider value={CHAT_SYSTEM_ICON_SLOT}>
          <SlotText node={icon} style={s.words} ramp="supporting" />
        </SlotSizeContext.Provider>
      ) : null}
      <View style={s.content}>
        <SlotText node={children} style={s.words} ramp="supporting" />
      </View>
    </View>
  );
}

ChatSystemMessage.astryxPart = 'ChatSystemMessage';
