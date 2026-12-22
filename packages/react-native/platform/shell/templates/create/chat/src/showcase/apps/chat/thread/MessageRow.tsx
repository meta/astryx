// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Animated, Platform, View} from 'react-native';
import type {AccessibilityActionEvent} from 'react-native';
import {
  ChatMessage,
  ChatMessageBubble,
  ChatMessageMetadata,
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuGroup,
  ContextMenuItem,
  Icon,
  Text,
  VisuallyHidden,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {Pressable, usePressFeedback} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {ReactionBadge} from '../_standins/ReactionBadge';
import {ToneAvatar} from '../_standins/ToneAvatar';
import {ME_ID} from '../data';
import type {Message, Person} from '../data';
import {REACTIONS, reactionLabel, STRINGS} from '../strings';
import {BUBBLE_MAX_WIDTH} from '../styles';
import {timeWords} from '../time';
import {useReplySwipe, useReveal, useRevealStyles} from './gestures';
import {hasTail} from './rows';
import type {BubbleGroup} from './rows';

export interface RowModel {
  readonly message: Message;
  readonly sender: Person | undefined;
  readonly isMine: boolean;
  readonly group: BubbleGroup | undefined;
  /** First bubble of an incoming run in a group chat: the sender's name shows above it. */
  readonly isNameShown: boolean;
  /** Group chat, incoming: the gutter holds the avatar (last of the run) or keeps its width. */
  readonly gutter: 'avatar' | 'space' | 'none';
  /** A new run starts here (more space above). */
  readonly isRunStart: boolean;
  /** The newest message of yours: its delivery state shows under it. */
  readonly isReceiptShown: boolean;
  readonly replyTo: {readonly name: string; readonly text: string} | undefined;
}

export interface MessageRowProps {
  readonly model: RowModel;
  onReply(message: Message): void;
  onReact(message: Message, emoji: string): void;
  onDelete(message: Message): void;
}

const useStyles = createStyles(a => {
  const {space, color, size} = a.tokens;
  return {
    frame: {position: 'relative'},
    runStart: {paddingTop: space.s2},
    reacted: {paddingTop: space.s4},
    lane: {alignSelf: 'stretch'},
    laneEnd: {alignItems: 'flex-end'},
    laneStart: {alignItems: 'flex-start'},
    stack: {position: 'relative', maxWidth: BUBBLE_MAX_WIDTH},
    // M3: your bubble's tail is drawn space.s2 outside the bubble (the library's ChatMessageBubble), so on a list padded
    // space.s3 it ended 4 pt from the screen edge. The stack keeps the tail's width plus what brings the tail out to the
    // page's space.s4 gutter, as layout (a margin), never by narrowing the words.
    stackMine: {marginEnd: space.s2 + space.s4 - space.s3},
    glyph: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      justifyContent: 'center',
    },
    time: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      end: 0,
      justifyContent: 'center',
      alignItems: 'flex-end',
    },
    replyContext: {paddingBottom: space.s0_5, maxWidth: BUBBLE_MAX_WIDTH},
    replyLine: {
      borderStartWidth: size.borderWidth * 2,
      borderStartColor: color.borderEmphasized,
      paddingStart: space.s2,
    },
    gutter: {width: size.elementSm},
    media: {width: size.elementLg * 6, maxWidth: '100%'},
  };
});

const MENU_HOLD_MS = 500;
const noop = () => undefined;

/**
 * The bubble's context-menu rows, all describable as data (so iOS presents them as a UIMenu with the system preview):
 * the reactions as one inline group of checkable rows (your current one checked; choosing it again takes it back),
 * then Reply, then Delete — destructive and last (HIG › Context menus, R10). Each row closes the menu.
 */
export function messageMenuRows({
  mine,
  onReact,
  onReply,
  onDelete,
}: {
  mine: string | undefined;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onDelete: () => void;
}): React.JSX.Element {
  return (
    <>
      <ContextMenuGroup title={STRINGS.react}>
        {REACTIONS.map(reaction => (
          <ContextMenuCheckboxItem
            key={reaction.emoji}
            label={`${reaction.emoji} ${reaction.label}`}
            value={mine === reaction.emoji}
            hasCloseOnSelect
            onChange={() => onReact(reaction.emoji)}
          />
        ))}
      </ContextMenuGroup>
      <ContextMenuItem label={STRINGS.reply} icon="reply" onClick={onReply} />
      <ContextMenuItem
        label={STRINGS.deleteMessage}
        icon="trash"
        variant="destructive"
        onClick={onDelete}
      />
    </>
  );
}

export const MessageRow = React.memo(function MessageRowView({
  model,
  onReply,
  onReact,
  onDelete,
}: MessageRowProps): React.JSX.Element {
  const s = useStyles();
  const {message, sender, isMine, group} = model;
  const reveal = useReveal();
  const revealStyles = useRevealStyles();
  const [isTimeShown, setTimeShown] = React.useState(false);
  const swipe = useReplySwipe(() => onReply(message));
  const Frame = swipe.Frame;
  const feedback = usePressFeedback(0);
  const time = timeWords(message.sentAt);
  const senderName = isMine ? STRINGS.you : (sender?.name ?? '');
  const mine = message.reactions.find(reaction => reaction.by === ME_ID)?.emoji;
  const reactionWords = message.reactions.map(reaction =>
    formatMessage(STRINGS.reactionLabel, {
      label: reactionLabel(reaction.emoji),
      who: reaction.by === ME_ID ? STRINGS.you : (sender?.name ?? ''),
    }),
  );
  const label = [
    message.kind === 'image'
      ? `${STRINGS.photoPreview}, ${time}`
      : `${message.text ?? ''}, ${time}`,
    reactionWords.length
      ? formatMessage(STRINGS.reactionsLabel, {list: reactionWords.join(', ')})
      : null,
  ]
    .filter(Boolean)
    .join('. ');

  const actions = React.useMemo(
    () => [
      {name: 'reply', label: STRINGS.reply},
      ...REACTIONS.map(reaction => ({
        name: `react-${reaction.emoji}`,
        label: reaction.label,
      })),
      {name: 'delete', label: STRINGS.deleteMessage},
    ],
    [],
  );
  const onAction = (event: AccessibilityActionEvent) => {
    const name = event.nativeEvent.actionName;
    if (name === 'reply') {
      onReply(message);
    } else if (name === 'delete') {
      onDelete(message);
    } else if (name.startsWith('react-')) {
      onReact(message, name.slice('react-'.length));
    }
  };

  // A photo is the picture itself, clipped to the bubble radius (no fill, no tail), as Messages draws it.
  const bubble =
    message.kind === 'image' ? (
      <View style={s.media} testID={`messages-bubble-${message.id}`}>
        <PlaceholderArt
          seed={`messages-${message.artSeed ?? 0}`}
          ratio={4 / 5}
          radius="container"
        />
      </View>
    ) : (
      <ChatMessageBubble
        tone="sender"
        hasTail={hasTail(group)}
        {...(group ? {group} : null)}
        id={`messages-bubble-${message.id}`}>
        {message.text ?? ''}
      </ChatMessageBubble>
    );
  // Android: a tap shows the time; a long press opens the menu and never also counts as a tap.
  const pressable =
    reveal?.isDragEnabled === false || Platform.OS === 'android' ? (
      <Pressable
        onPress={() => setTimeShown(shown => !shown)}
        onLongPress={noop}
        delayLongPress={MENU_HOLD_MS}
        accessible={false}
        android_ripple={feedback.androidRipple}>
        {bubble}
      </Pressable>
    ) : (
      bubble
    );

  const receipt =
    model.isReceiptShown && message.status ? (
      <ChatMessageMetadata
        status={message.status}
        {...(message.status === 'read' && message.readAt
          ? {timestamp: timeWords(message.readAt)}
          : null)}
      />
    ) : isTimeShown ? (
      <ChatMessageMetadata timestamp={time} />
    ) : undefined;

  const avatar =
    model.gutter === 'avatar' && sender ? (
      <ToneAvatar person={sender} size="sm" />
    ) : model.gutter === 'space' ? (
      <View style={s.gutter} />
    ) : undefined;
  const name =
    model.isNameShown && sender ? (
      sender.name
    ) : (
      <VisuallyHidden>{senderName}</VisuallyHidden>
    );
  const glyphStyle = {
    opacity: swipe.progress,
    transform: [
      {
        scale: swipe.progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0.6, 1],
        }),
      },
    ],
  };

  return (
    <View
      style={[
        s.frame,
        model.isRunStart && s.runStart,
        message.reactions.length > 0 && s.reacted,
      ]}
      testID={`messages-row-${message.id}`}>
      <Animated.View style={revealStyles?.row}>
        <ChatMessage
          sender={isMine ? 'user' : 'assistant'}
          avatar={avatar}
          name={name}
          metadata={receipt}>
          {model.replyTo ? (
            <View style={[s.lane, isMine ? s.laneEnd : s.laneStart]}>
              <View style={[s.replyContext, isMine && s.stackMine]}>
                <View style={s.replyLine}>
                  <Text type="supporting" color="secondary" maxLines={2}>
                    {`${model.replyTo.name}: ${model.replyTo.text}`}
                  </Text>
                </View>
              </View>
            </View>
          ) : null}
          <View style={[s.lane, isMine ? s.laneEnd : s.laneStart]}>
            <View
              style={[s.stack, isMine && s.stackMine]}
              testID={`messages-stack-${message.id}`}>
              <Animated.View
                style={[s.glyph, glyphStyle]}
                pointerEvents="none"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants">
                <Icon
                  icon="reply"
                  size="sm"
                  color={swipe.isArmed ? 'accent' : 'secondary'}
                />
              </Animated.View>
              <Frame
                {...swipe.frameProps}
                testID={`messages-swipe-${message.id}`}
                style={{transform: [{translateX: swipe.translate}]}}
                {...(swipe.isNative ? null : swipe.handlers)}>
                {swipe.wrap(
                  <>
                    <ContextMenu
                      presentation="auto"
                      label={STRINGS.messageMenuLabel}
                      id={`messages-menu-${message.id}`}
                      menuContent={messageMenuRows({
                        mine,
                        onReact: emoji => onReact(message, emoji),
                        onReply: () => onReply(message),
                        onDelete: () => onDelete(message),
                      })}>
                      <View
                        accessible
                        accessibilityLabel={label}
                        accessibilityActions={actions}
                        onAccessibilityAction={onAction}
                        testID={`messages-bubble-a11y-${message.id}`}>
                        {pressable}
                      </View>
                    </ContextMenu>
                    <ReactionBadge
                      reactions={message.reactions}
                      isMine={isMine}
                      mineReacted={mine !== undefined}
                    />
                  </>,
                  `messages-swipe-drag-${message.id}`,
                )}
              </Frame>
            </View>
          </View>
        </ChatMessage>
      </Animated.View>
      {revealStyles && reveal ? (
        <Animated.View
          style={[s.time, {width: reveal.column}, revealStyles.time]}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <Text type="supporting" color="secondary">
            {time}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
});
