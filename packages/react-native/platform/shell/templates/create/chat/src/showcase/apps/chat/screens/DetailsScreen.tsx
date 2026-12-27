// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Conversation details, pushed from the thread's title: the person (or group) large, then inset-grouped library Items
 * with Switch rows (Hide alerts, Pin, Send read receipts), the people in a group, and Delete conversation (back to the
 * list, with the list's Undo toast).
 */
import React from 'react';
import {View} from 'react-native';
import {
  Button,
  Heading,
  Item,
  StatusDot,
  Switch,
  Text,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {GroupAvatar, ToneAvatar} from '../_standins/ToneAvatar';
import {conversationTitle, personById} from '../data';
import type {Person} from '../data';
import type {ChatScreenProps} from '../nav';
import {useChat} from '../store';
import {STRINGS} from '../strings';
import {useChatStyles} from '../styles';
import {ScreenScroll, inlineTitleOptions} from '../../../../nav';

export function DetailsScreen({
  route,
  navigation,
}: ChatScreenProps<'Details'>): React.JSX.Element {
  const s = useChatStyles();
  const {state, actions} = useChat();
  const id = route.params.id;
  const conversation = state.conversations.find(item => item.id === id);
  React.useLayoutEffect(() => {
    // The page's one heading is the name under the avatar (as iOS Messages' details); the bar carries no title.
    navigation.setOptions(inlineTitleOptions(''));
  }, [navigation]);
  if (!conversation) {
    return <View style={s.screen} testID="messages-details" />;
  }
  const people = conversation.memberIds
    .map(personById)
    .filter((person): person is Person => person !== undefined);
  const title = conversationTitle(conversation);
  const receipts = state.readReceipts[id] ?? true;
  return (
    <ScreenScroll
      testID="messages-details"
      contentContainerStyle={s.detailsContent}
      style={s.screen}>
      <View style={s.detailsHeader}>
        {conversation.isGroup ? (
          <GroupAvatar people={people} size="xl" />
        ) : people[0] ? (
          <ToneAvatar person={people[0]} size="xl" />
        ) : null}
        <Heading level={1} type="display-3" justify="center">
          {title}
        </Heading>
        {conversation.isGroup ? (
          <Text type="supporting" color="secondary">
            {formatMessage(STRINGS.memberCount, {
              count: String(people.length + 1),
            })}
          </Text>
        ) : null}
      </View>
      <View style={s.groupCard}>
        <Item
          label={STRINGS.hideAlerts}
          description={STRINGS.hideAlertsDescription}
          endContent={
            <Switch
              label={STRINGS.hideAlerts}
              isLabelHidden
              value={conversation.isMuted}
              onChange={() => actions.toggleMute(id)}
              id="messages-details-mute"
            />
          }
        />
        <Item
          label={STRINGS.pinConversation}
          endContent={
            <Switch
              label={STRINGS.pinConversation}
              isLabelHidden
              value={conversation.isPinned}
              onChange={() => actions.togglePin(id)}
              id="messages-details-pin"
            />
          }
        />
        <Item
          label={STRINGS.readReceipts}
          description={STRINGS.readReceiptsDescription}
          endContent={
            <Switch
              label={STRINGS.readReceipts}
              isLabelHidden
              value={receipts}
              onChange={() => actions.toggleReceipts(id)}
              id="messages-details-receipts"
            />
          }
        />
      </View>
      {conversation.isGroup ? (
        <View>
          <View style={s.groupLabel}>
            <Text type="supporting" color="secondary" weight="semibold">
              {STRINGS.people}
            </Text>
          </View>
          <View style={s.groupCard}>
            {people.map(person => (
              <Item
                key={person.id}
                label={person.name}
                startContent={<ToneAvatar person={person} size="md" />}
                endContent={
                  person.isOnline ? (
                    <StatusDot variant="success" label={STRINGS.online} />
                  ) : undefined
                }
              />
            ))}
          </View>
        </View>
      ) : null}
      <Button
        id="messages-details-delete"
        label={STRINGS.deleteConversation}
        variant="destructive"
        width="fill"
        onClick={() => {
          actions.remove(id);
          navigation.popTo('Conversations');
        }}
      />
    </ScreenScroll>
  );
}
