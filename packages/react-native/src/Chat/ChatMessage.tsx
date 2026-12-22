// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatMessage — the sender wrapper of one chat message: avatar, name, body, metadata and alignment (core ChatMessage).
 * @input sender ('user' | 'assistant' | 'system'), children (bubbles, tool calls, images), avatar, name, metadata,
 *   density (inherited from ChatMessageList when unset); id/isHidden on the row
 * @output a row: the avatar on the sender side, then a body column with the name, the children and the metadata;
 *   user messages align to the end, assistant to the start, system to the centre
 * @position a row of ChatMessageList (one FlatList cell)
 * RN/system control: none fits (no system message row); `View`s. The body column measures its width so bubbles can
 *   apply core's max(80%, 280px) cap (RN styles have no max()).
 * Accessibility: the visible name labels the message; without one (on the message or its first bubble) a visually
 *   hidden sender word ("You", "Assistant", "System") is read first, as core labels the message with the translated
 *   sender fallback. Children keep their own elements.
 * Composition: provides ChatMessageContext (sender, density, bubble cap) to ChatMessageBubble/ChatMessageMetadata. In the
 *   newest cell of a ChatMessageList it reports its arrival (sender, words) on mount, for the list's announcement.
 */
import React from 'react';
import {View, type LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {baseTargetProps} from '../internal/base';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import type {ChatMessageCoreProps} from './ChatMessage.contract';
import {useChatMessageStyles} from './ChatMessage.styles';
import {ChatMessageBubble} from './ChatMessageBubble';
import {chatBubbleCap} from './ChatMessageBubble.styles';
import {
  ChatMessageContext,
  isRenderable,
  useChatList,
  useChatRow,
  type ChatMessageValue,
} from './internal/context';
import {SlotText} from './internal/slotText';
import {spokenWords} from './internal/spokenWords';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type ChatMessageProps = ChatMessageCoreProps & RNBaseProps;

function firstBubbleHasName(children: React.ReactNode): boolean {
  const first = React.Children.toArray(children)[0];
  return (
    React.isValidElement<{name?: React.ReactNode}>(first) &&
    first.type === ChatMessageBubble &&
    isRenderable(first.props.name)
  );
}

export function ChatMessage({
  sender,
  children,
  avatar,
  name,
  metadata,
  density,
  ...base
}: ChatMessageProps): React.JSX.Element {
  useInspectable('ChatMessage', base);
  const s = useChatMessageStyles();
  const strings = useStrings();
  const list = useChatList();
  // The newest message reports its arrival once, when it mounts (ChatMessageList decides whether it is new and announced).
  const isLatest = useChatRow()?.isLatest === true;
  const arrival = React.useRef({
    report: list?.reportArrival,
    sender,
    children,
    isLatest,
  });
  arrival.current = {report: list?.reportArrival, sender, children, isLatest};
  React.useEffect(() => {
    const {
      report,
      sender: who,
      children: body,
      isLatest: newest,
    } = arrival.current;
    if (newest) {
      report?.(who, spokenWords(body));
    }
  }, []);
  const resolvedDensity = density ?? list?.density ?? 'balanced';
  const [columnWidth, setColumnWidth] = React.useState<number | null>(null);
  const onLayout = React.useCallback(
    (event: LayoutChangeEvent) =>
      setColumnWidth(event.nativeEvent.layout.width),
    [],
  );
  const value = React.useMemo<ChatMessageValue>(
    // No cap before the column has a width (a zero-wide first layout must not cap the bubble at zero).
    () => ({
      sender,
      density: resolvedDensity,
      bubbleMaxWidth:
        columnWidth === null || columnWidth <= 0
          ? null
          : chatBubbleCap(columnWidth),
    }),
    [sender, resolvedDensity, columnWidth],
  );
  const hasName = isRenderable(name);
  const fallbackName =
    sender === 'user'
      ? strings.chatSenderUser
      : sender === 'assistant'
        ? strings.chatSenderAssistant
        : strings.chatSenderSystem;
  const baseProps = baseTargetProps(base);
  const align =
    sender === 'user'
      ? s.bodyEnd
      : sender === 'system'
        ? s.bodyCenter
        : s.bodyStart;
  return (
    <ChatMessageContext.Provider value={value}>
      <View
        {...baseProps}
        style={[
          s.row,
          s.gap[resolvedDensity],
          sender === 'user' && s.rowUser,
          sender === 'system' && s.rowSystem,
          baseProps.style,
        ]}>
        {isRenderable(avatar) ? <View style={s.avatar}>{avatar}</View> : null}
        <View style={[s.body, align]} onLayout={onLayout}>
          {hasName ? (
            <SlotText node={name} style={s.name} ramp="supporting" />
          ) : firstBubbleHasName(children) ? null : (
            <VisuallyHidden>{fallbackName}</VisuallyHidden>
          )}
          <View style={[s.children[resolvedDensity], align]}>
            <SlotText node={children} style={s.words} ramp="body" />
          </View>
          {isRenderable(metadata) ? (
            <SlotText node={metadata} style={s.meta} ramp="supporting" />
          ) : null}
        </View>
      </View>
    </ChatMessageContext.Provider>
  );
}

ChatMessage.astryxPart = 'ChatMessage';
