// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Notifications: the native large title with a More menu (Mark All as Read, Notification Settings…), the library's
 * filter TokenGroup (All · Unread), then New and Earlier as library Items — the person's avatar with the library's
 * Badge carrying what happened (a reaction, a comment, a request…), the words, how long ago, unread rows
 * highlighted, and a per-row More menu (Mark as Read, Remove Notification, Turn Off Notifications Like This). A tap
 * reads the row and opens what it is about (the post's sheet, the group, Friends, the profile). Visiting the tab clears
 * its badge; rows stay highlighted until read.
 */
import React, {useEffect, useMemo, useState} from 'react';
import {Platform, ScrollView, View} from 'react-native';
import {
  AppHeader,
  Avatar,
  Badge,
  DropdownMenu,
  IconButton,
  Item,
  MoreMenu,
  Text,
  Token,
  TokenGroup,
  useAstryx,
  useStackAtLargeText,
} from '@astryxdesign/react-native';
import type {IconName} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {useNotify} from '../chrome';
import {group, NOTIFICATIONS, person} from '../data';
import type {Notification, NotificationKind} from '../data';
import {useSocialNav} from '../routes';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {shortAgo, useScreenStyles} from '../styles';
import {useIsFocused, useScreenScrollProps} from '../../../../nav';
import {FULL_WIDTH_ROW} from '../../../shared/rows';

type BadgeVariant = 'neutral' | 'info' | 'success' | 'warning' | 'error';

export const NOTIFICATION_GLYPHS: Readonly<
  Record<NotificationKind, {glyph: IconName; variant: BadgeVariant}>
> = {
  reaction: {glyph: 'social:thumbsUpFill', variant: 'info'},
  comment: {glyph: 'comment', variant: 'success'},
  mention: {glyph: 'tag', variant: 'info'},
  friendRequest: {glyph: 'social:addFriend', variant: 'info'},
  groupPost: {glyph: 'social:groups', variant: 'info'},
  birthday: {glyph: 'calendar', variant: 'error'},
  memory: {glyph: 'social:memories', variant: 'warning'},
};

export function notificationText(item: Notification): string {
  const name = person(item.personId).name;
  switch (item.kind) {
    case 'reaction':
      return formatMessage(STRINGS.nReaction, {name});
    case 'comment':
      return formatMessage(STRINGS.nComment, {name});
    case 'mention':
      return formatMessage(STRINGS.nMention, {name});
    case 'friendRequest':
      return formatMessage(STRINGS.nFriendRequest, {name});
    case 'groupPost':
      return formatMessage(STRINGS.nGroupPost, {
        name,
        group: group(item.groupId ?? '').name,
      });
    case 'birthday':
      return formatMessage(STRINGS.nBirthday, {name});
    case 'memory':
      return formatMessage(STRINGS.nMemory, {name});
  }
}

export type NotificationFilter = 'all' | 'unread';

export function NotificationsMenu(): React.JSX.Element {
  const {dispatch} = useSocialStore();
  const notify = useNotify();
  return (
    <MoreMenu
      label={STRINGS.notificationsMore}
      variant="ghost"
      items={[
        {
          label: STRINGS.notificationsMarkAll,
          icon: 'checkDouble',
          onClick: () => dispatch({type: 'readAll'}),
        },
        {
          label: STRINGS.notificationsSettings,
          icon: 'social:settings',
          onClick: () => notify(STRINGS.notInDemo),
        },
      ]}
      id="social-notifications-more"
    />
  );
}

/**
 * Android's More menu in the drawn header: the screen's AppHeader declares the bar (the composed header's buttons carry no
 * menu); iOS shows NotificationsMenu in the system bar.
 */
function NotificationsHeader(): React.JSX.Element | null {
  const {dispatch} = useSocialStore();
  const notify = useNotify();
  if (Platform.OS === 'ios') {
    return null;
  }
  return (
    <AppHeader
      id="social-notifications-header"
      title={STRINGS.notificationsTitle}
      titleDisplayMode="large"
      endContent={
        <DropdownMenu
          id="social-notifications-more"
          items={[
            {
              id: 'readAll',
              label: STRINGS.notificationsMarkAll,
              icon: 'checkDouble',
              onClick: () => dispatch({type: 'readAll'}),
            },
            {
              id: 'settings',
              label: STRINGS.notificationsSettings,
              icon: 'social:settings',
              onClick: () => notify(STRINGS.notInDemo),
            },
          ]}
          renderTrigger={trigger => (
            <IconButton
              icon="moreVertical"
              label={STRINGS.notificationsMore}
              onClick={trigger.onClick}
            />
          )}
        />
      }
    />
  );
}

/** The avatar sizes a row can take, smallest first: the default, then the next listed Avatar sizes. */
const ROW_AVATAR_SIZES = [48, 60, 64, 72, 96, 128] as const;

/**
 * The row's avatar size. The corner badge grows with the text size (one supporting line plus its ring) and the avatar
 * does not, so at a large text size the avatar grows by the same factor. The badge then covers the same share of the
 * avatar as at the default size.
 */
function useRowAvatarSize(): (typeof ROW_AVATAR_SIZES)[number] {
  const a = useAstryx();
  const ring = a.tokens.size.borderWidth * 4;
  const growth =
    (a.scaled(a.tokens.space.s4) + ring) / (a.tokens.space.s4 + ring);
  return (
    ROW_AVATAR_SIZES.find(size => size >= ROW_AVATAR_SIZES[0] * growth) ??
    ROW_AVATAR_SIZES[ROW_AVATAR_SIZES.length - 1]
  );
}

function NotificationRow({item}: {item: Notification}): React.JSX.Element {
  const avatarSize = useRowAvatarSize();
  // At a large text size the larger avatar narrows the label, so the label takes every line it needs.
  const isLargeText = useStackAtLargeText();
  const nav = useSocialNav();
  const notify = useNotify();
  const {state, dispatch, findPost} = useSocialStore();
  const who = person(item.personId);
  const isUnread = item.isUnread && !state.read[item.id];
  const badge = NOTIFICATION_GLYPHS[item.kind];
  const id = `social-notification-${item.id}`;
  const open = () => {
    dispatch({type: 'read', id: item.id});
    if (item.postId && findPost(item.postId)) {
      nav.openComments(item.postId, {showPost: true});
    } else if (item.kind === 'friendRequest') {
      nav.openFriends();
    } else if (item.groupId) {
      nav.openGroup(item.groupId);
    } else {
      nav.openProfile(who.id);
    }
  };
  return (
    <Item
      {...FULL_WIDTH_ROW}
      label={notificationText(item)}
      labelLines={isLargeText ? undefined : 3}
      description={shortAgo(item.minutesAgo)}
      stateLabel={isUnread ? STRINGS.notificationUnread : undefined}
      startContent={
        <Badge
          glyph={badge.glyph}
          variant={badge.variant}
          placement="bottom-end">
          <Avatar name={who.name} size={avatarSize} tooltip={false} />
        </Badge>
      }
      endContent={
        <MoreMenu
          label={STRINGS.notificationOptions}
          variant="ghost"
          size="sm"
          items={[
            ...(isUnread
              ? [
                  {
                    label: STRINGS.notificationMarkRead,
                    icon: 'check' as const,
                    onClick: () => dispatch({type: 'read', id: item.id}),
                  },
                ]
              : []),
            {
              label: STRINGS.notificationRemove,
              icon: 'close',
              onClick: () =>
                dispatch({type: 'removeNotification', id: item.id}),
            },
            {
              label: STRINGS.notificationTurnOff,
              icon: 'eyeSlash',
              onClick: () => notify(STRINGS.notificationTurnedOff),
            },
          ]}
          id={`${id}-more`}
        />
      }
      isHighlighted={isUnread}
      onClick={open}
      id={id}
    />
  );
}

export function NotificationsScreen(): React.JSX.Element {
  const s = useScreenStyles();
  const scroll = useScreenScrollProps();
  const isFocused = useIsFocused();
  const {state, dispatch} = useSocialStore();
  const [filter, setFilter] = useState<NotificationFilter>('all');
  useEffect(() => {
    if (isFocused) {
      dispatch({type: 'seeNotifications'});
    }
  }, [isFocused, dispatch]);
  const groups = useMemo(() => {
    const visible = NOTIFICATIONS.filter(item => !state.removed[item.id]);
    const unread = visible.filter(
      item => item.isUnread && !state.read[item.id],
    );
    if (filter === 'unread') {
      return [{label: STRINGS.notificationsNew, items: unread}];
    }
    return [
      {label: STRINGS.notificationsNew, items: unread},
      {
        label: STRINGS.notificationsEarlier,
        items: visible.filter(item => !unread.includes(item)),
      },
    ];
  }, [state.removed, state.read, filter]);
  const isEmpty = groups.every(item => item.items.length === 0);
  return (
    <View style={s.screen} testID="social-notifications" collapsable={false}>
      <NotificationsHeader />
      <ScrollView {...scroll}>
        <View style={[s.padded, s.chips]}>
          <TokenGroup
            label={STRINGS.notificationsFilter}
            type="single"
            value={[filter]}
            onChange={value =>
              setFilter((value[0] as NotificationFilter | undefined) ?? 'all')
            }
            layout="scroll"
            id="social-notifications-filter">
            <Token
              label={STRINGS.notificationsAll}
              value="all"
              variant="filter"
            />
            <Token
              label={STRINGS.notificationsUnread}
              value="unread"
              variant="filter"
            />
          </TokenGroup>
        </View>
        {isEmpty ? (
          <View style={s.section} testID="social-notifications-empty">
            <Text weight="semibold">{STRINGS.noUnread}</Text>
            <Text color="secondary">{STRINGS.noUnreadBody}</Text>
          </View>
        ) : null}
        {groups.map(section =>
          section.items.length ? (
            <View key={section.label}>
              <View style={s.section}>
                <Text type="label" weight="semibold">
                  {section.label}
                </Text>
              </View>
              {section.items.map(item => (
                <NotificationRow key={item.id} item={item} />
              ))}
            </View>
          ) : null,
        )}
      </ScrollView>
    </View>
  );
}
