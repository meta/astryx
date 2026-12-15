// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * History: your past chats, from the header's History button.
 * - iOS: the library BottomSheet (HIG: iPhone has no side drawer; a sheet holds a secondary list), `tall` with a half
 *   stop (`snapPoints`), opening at the half stop through `detentIndex`; its pinned `header` holds the title row with
 *   Close (a non-gesture way out, R19) and the library SearchInput (search glyph, clear, Cancel while editing, R34);
 *   focusing the field raises the sheet to the full stop (controlled `detentIndex`), as Maps' search does.
 * - Android: the library Drawer from the start edge (Material 3's modal navigation drawer), with DrawerHeader's close
 *   button and the same field and list.
 * Rows are library Items in sections (Pinned, Today, Yesterday, Previous 7 days, Older — from the demo's fixed clock),
 * filtered live by title and words while a query is typed. Swipe actions: leading Pin / Unpin, trailing Delete
 * (outermost and destructive: a full swipe deletes, R24); both are the row's accessibility actions (R25, the library)
 * and its long-press context menu rows (R11): Pin first, Delete last and red (R10). A deleted chat leaves an in-place
 * "Chat deleted · Undo" line at the top of the list (R38: not a time-boxed toast) until the next action.
 */
import React from 'react';
import {Platform, View} from 'react-native';
import {
  BottomSheet,
  Button,
  ContextMenu,
  Drawer,
  DrawerHeader,
  EmptyState,
  Icon,
  IconButton,
  Item,
  Text,
  useAstryx,
} from '@astryxdesign/react-native';
import {SearchInput} from '../../../../sdk-transition/root';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {SurroundingText} from '@astryxdesign/react-native';
import type {IconName} from '@astryxdesign/react-native';
import {historyGroup, SCRIPTS} from '../data';
import type {Conversation, HistoryGroup, Message} from '../data';
import {listedConversations, useAssistant} from '../store';
import type {AssistantState} from '../store';
import {copyText} from '../stream';
import {STRINGS} from '../strings';
import {useAssistantStyles} from '../styles';

const GROUP_ORDER: readonly HistoryGroup[] = [
  'pinned',
  'today',
  'yesterday',
  'previous7',
  'older',
];
const GROUP_TITLES: Record<HistoryGroup, string> = {
  pinned: STRINGS.pinned,
  today: STRINGS.today,
  yesterday: STRINGS.yesterday,
  previous7: STRINGS.previous7,
  older: STRINGS.older,
};

/** The half stop of the iOS sheet, as a fraction of the window (BottomSheet `snapPoints`). */
const HALF_STOP = 0.55;
const FULL = 0;
const HALF = 1;

function messageWords(message: Message): string {
  if (message.role === 'user') {
    return message.text;
  }
  return message.versions
    .map(version => copyText(SCRIPTS[version.script]))
    .join(' ');
}

export interface HistorySection {
  readonly key: string;
  readonly title: string;
  readonly data: readonly Conversation[];
}

/** History's sections: by age (pinned first) with no query; one untitled list of matches (title or words) with one. */
export function historySections(
  state: AssistantState,
  query: string,
): HistorySection[] {
  const list = listedConversations(state);
  const q = query.trim().toLocaleLowerCase();
  if (q !== '') {
    const hits = list.filter(
      conversation =>
        conversation.title.toLocaleLowerCase().includes(q) ||
        conversation.messages.some(message =>
          messageWords(message).toLocaleLowerCase().includes(q),
        ),
    );
    return hits.length ? [{key: 'results', title: '', data: hits}] : [];
  }
  return GROUP_ORDER.map(group => ({
    key: group,
    title: GROUP_TITLES[group],
    data: list.filter(conversation => historyGroup(conversation) === group),
  })).filter(section => section.data.length > 0);
}

function SwipeIcon({
  icon,
  variant,
}: {
  icon: IconName;
  variant: 'accent' | 'destructive';
}): React.JSX.Element {
  const c = useAstryx().tokens.color;
  return (
    <SurroundingText color={variant === 'destructive' ? c.onError : c.onAccent}>
      <Icon icon={icon} size="sm" color="inherit" />
    </SurroundingText>
  );
}

const HistoryRow = React.memo(function HistoryRowView({
  conversation,
  isActive,
  onOpen,
  onPin,
  onDelete,
}: {
  conversation: Conversation;
  isActive: boolean;
  onOpen: (id: string) => void;
  onPin: (id: string) => void;
  onDelete: (id: string) => void;
}): React.JSX.Element {
  const pinLabel = conversation.isPinned ? STRINGS.unpin : STRINGS.pin;
  return (
    <ContextMenu
      id={`assistant-history-menu-${conversation.id}`}
      label={STRINGS.chatMenu}
      items={[
        {label: pinLabel, icon: 'pin', onClick: () => onPin(conversation.id)},
        {type: 'divider'},
        {
          label: STRINGS.delete,
          icon: 'trash',
          variant: 'destructive',
          onClick: () => onDelete(conversation.id),
        },
      ]}>
      <Item
        id={`assistant-history-${conversation.id}`}
        label={conversation.title}
        labelLines={1}
        isSelected={isActive}
        {...(conversation.isPinned
          ? {
              stateLabel: STRINGS.pinnedState,
              endContent: <Icon icon="pin" size="sm" color="secondary" />,
            }
          : null)}
        onClick={() => onOpen(conversation.id)}
        swipeActions={{
          leading: [
            {
              id: 'pin',
              label: pinLabel,
              variant: 'accent',
              icon: <SwipeIcon icon="pin" variant="accent" />,
              onActivate: () => onPin(conversation.id),
            },
          ],
          trailing: [
            {
              id: 'delete',
              label: STRINGS.delete,
              variant: 'destructive',
              hasRemoval: true,
              icon: <SwipeIcon icon="trash" variant="destructive" />,
              onActivate: () => onDelete(conversation.id),
            },
          ],
        }}
      />
    </ContextMenu>
  );
});

function HistoryList({
  query,
  onOpen,
}: {
  query: string;
  onOpen: (id: string) => void;
}): React.JSX.Element {
  const s = useAssistantStyles();
  const {state, actions} = useAssistant();
  const sections = historySections(state, query);
  const onPin = React.useCallback(
    (id: string) => actions.togglePin(id),
    [actions],
  );
  const onDelete = React.useCallback(
    (id: string) => actions.remove(id),
    [actions],
  );
  return (
    <View style={s.historyBody} testID="assistant-history-list">
      {state.removed ? (
        <View style={s.undoRow} testID="assistant-history-undo">
          <Text type="supporting">{STRINGS.deleted}</Text>
          <Button
            id="assistant-undo"
            label={STRINGS.undo}
            variant="ghost"
            size="sm"
            onClick={actions.undo}
          />
        </View>
      ) : null}
      {sections.length === 0 ? (
        <View style={s.emptyWrap}>
          {query.trim() !== '' ? (
            <EmptyState
              icon="search"
              isCompact
              title={STRINGS.noResultsTitle}
              description={formatMessage(STRINGS.noResultsBody, {
                query: query.trim(),
              })}
              headingLevel={2}
            />
          ) : (
            <EmptyState
              isCompact
              title={STRINGS.noChatsTitle}
              description={STRINGS.noChatsBody}
              headingLevel={2}
            />
          )}
        </View>
      ) : (
        sections.map(section => (
          <View
            key={section.key}
            testID={`assistant-history-section-${section.key}`}>
            {section.title ? (
              <View style={s.sectionLabel}>
                <Text type="supporting" color="secondary" weight="semibold">
                  {section.title}
                </Text>
              </View>
            ) : null}
            {section.data.map(conversation => (
              <HistoryRow
                key={conversation.id}
                conversation={conversation}
                isActive={conversation.id === state.activeId}
                onOpen={onOpen}
                onPin={onPin}
                onDelete={onDelete}
              />
            ))}
          </View>
        ))
      )}
    </View>
  );
}

export function HistoryPanel({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}): React.JSX.Element {
  const s = useAssistantStyles();
  const {actions} = useAssistant();
  const [query, setQuery] = React.useState('');
  const [detent, setDetent] = React.useState(HALF);
  React.useEffect(() => {
    if (isOpen) {
      return;
    }
    setQuery('');
    setDetent(HALF);
    actions.forgetRemoved();
  }, [isOpen, actions]);
  const open = React.useCallback(
    (id: string) => {
      actions.forgetRemoved();
      actions.open(id);
      onOpenChange(false);
    },
    [actions, onOpenChange],
  );
  const field = (
    <SearchInput
      id="assistant-history-search"
      label={STRINGS.searchChats}
      placeholder={STRINGS.searchChats}
      value={query}
      onChange={setQuery}
      onFocus={() => setDetent(FULL)}
    />
  );

  if (Platform.OS === 'android') {
    return (
      <Drawer
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        label={STRINGS.history}
        side="start"
        id="assistant-history">
        <DrawerHeader title={STRINGS.chats} onOpenChange={onOpenChange} />
        <View style={s.historyHeader}>{field}</View>
        <HistoryList query={query} onOpen={open} />
      </Drawer>
    );
  }
  return (
    <BottomSheet
      id="assistant-history"
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      label={STRINGS.history}
      height="tall"
      snapPoints={[HALF_STOP]}
      detentIndex={detent}
      onDetentChange={setDetent}
      header={
        <View style={s.historyHeader}>
          <View style={s.historyTop}>
            <Text type="label" weight="semibold">
              {STRINGS.chats}
            </Text>
            <IconButton
              id="assistant-history-close"
              icon="close"
              label={STRINGS.close}
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
            />
          </View>
          {field}
        </View>
      }>
      <HistoryList query={query} onOpen={open} />
    </BottomSheet>
  );
}
