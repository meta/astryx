// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatMessageMetadata — one row of timestamp · footer · delivery status under a message (core ChatMessageMetadata).
 * @input timestamp (words or a B08 Timestamp), footer (caller content), status (sending/sent/delivered/read/error);
 *   id/isHidden on the row
 * @output a supporting-size row: the timestamp, the footer and the status icon + localized word, separated by dots
 *   (each dot kept with the item after it when the row wraps);
 *   reversed for a user message; nothing when every slot is a non-rendering scalar and status is omitted
 * @position the last bubble's `metadata` slot, or ChatMessage's `metadata` when the message ends in raw content
 * RN/system control: none fits (no system metadata row); RN `View` + `Text`, B03 Icon for the status glyph.
 * Accessibility: the timestamp and footer stay their own elements (footer actions keep their names); the status is
 *   one text element named by its word (the glyph is decorative); separators are hidden.
 * Composition: reads ChatMessageContext for the sender (row direction); plain words take the secondary colour.
 */
import React from 'react';
import {Text, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {Icon} from '../Icon/Icon';
import {baseTargetProps} from '../internal/base';
import {SurroundingText} from '../internal/surroundingText';
import {textRamp} from '../theme/typography';
import type {ChatMessageMetadataCoreProps} from './ChatMessageMetadata.contract';
import {
  CHAT_METADATA_SEPARATOR,
  CHAT_STATUS_ICONS,
  useChatMessageMetadataStyles,
} from './ChatMessageMetadata.styles';
import {isRenderable, useChatMessage} from './internal/context';
import {SlotText} from './internal/slotText';
import {deliveryWord} from './internal/status';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type ChatMessageMetadataProps = ChatMessageMetadataCoreProps &
  RNBaseProps;

const HIDDEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

export function ChatMessageMetadata({
  timestamp,
  footer,
  status,
  ...base
}: ChatMessageMetadataProps): React.JSX.Element | null {
  useInspectable('ChatMessageMetadata', base);
  const s = useChatMessageMetadataStyles();
  const strings = useStrings();
  const message = useChatMessage();
  const items: React.ReactNode[] = [];
  if (isRenderable(timestamp)) {
    items.push(
      <SlotText
        key="timestamp"
        node={timestamp}
        style={s.words}
        ramp="supporting"
      />,
    );
  }
  if (isRenderable(footer)) {
    items.push(
      <SlotText key="footer" node={footer} style={s.words} ramp="supporting" />,
    );
  }
  if (status !== undefined) {
    const word = deliveryWord(strings, status);
    const tone = s.status[status];
    items.push(
      <View
        key="status"
        {...screenReaderElementProps()}
        accessibilityRole="text"
        accessibilityLabel={word}
        style={s.statusRow}>
        <SurroundingText color={tone.color}>
          <Icon icon={CHAT_STATUS_ICONS[status]} size="xsm" />
        </SurroundingText>
        <Text style={[s.words, tone]} {...textRamp('supporting')}>
          {word}
        </Text>
      </View>,
    );
  }
  if (items.length === 0) {
    return null;
  }
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...baseProps}
      style={[
        s.row,
        message?.sender === 'user' && s.reversed,
        baseProps.style,
      ]}>
      {/* A separator wraps with the item after it (never left at a line's end: visual audit VA-19). */}
      {items.map((item, index) =>
        index === 0 ? (
          <React.Fragment key={index}>{item}</React.Fragment>
        ) : (
          <View
            key={index}
            style={[s.pair, message?.sender === 'user' && s.reversed]}>
            <Text style={s.separator} {...HIDDEN} {...textRamp('supporting')}>
              {CHAT_METADATA_SEPARATOR}
            </Text>
            {item}
          </View>
        ),
      )}
    </View>
  );
}

ChatMessageMetadata.astryxPart = 'ChatMessageMetadata';
