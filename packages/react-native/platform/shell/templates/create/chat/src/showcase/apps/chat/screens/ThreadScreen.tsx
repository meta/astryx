// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Platform, useWindowDimensions, View} from 'react-native';
import {
  AppHeader,
  ChatLayout,
  ChatMessageList,
  ChatSystemMessage,
  DropdownMenu,
  EmptyState,
  IconButton,
  InsetsProvider,
  useAstryx,
  useChromeInsets,
  useInsets,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {GroupAvatar, ToneAvatar} from '../_standins/ToneAvatar';
import {TypingIndicator} from '../_standins/TypingIndicator';
import {UnreadDivider} from '../_standins/UnreadDivider';
import {conversationTitle, personById} from '../data';
import type {Conversation, Message, Person} from '../data';
import type {ChatScreenProps} from '../nav';
import {useChat} from '../store';
import {STRINGS} from '../strings';
import {useChatStyles} from '../styles';
import {AttachmentSheet} from '../thread/AttachmentSheet';
import {TimestampDragFrame} from '../thread/gestures';
import {MessageRow} from '../thread/MessageRow';
import {buildThreadRows} from '../thread/rows';
import {ThreadComposer} from '../thread/ThreadComposer';
import {chatScreenOptions, inlineTitleOptions} from '../../../../nav';
import {TitleCapsule} from '../../../shared/TitleCapsule';
import {transcriptScrollComponent} from '../../../shared/transcriptScroll';

/** Where iOS 26.2 Messages rests its composer with the keyboard hidden: 28 pt above the screen's bottom edge. */
const MESSAGES_REST = 28;
/** iOS 26.2 Messages' composer side inset with the keyboard hidden (16 pt, `dockInset`, while it is up); the library switches it in the dock's keyboard commit. */
const MESSAGES_SIDE_REST = 28;

const NO_MESSAGES: readonly Message[] = [];
/** A bar side item (the back button, the trailing item) and its margin, for the title capsule's width bound. */
const BAR_SIDE_ITEM = 44;
const BAR_SIDE_MARGIN = 16;

function membersOf(conversation: Conversation): Person[] {
  return conversation.memberIds
    .map(personById)
    .filter((person): person is Person => person !== undefined);
}

/**
 * The header title: the person (or group) as a picture and the name in a bar title capsule (TitleCapsule), a button to the
 * details. iOS draws it on glass in the bar (Messages' contact capsule, so the name keeps its own backing whatever the
 * transcript scrolls under the bar, even dark bubbles with the keyboard up); Android, Material's title words with the
 * picture. The capsule caps the name at the bar title's size and truncates it, never the picture.
 */
export function ThreadTitle({
  conversation,
  onPress,
}: {
  conversation: Conversation;
  onPress: () => void;
}): React.JSX.Element {
  const members = membersOf(conversation);
  const title = conversationTitle(conversation);
  const picture = conversation.isGroup ? (
    <GroupAvatar people={members} size="xs" />
  ) : members[0] ? (
    <ToneAvatar person={members[0]} size="xs" />
  ) : undefined;
  const label = formatMessage(STRINGS.titleLabel, {name: title});
  // The router's header slot is fit-content (no width of its own), so the capsule gets its bound here: the bar's width
  // less the back button and the trailing item with their margins on each side; a long name truncates, the picture stays.
  const {width} = useWindowDimensions();
  return (
    <View
      style={{
        maxWidth: Math.max(0, width - 2 * (BAR_SIDE_ITEM + BAR_SIDE_MARGIN)),
      }}>
      <TitleCapsule
        id="messages-thread-title"
        label={title}
        {...(picture !== undefined ? {leading: picture} : null)}
        accessibilityLabel={
          conversation.isGroup
            ? `${label}, ${formatMessage(STRINGS.memberCount, {count: String(members.length + 1)})}`
            : label
        }
        accessibilityHint={STRINGS.detailsHint}
        onPress={onPress}
      />
    </View>
  );
}

/** The header title as a render function made outside any component. */
function threadTitleHeader(
  conversation: Conversation,
  onPress: () => void,
): () => React.JSX.Element {
  return () => <ThreadTitle conversation={conversation} onPress={onPress} />;
}

/**
 * Android's header, the screen's AppHeader (the bar carries a subtitle and a menu on a bar item, beyond the composed
 * header): the conversation's name, a group's member count as the subtitle, and Details in the overflow menu (Material:
 * secondary actions sit in the overflow; the icon alone, its words are its name, so the person's name keeps the title's
 * room, QA-A-6).
 */
function ThreadHeader({
  conversation,
  onDetails,
}: {
  conversation: Conversation;
  onDetails: () => void;
}): React.JSX.Element {
  return (
    <AppHeader
      id="messages-thread-header"
      title={conversationTitle(conversation)}
      {...(conversation.isGroup
        ? {
            subtitle: formatMessage(STRINGS.memberCount, {
              count: String(membersOf(conversation).length + 1),
            }),
          }
        : null)}
      endContent={
        <DropdownMenu
          id="messages-thread-more"
          items={[
            {id: 'messages-details', label: STRINGS.info, onClick: onDetails},
          ]}
          renderTrigger={trigger => (
            <IconButton
              icon="moreVertical"
              label={STRINGS.more}
              onClick={trigger.onClick}
            />
          )}
        />
      }
    />
  );
}

export function ThreadScreen({
  route,
  navigation,
}: ChatScreenProps<'Thread'>): React.JSX.Element {
  const a = useAstryx();
  const s = useChatStyles();
  // iOS 26.2 Messages rests its capsule 28 pt above the screen's bottom with the keyboard hidden, inside the home
  // indicator's strip: the thread hands its layout a bottom inset that puts the compact dock's content there. Android
  // keeps the window's inset (its gesture bar needs the room).
  const windowInsets = useInsets();
  const chromeInsets = useChromeInsets();
  const restSpace = a.tokens.space.s2;
  const layoutInsets = React.useMemo(
    () =>
      Platform.OS === 'ios'
        ? {
            ...windowInsets,
            bottom: Math.min(windowInsets.bottom, MESSAGES_REST - restSpace),
          }
        : windowInsets,
    [windowInsets, restSpace],
  );
  const {state, actions} = useChat();
  const id = route.params.id;
  const conversation = state.conversations.find(item => item.id === id);
  const messages = state.threads[id] ?? NO_MESSAGES;
  const [unreadAtOpen] = React.useState(() => state.unread[id] ?? 0);
  const [now] = React.useState(() => actions.now());
  const [draft, setDraft] = React.useState('');
  const [replyTo, setReplyTo] = React.useState<Message | null>(null);
  const [attachments, setAttachments] = React.useState<number[]>([]);
  const [isSheetOpen, setSheetOpen] = React.useState(false);

  // The open thread is the active one: arrivals stay read; leaving (back, or the details pushed over it) ends that.
  React.useEffect(() => {
    actions.setActive(id);
    const offFocus = navigation.addListener('focus', () =>
      actions.setActive(id),
    );
    const offBlur = navigation.addListener('blur', () =>
      actions.setActive(null),
    );
    return () => {
      offFocus();
      offBlur();
      actions.setActive(null);
    };
  }, [actions, id, navigation]);

  const openDetails = React.useCallback(
    () => navigation.navigate('Details', {id}),
    [navigation, id],
  );
  React.useLayoutEffect(() => {
    if (!conversation) {
      return;
    }
    navigation.setOptions({
      // iOS: the title capsule (picture and name) in the system bar's title slot, opening the details (an info button
      // never navigates, HIG), with no large title; Android: ThreadHeader (the title, a group's member count under it,
      // Details in the overflow menu).
      ...(Platform.OS === 'ios'
        ? {
            ...inlineTitleOptions(conversationTitle(conversation)),
            headerTitle: threadTitleHeader(conversation, openDetails),
          }
        : null),
      // The navigation tier's chat header, as Messages: the system bar over the transcript, the soft edge under it.
      ...chatScreenOptions(a),
      headerBackButtonDisplayMode: 'minimal',
    });
  }, [navigation, conversation, a, openDetails]);

  const rows = React.useMemo(
    () =>
      conversation
        ? buildThreadRows(messages, conversation, now, unreadAtOpen)
        : [],
    [messages, conversation, now, unreadAtOpen],
  );
  const onReply = React.useCallback(
    (message: Message) => setReplyTo(message),
    [],
  );
  const onReact = React.useCallback(
    (message: Message, emoji: string) => actions.react(id, message.id, emoji),
    [actions, id],
  );
  const onDelete = React.useCallback(
    (message: Message) => actions.deleteMessage(id, message.id),
    [actions, id],
  );
  // The composer's Return hands over the text it submits: the newest draft, even when the Return runs before the last
  // keystroke's render (the library's submit reads its latest value). The Send button calls this with no text (its press
  // event at most), after the render, so the rendered draft is current there.
  const send = (submitted?: unknown) => {
    const text = typeof submitted === 'string' ? submitted : draft;
    if (text.trim() === '' && attachments.length === 0) {
      return;
    }
    actions.send(id, {
      text,
      artSeeds: attachments,
      ...(replyTo ? {replyToId: replyTo.id} : null),
    });
    setDraft('');
    setAttachments([]);
    setReplyTo(null);
  };

  if (!conversation) {
    return (
      <View style={s.screen} testID="messages-thread-missing">
        <EmptyState title={STRINGS.emptyFilterTitle} />
      </View>
    );
  }
  const typing = (state.typing[id] ?? [])
    .map(personById)
    .filter((person): person is Person => person !== undefined);
  const replyQuote = replyTo
    ? {
        name:
          replyTo.senderId === 'me'
            ? STRINGS.you
            : (personById(replyTo.senderId)?.name ?? ''),
        text:
          replyTo.kind === 'image'
            ? STRINGS.photoPreview
            : (replyTo.text ?? ''),
      }
    : null;

  return (
    <View style={s.screen} testID="messages-thread">
      {Platform.OS === 'ios' ? null : (
        <ThreadHeader conversation={conversation} onDetails={openDetails} />
      )}
      <InsetsProvider insets={layoutInsets} chrome={chromeInsets}>
        <ChatLayout
          density="compact"
          dockInset={16}
          {...(Platform.OS === 'ios'
            ? {restingDockInset: MESSAGES_SIDE_REST}
            : null)}
          keyboardGap={Platform.OS === 'ios' ? 8 : 0}
          composer={
            <ThreadComposer
              value={draft}
              onChange={setDraft}
              replyTo={replyQuote}
              onCancelReply={() => setReplyTo(null)}
              attachments={attachments}
              onRemoveAttachment={seed =>
                setAttachments(current => current.filter(item => item !== seed))
              }
              onAttach={() => setSheetOpen(true)}
              onSend={send}
            />
          }>
          <View style={s.fill} testID="messages-thread-keyboard-frame">
            <TimestampDragFrame testID="messages-thread-frame">
              <ChatMessageList
                density="compact"
                gap={0.5}
                id="messages-list"
                keyboardDismissMode="interactive"
                renderScrollComponent={transcriptScrollComponent}>
                {rows.map(row =>
                  row.kind === 'divider' ? (
                    <ChatSystemMessage key={row.key} variant="divider">
                      {row.label}
                    </ChatSystemMessage>
                  ) : row.kind === 'unread' ? (
                    <UnreadDivider
                      key={row.key}
                      label={
                        row.count === 1
                          ? STRINGS.unreadDividerOne
                          : formatMessage(STRINGS.unreadDivider, {
                              count: String(row.count),
                            })
                      }
                    />
                  ) : (
                    <MessageRow
                      key={row.key}
                      model={row.model}
                      onReply={onReply}
                      onReact={onReact}
                      onDelete={onDelete}
                    />
                  ),
                )}
                {typing.length > 0 ? (
                  <TypingIndicator
                    key="typing"
                    people={typing}
                    isGroup={conversation.isGroup}
                  />
                ) : null}
              </ChatMessageList>
            </TimestampDragFrame>
          </View>
        </ChatLayout>
      </InsetsProvider>
      <AttachmentSheet
        isOpen={isSheetOpen}
        onOpenChange={setSheetOpen}
        onAdd={seeds =>
          setAttachments(current => [
            ...current,
            ...seeds.filter(seed => !current.includes(seed)),
          ])
        }
      />
    </View>
  );
}
