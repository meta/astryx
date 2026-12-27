// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatMessageBubble — the painted container of a chat message's content (core ChatMessageBubble).
 * @input children (a string renders as B16 Markdown; elements as given), variant ('filled' | 'ghost'), name and
 *   metadata (slots aligned with the bubble text), group ('first' | 'middle' | 'last'), width ('fill'); tone
 *   ('neutral' | 'accent' | 'sender') and hasTail (library additions, gap wave 2); id/isHidden on the bubble column
 * @output name above, the bubble (sender fill, chat radius, density padding, reduced sender-side corners in a group),
 *   metadata below; capped at max(80%, 280 dp) of the message column unless width="fill"
 * @position inside a ChatMessage (reads its sender and density); standalone it styles as an assistant bubble
 * RN/system control: none fits (no system message bubble); a `View` painted from tokens. Text content is B16 Markdown,
 *   so links open through useOpenURL and rejected hrefs (isAcceptedHref) draw as words; the newest assistant bubble
 *   passes the list's `isStreaming` to Markdown, which fades in only new blocks.
 * Tone and tail: `accent` (or `sender` on a user message) paints `color.accent` with `onAccent` words;
 *   `hasTail` draws a triangle in the fill at the bottom sender-side corner (logical edges, so it follows RTL), outside
 *   the bubble, whose corner there goes square to meet it.
 * Accessibility: no element of its own; the content's text and links are read in order, then the metadata.
 * Composition: ChatMessageContext (sender, density, width cap), ChatListContext + ChatRowContext (streaming), and
 *   SurroundingText (the bubble foreground for Markdown prose and Text/Icon children with `inherit`).
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {SurroundingText} from '../internal/surroundingText';
import {Markdown} from '../Markdown/Markdown';
import type {ChatMessageBubbleCoreProps} from './ChatMessageBubble.contract';
import {useChatMessageBubbleStyles} from './ChatMessageBubble.styles';
import {
  isRenderable,
  useChatList,
  useChatMessage,
  useChatRow,
} from './internal/context';
import {SlotText} from './internal/slotText';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type ChatMessageBubbleProps = ChatMessageBubbleCoreProps & RNBaseProps;

export function ChatMessageBubble({
  children,
  variant = 'filled',
  name,
  metadata,
  group,
  width,
  tone = 'neutral',
  hasTail = false,
  ...base
}: ChatMessageBubbleProps): React.JSX.Element {
  useInspectable('ChatMessageBubble', base, variant);
  const s = useChatMessageBubbleStyles();
  const message = useChatMessage();
  const list = useChatList();
  const row = useChatRow();
  const sender = message?.sender ?? 'assistant';
  const density = message?.density ?? list?.density ?? 'balanced';
  const isFill = width === 'fill';
  const isStreaming =
    list?.isStreaming === true &&
    row?.isLatest === true &&
    sender === 'assistant';
  const align =
    sender === 'user'
      ? s.alignEnd
      : sender === 'system'
        ? s.alignCenter
        : s.alignStart;
  const corners =
    group === undefined
      ? null
      : sender === 'user'
        ? s.groupEnd[group]
        : s.groupStart[group];
  const isAccent =
    variant !== 'ghost' &&
    (tone === 'accent' || (tone === 'sender' && sender === 'user'));
  const tail =
    hasTail && variant !== 'ghost' && sender !== 'system'
      ? sender === 'user'
        ? 'end'
        : 'start'
      : null;
  const words = isAccent ? s.accentWords : s.words;
  const cap = isFill
    ? s.fill
    : message?.bubbleMaxWidth != null
      ? {maxWidth: message.bubbleMaxWidth}
      : message === null
        ? s.standalone
        : null;
  const content =
    typeof children === 'string' ? (
      <Markdown isStreaming={isStreaming}>{children}</Markdown>
    ) : typeof children === 'number' ? (
      <Markdown>{String(children)}</Markdown>
    ) : (
      children
    );
  const baseProps = baseTargetProps(base);
  const bubble = (
    <View
      style={[
        s.bubble,
        density === 'compact' && s.bubbleCompact,
        isFill && s.bubbleFill,
        variant === 'ghost' ? s.ghost : isAccent ? s.accent : s.filled,
        s.pad[density],
        variant === 'ghost' && s.ghostPad,
        corners,
        tail !== null && s.tailCorner[tail],
      ]}>
      <SurroundingText color={words.color} textStyle={words}>
        {content}
      </SurroundingText>
    </View>
  );
  return (
    <View {...baseProps} style={[s.column, align, cap, baseProps.style]}>
      {isRenderable(name) ? (
        <View style={s.inlinePad[density]}>
          <SlotText node={name} style={s.name} ramp="supporting" />
        </View>
      ) : null}
      {tail === null ? (
        bubble
      ) : (
        // The tail sits outside the bubble (which clips its content), at the bottom sender-side corner.
        <View style={[s.tailHost, isFill && s.bubbleFill]}>
          {bubble}
          <View
            pointerEvents="none"
            style={[
              s.tail[tail],
              isAccent ? s.tailAccent[tail] : s.tailNeutral[tail],
            ]}
            {...(base.id !== undefined ? {testID: `${base.id}-tail`} : null)}
          />
        </View>
      )}
      {isRenderable(metadata) ? (
        <View style={s.inlinePad[density]}>
          <SlotText node={metadata} style={s.meta} ramp="supporting" />
        </View>
      ) : null}
    </View>
  );
}

ChatMessageBubble.astryxPart = 'ChatMessageBubble';
