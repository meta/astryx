// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Conversations: the app's stack root under the native large title "Chat", with the native search bar in the
 * header (live filtering; results grouped Conversations / Messages), a Filters header menu (unread only, unknown
 * senders, transactions, promotions — a native UIMenu with checkmarks on iOS, the same menu in the library's drawn header
 * on Android) and Compose (opens the new-message sheet).
 * Rows are library Items in a SectionList (Pinned first, then the rest newest first): the avatar (stand-in, initials on
 * a tone), the name, a two-line preview ("You: …", "Photo", "Sam is typing…"), the time and an unread count Badge.
 * Swipe actions as iOS Messages: leading Mark as read/unread, trailing Hide alerts and Delete (outermost: a full swipe
 * deletes; the row goes and a Toast offers Undo — it stays until dismissed or until you move on, never time-boxed);
 * the trailing entries carry the library's `bell` and `trash` icons. Pin lives in the long-press menu, as there.
 * Long press opens a context menu (Pin, Hide alerts, Mark as read/unread, Delete — data rows with icons, so iOS shows
 * the system context menu with the row lifted; the library plays the open haptic on the drawn menu) and never also
 * opens the row. The unread count and "Muted" are also spoken through the row's `stateLabel` (the Badge reads a bare
 * number).
 */
import React from 'react';
import {Platform, SectionList, View} from 'react-native';
import {
  AppHeader,
  Badge,
  Button,
  Icon,
  ContextMenu,
  DropdownMenu,
  EmptyState,
  IconButton,
  Item,
  SearchInput,
  Text,
  Toast,
  useAstryx,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {SurroundingText} from '@astryxdesign/react-native';
import type {IconName} from '@astryxdesign/react-native';
import {GroupAvatar, ToneAvatar} from '../_standins/ToneAvatar';
import {conversationTitle, ME_ID, personById} from '../data';
import type {
  Conversation,
  ConversationCategory,
  Message,
  Person,
} from '../data';
import type {ChatScreenProps} from '../nav';
import {lastMessage, sortedConversations, useChat} from '../store';
import type {ChatState} from '../store';
import {STRINGS} from '../strings';
import {useChatStyles} from '../styles';
import {listTimeWords} from '../time';
import {useScreenContentStyle, useScreenScrollProps} from '../../../../nav';
import {FULL_WIDTH_ROW} from '../../../shared/rows';

export interface ConversationFilters {
  readonly unreadOnly: boolean;
  readonly unknown: boolean;
  readonly transactions: boolean;
  readonly promotions: boolean;
}
export const DEFAULT_FILTERS: ConversationFilters = {
  unreadOnly: false,
  unknown: true,
  transactions: true,
  promotions: true,
};

export function passesFilters(
  state: ChatState,
  conversation: Conversation,
  filters: ConversationFilters,
): boolean {
  if (filters.unreadOnly && !(state.unread[conversation.id] ?? 0)) {
    return false;
  }
  const category: ConversationCategory = conversation.category;
  if (category === 'unknown') {
    return filters.unknown;
  }
  if (category === 'transactions') {
    return filters.transactions;
  }
  if (category === 'promotions') {
    return filters.promotions;
  }
  return true;
}

type Row =
  | {
      readonly kind: 'conversation';
      readonly key: string;
      readonly conversation: Conversation;
    }
  | {
      readonly kind: 'message';
      readonly key: string;
      readonly conversation: Conversation;
      readonly message: Message;
    };
type Section = {
  readonly key: string;
  readonly title: string;
  readonly data: Row[];
};

/** The list's sections: Pinned and Messages, or search results (Conversations, Messages) while a query is typed. */
export function conversationSections(
  state: ChatState,
  filters: ConversationFilters,
  query: string,
): Section[] {
  const list = sortedConversations(state).filter(conversation =>
    passesFilters(state, conversation, filters),
  );
  const q = query.trim().toLocaleLowerCase();
  if (q !== '') {
    const byName = list.filter(conversation =>
      conversationTitle(conversation).toLocaleLowerCase().includes(q),
    );
    const hits: Row[] = [];
    for (const conversation of list) {
      const thread = state.threads[conversation.id] ?? [];
      for (let index = thread.length - 1; index >= 0; index -= 1) {
        const message = thread[index]!;
        if (message.text?.toLocaleLowerCase().includes(q)) {
          hits.push({
            kind: 'message',
            key: `hit-${message.id}`,
            conversation,
            message,
          });
        }
      }
    }
    hits.sort((a, b) =>
      b.kind === 'message' && a.kind === 'message'
        ? b.message.sentAt - a.message.sentAt
        : 0,
    );
    const sections: Section[] = [];
    if (byName.length) {
      sections.push({
        key: 'names',
        title: STRINGS.searchConversations,
        data: byName.map(conversation => ({
          kind: 'conversation',
          key: conversation.id,
          conversation,
        })),
      });
    }
    if (hits.length) {
      sections.push({key: 'hits', title: STRINGS.searchMessages, data: hits});
    }
    return sections;
  }
  const pinned = list.filter(conversation => conversation.isPinned);
  const rest = list.filter(conversation => !conversation.isPinned);
  const sections: Section[] = [];
  if (pinned.length) {
    sections.push({
      key: 'pinned',
      title: STRINGS.pinned,
      data: pinned.map(conversation => ({
        kind: 'conversation',
        key: conversation.id,
        conversation,
      })),
    });
  }
  if (rest.length) {
    sections.push({
      key: 'all',
      title: pinned.length ? STRINGS.messages : '',
      data: rest.map(conversation => ({
        kind: 'conversation',
        key: conversation.id,
        conversation,
      })),
    });
  }
  return sections;
}

function members(conversation: Conversation): Person[] {
  return conversation.memberIds
    .map(personById)
    .filter((person): person is Person => person !== undefined);
}

/** The row's second line: who is typing, else the newest message ("You: …" for yours, "Photo" for an image). */
export function previewWords(
  state: ChatState,
  conversation: Conversation,
): string {
  const typing = state.typing[conversation.id] ?? [];
  if (typing.length === 1) {
    return formatMessage(STRINGS.typingPreview, {
      name: personById(typing[0]!)?.name.split(' ')[0] ?? '',
    });
  }
  if (typing.length > 1) {
    return STRINGS.typingPreviewMany;
  }
  const last = lastMessage(state, conversation.id);
  if (!last) {
    return '';
  }
  const text = last.kind === 'image' ? STRINGS.photoPreview : (last.text ?? '');
  return last.senderId === ME_ID
    ? formatMessage(STRINGS.youPrefix, {text})
    : text;
}

/** A swipe entry's icon in the entry's ink (the Item swipe panel draws `icon` above the words as given). */
function SwipeIcon({
  icon,
  variant,
}: {
  icon: IconName;
  variant: 'accent' | 'neutral' | 'destructive';
}): React.JSX.Element {
  const a = useAstryx();
  const c = a.tokens.color;
  return (
    <SurroundingText
      color={
        variant === 'destructive'
          ? c.onError
          : variant === 'accent'
            ? c.onAccent
            : c.textPrimary
      }>
      <Icon icon={icon} size="sm" color="inherit" />
    </SurroundingText>
  );
}

interface RowProps {
  readonly conversation: Conversation;
  readonly preview: string;
  readonly time: string;
  readonly unread: number;
  readonly message?: Message;
  onOpen(conversation: Conversation): void;
  onPin(conversation: Conversation): void;
  onMute(conversation: Conversation): void;
  onToggleRead(conversation: Conversation, unread: number): void;
  onDelete(conversation: Conversation): void;
}

export const ConversationRow = React.memo(function ConversationRowView({
  conversation,
  preview,
  time,
  unread,
  message,
  onOpen,
  onPin,
  onMute,
  onToggleRead,
  onDelete,
}: RowProps): React.JSX.Element {
  const s = useChatStyles();
  const title = conversationTitle(conversation);
  const people = members(conversation);
  // A long press opens the context menu; the release that ends it must not also open the conversation (HIG).
  const menuOpened = React.useRef(false);
  const open = () => {
    if (menuOpened.current) {
      menuOpened.current = false;
      return;
    }
    onOpen(conversation);
  };
  const avatar = conversation.isGroup ? (
    <GroupAvatar people={people} size="lg" />
  ) : people[0] ? (
    <ToneAvatar person={people[0]} size="lg" isStatusShown />
  ) : null;
  const pin = {
    id: 'pin',
    label: conversation.isPinned ? STRINGS.unpin : STRINGS.pin,
    variant: 'accent' as const,
    onActivate: () => onPin(conversation),
  };
  const read = {
    id: 'read',
    label: unread ? STRINGS.markRead : STRINGS.markUnread,
    variant: 'accent' as const,
    onActivate: () => onToggleRead(conversation, unread),
  };
  const mute = {
    id: 'mute',
    label: conversation.isMuted ? STRINGS.unmute : STRINGS.mute,
    variant: 'neutral' as const,
    icon: <SwipeIcon icon="bell" variant="neutral" />,
    onActivate: () => onMute(conversation),
  };
  const remove = {
    id: 'delete',
    label: STRINGS.delete,
    variant: 'destructive' as const,
    hasRemoval: true,
    icon: <SwipeIcon icon="trash" variant="destructive" />,
    onActivate: () => onDelete(conversation),
  };
  const stateLabel = [
    unread > 0
      ? formatMessage(STRINGS.unreadCount, {count: String(unread)})
      : null,
    conversation.isMuted ? STRINGS.muted : null,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <ContextMenu
      label={STRINGS.rowMenuLabel}
      id={`messages-row-menu-${conversation.id}`}
      onOpenChange={isOpen => {
        // The library plays the open haptic (drawn menu) or the system does (UIMenu); the app adds none (R37).
        if (isOpen) {
          menuOpened.current = true;
        } else {
          setTimeout(() => (menuOpened.current = false), 0);
        }
      }}
      items={[
        {label: pin.label, icon: 'pin', onClick: pin.onActivate},
        {label: mute.label, icon: 'bell', onClick: mute.onActivate},
        {
          label: read.label,
          ...(unread ? {icon: 'checkDouble' as const} : null),
          onClick: read.onActivate,
        },
        {type: 'divider'},
        {
          label: STRINGS.delete,
          icon: 'trash',
          variant: 'destructive',
          onClick: remove.onActivate,
        },
      ]}>
      <View style={s.rowClip}>
        <Item
          {...FULL_WIDTH_ROW}
          id={
            message
              ? `messages-hit-${message.id}`
              : `messages-conversation-${conversation.id}`
          }
          label={title}
          description={preview}
          descriptionLines={2}
          align="start"
          startContent={avatar}
          endContent={
            <View style={s.rowEnd}>
              {/* The time sits on the name's baseline (Messages, Material lists): a hidden zero-width body-text strut
                  gives this line the name line's baseline, and the smaller time aligns to it. */}
              <View
                style={s.rowEndTime}
                testID={`messages-row-time-${conversation.id}`}>
                <View
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants">
                  <Text type="body">{'\u200B'}</Text>
                </View>
                <Text type="supporting" color="secondary">
                  {conversation.isMuted ? `${time} · ${STRINGS.muted}` : time}
                </Text>
              </View>
              {unread > 0 ? (
                <Badge label={String(unread)} variant="info" />
              ) : null}
            </View>
          }
          onClick={open}
          {...(stateLabel ? {stateLabel} : null)}
          {...(message
            ? null
            : {swipeActions: {leading: [read], trailing: [mute, remove]}})}
        />
      </View>
    </ContextMenu>
  );
});

/** Bar items given in iOS order (leading → trailing), reversed on Android. */
function inPlatformOrder(items: React.ReactElement[]): React.ReactElement[] {
  return Platform.OS === 'ios' ? items : [...items].reverse();
}

export function ConversationsScreen({
  navigation,
}: ChatScreenProps<'Conversations'>): React.JSX.Element {
  const s = useChatStyles();
  const {state, actions} = useChat();
  const scroll = useScreenScrollProps();
  const listStyle = useScreenContentStyle(s.listContent);
  const [query, setQuery] = React.useState('');
  const [filters, setFilters] =
    React.useState<ConversationFilters>(DEFAULT_FILTERS);
  const [now] = React.useState(() => actions.now());
  const sections = React.useMemo(
    () => conversationSections(state, filters, query),
    [state, filters, query],
  );

  const compose = React.useCallback(
    () => navigation.navigate('NewMessage'),
    [navigation],
  );
  const set = (patch: Partial<ConversationFilters>) =>
    setFilters(current => ({...current, ...patch}));
  const isFiltered =
    filters.unreadOnly ||
    !filters.unknown ||
    !filters.transactions ||
    !filters.promotions;
  const toggle = (key: keyof ConversationFilters) =>
    set({[key]: !filters[key]});
  // The screen's AppHeader declares the bar (Filters is a menu on a bar item, beyond the composed header's buttons): the
  // large title, the search field (the list filters in place, undimmed, as Messages' search page on iOS 26; Cancel and an
  // emptied field restore the full list) and, leading → trailing, iOS: Compose, then Filters at the trailing edge;
  // Android: Filters, then Compose (Material's order, the primary action at the trailing edge).
  const header = (
    <AppHeader
      id="messages-conversations-header"
      title={STRINGS.title}
      titleDisplayMode="large"
      search={
        <SearchInput
          label={STRINGS.searchPlaceholder}
          placeholder={STRINGS.searchPlaceholder}
          value={query}
          onChange={setQuery}
          onCancel={() => setQuery('')}
        />
      }
      endContent={inPlatformOrder([
        <IconButton
          key="compose"
          id="messages-compose"
          icon="compose"
          label={STRINGS.compose}
          onClick={compose}
        />,
        <DropdownMenu
          key="filters"
          id="messages-filters"
          title={STRINGS.filters}
          items={[
            {
              id: 'unreadOnly',
              label: STRINGS.filterUnread,
              isChecked: filters.unreadOnly,
              onClick: () => toggle('unreadOnly'),
            },
            {
              id: 'unknown',
              label: STRINGS.filterUnknown,
              isChecked: filters.unknown,
              onClick: () => toggle('unknown'),
            },
            {
              id: 'transactions',
              label: STRINGS.filterTransactions,
              isChecked: filters.transactions,
              onClick: () => toggle('transactions'),
            },
            {
              id: 'promotions',
              label: STRINGS.filterPromotions,
              isChecked: filters.promotions,
              onClick: () => toggle('promotions'),
            },
          ]}
          // The theme's own glyph (an SF Symbol where the glyph has one), tinted by the bar.
          renderTrigger={trigger => (
            <IconButton
              icon="funnel"
              label={STRINGS.filters}
              accessibilityLabel={formatMessage(STRINGS.filtersLabel, {
                summary: isFiltered ? STRINGS.filtersCustom : STRINGS.filterAll,
              })}
              onClick={trigger.onClick}
            />
          )}
        />,
      ])}
    />
  );

  const onOpen = React.useCallback(
    (conversation: Conversation) => {
      actions.forgetRemoved();
      navigation.navigate('Thread', {id: conversation.id});
    },
    [navigation, actions],
  );
  const onPin = React.useCallback(
    (conversation: Conversation) => actions.togglePin(conversation.id),
    [actions],
  );
  const onMute = React.useCallback(
    (conversation: Conversation) => actions.toggleMute(conversation.id),
    [actions],
  );
  const onToggleRead = React.useCallback(
    (conversation: Conversation, unread: number) =>
      unread
        ? actions.markRead(conversation.id)
        : actions.markUnread(conversation.id),
    [actions],
  );
  const onDelete = React.useCallback(
    (conversation: Conversation) => actions.remove(conversation.id),
    [actions],
  );

  const empty =
    query.trim() !== '' ? (
      <EmptyState
        icon="search"
        title={STRINGS.noResultsTitle}
        description={formatMessage(STRINGS.noResultsBody, {
          query: query.trim(),
        })}
      />
    ) : (
      <EmptyState
        title={STRINGS.emptyFilterTitle}
        description={STRINGS.emptyFilterBody}
        actions={
          <Button
            label={STRINGS.clearFilters}
            variant="secondary"
            onClick={() => setFilters(DEFAULT_FILTERS)}
          />
        }
      />
    );

  return (
    <View style={s.screen} testID="messages-conversations" collapsable={false}>
      <SectionList
        testID="messages-conversation-list"
        sections={sections}
        keyExtractor={row => row.key}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        {...scroll}
        contentContainerStyle={listStyle}
        renderSectionHeader={({section}: {section: Section}) =>
          section.title ? (
            <View style={s.sectionLabel}>
              <Text type="supporting" color="secondary" weight="semibold">
                {section.title}
              </Text>
            </View>
          ) : null
        }
        renderItem={({item}) => {
          const conversation = item.conversation;
          const message =
            item.kind === 'message'
              ? item.message
              : lastMessage(state, conversation.id);
          return (
            <ConversationRow
              conversation={conversation}
              preview={
                item.kind === 'message'
                  ? (item.message.text ?? '')
                  : previewWords(state, conversation)
              }
              time={message ? listTimeWords(message.sentAt, now) : ''}
              unread={
                item.kind === 'message'
                  ? 0
                  : (state.unread[conversation.id] ?? 0)
              }
              {...(item.kind === 'message' ? {message: item.message} : null)}
              onOpen={onOpen}
              onPin={onPin}
              onMute={onMute}
              onToggleRead={onToggleRead}
              onDelete={onDelete}
            />
          );
        }}
        ListEmptyComponent={<View style={s.emptyWrap}>{empty}</View>}
      />
      {state.removed ? (
        <Toast
          key={state.removed.conversation.id}
          uniqueID="messages-deleted"
          isAutoHide={false}
          body={STRINGS.deleted}
          endContent={
            <Button
              label={STRINGS.undo}
              variant="secondary"
              size="sm"
              onClick={actions.undoRemove}
              id="messages-undo"
            />
          }
          onDismiss={actions.forgetRemoved}
        />
      ) : null}
      {header}
    </View>
  );
}
