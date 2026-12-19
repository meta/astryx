// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Notifications: the native large title with a More menu (Mark All as Read, Notification Settings…), the library's
 * filter TokenGroup (All · Unread), then New and Earlier as library Items — the person's avatar with the library's
 * Badge carrying what happened (a reaction, a comment, a request…; the avatar alone at a large text size), the words,
 * how long ago, unread rows highlighted, and a per-row More menu (Mark as Read, Remove Notification, Turn Off
 * Notifications Like This). A tap reads the row and opens what it is about (the post's sheet, the group, Friends, the
 * profile). Visiting the tab clears its badge; rows stay highlighted until read. At a large text size the avatar sits on
 * its own line above the words, so the words keep the row's width and a name wraps between its words, never inside one.
 */
import React, {useEffect, useLayoutEffect, useMemo, useState} from 'react';
import {Platform, ScrollView, View} from 'react-native';
import {
  AppHeader,
  Avatar,
  Badge,
  DropdownMenu,
  IconButton,
  Item,
  MoreMenu,
  Pressable,
  Text,
  Token,
  TokenGroup,
  useStackAtLargeText,
} from '@astryxdesign/react-native';
import type {IconName} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify} from '../chrome';
import {group, NOTIFICATIONS, person} from '../data';
import type {Notification, NotificationKind} from '../data';
import {useSocialNav} from '../routes';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {shortAgo, useScreenStyles} from '../styles';
import {
  useIsFocused,
  useNavigation,
  useScreenScrollProps,
} from '../../../../nav';
import {
  largeTextTitleDisplayMode,
  titleDisplayOptions,
  useLargeTextTitleDisplayMode,
} from '../../../shared/largeTextTitle';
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

/**
 * How the title shows (pure; exported for tests): the large title, except on iOS at accessibility text sizes. There the
 * system bar's large title is one line in UIKit's own large face, which cut "Notifications" to "Notifica…" (AX5, builds
 * 178 and 179); the inline title in the bar shows the word whole. Android's drawn large title showed it whole at font 2.0
 * and stays large. The shared rule (`shared/largeTextTitle`), as Marketplace's.
 */
export const notificationsTitleDisplayMode = largeTextTitleDisplayMode;

/**
 * The More menu in the screen's header on both platforms: the screen's AppHeader declares the bar, so under the iOS
 * system bar the menu is the platform's own bar button and menu (its glyph drawn by UIKit at every text size, the large
 * content viewer at accessibility sizes), and under the drawn header the library's bar button. Not a custom view in the
 * system bar's slot: one sized by the app's text grew past the bar at accessibility sizes and drew an empty capsule.
 */
function NotificationsHeader(): React.JSX.Element {
  const {dispatch} = useSocialStore();
  const notify = useNotify();
  const navigation = useNavigation();
  const titleMode = useLargeTextTitleDisplayMode();
  // The system bar takes its large title from the stack's options (the screen's AppHeader gives it the title, items and
  // menu, not the title's display), so the mode goes there too.
  useLayoutEffect(() => {
    navigation.setOptions(titleDisplayOptions(titleMode));
  }, [navigation, titleMode]);
  return (
    <AppHeader
      id="social-notifications-header"
      title={STRINGS.notificationsTitle}
      titleDisplayMode={titleMode}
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
          // The platform's More glyph: the ellipsis on iOS, the vertical dots on Android.
          renderTrigger={trigger => (
            <IconButton
              icon={Platform.OS === 'ios' ? 'moreHorizontal' : 'moreVertical'}
              label={STRINGS.notificationsMore}
              {...trigger}
            />
          )}
        />
      }
    />
  );
}

const useRowStyles = createStyles(a => {
  const {space, color, radius} = a.tokens;
  return {
    /** The avatar's own line at a large text size: on the row's gutter, the row's block padding above it. */
    avatarLine: {
      flexDirection: 'row',
      paddingHorizontal: space.s4,
      paddingTop: space.s2,
    },
    /** An unread row's highlight (the library Item's highlighted fill and corners) under the avatar line and the words together. */
    highlighted: {
      backgroundColor: color.overlayHover,
      borderRadius: radius.element,
    },
  };
});

export function NotificationRow({
  item,
}: {
  item: Notification;
}): React.JSX.Element {
  // At a large text size the corner badge grows with the text and the avatar does not, so the badge would cover the
  // avatar. The sentence already names what happened: the row shows the avatar alone, and the label takes every line it
  // needs. Beside the words even the plain avatar leaves them a column narrower than a long word, which then breaks
  // inside the word ("Maximilia / na", "comment / ed"); there the avatar takes its own line above the words, and the
  // words keep the row's width.
  const isLargeText = useStackAtLargeText();
  const r = useRowStyles();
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
  const row = (
    <Item
      {...FULL_WIDTH_ROW}
      label={notificationText(item)}
      labelLines={isLargeText ? undefined : 3}
      description={shortAgo(item.minutesAgo)}
      stateLabel={isUnread ? STRINGS.notificationUnread : undefined}
      startContent={
        isLargeText ? undefined : (
          <Badge
            glyph={badge.glyph}
            variant={badge.variant}
            placement="bottom-end">
            <Avatar name={who.name} size={48} tooltip={false} />
          </Badge>
        )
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
      isHighlighted={isUnread && !isLargeText}
      onClick={open}
      id={id}
    />
  );
  if (!isLargeText) {
    return row;
  }
  // The avatar line is part of the row: a tap on it opens the row too. The words name the person and what happened, so it
  // is no screen-reader stop of its own (the row's own element is).
  return (
    <View style={isUnread ? r.highlighted : undefined} testID={`${id}-stacked`}>
      <Pressable
        style={r.avatarLine}
        onPress={open}
        testID={`${id}-avatar`}
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <Avatar name={who.name} size={48} tooltip={false} />
      </Pressable>
      {row}
    </View>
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
