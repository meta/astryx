// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Video app's shared pieces: the thumbnail (the library's PlaceholderArt at 16:9 with the duration on it), the
 * feed card, the compact row (up next, a channel's videos) and their More menu.
 *
 * The duration sits on the art as the library Badge under a dark MediaTheme (a Badge has no on-media variant: the
 * gap ledger), so it reads on any thumbnail in either mode.
 */
import React, {useCallback} from 'react';
import {View} from 'react-native';
import {
  Avatar,
  Badge,
  MediaTheme,
  MoreMenu,
  Text,
  useAstryx,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import type {DropdownMenuOption} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {Pressable, usePressFeedback} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify} from '../chrome';
import {
  ageLabel,
  channel,
  formatDuration,
  spokenDuration,
  viewsLabel,
} from '../data';
import type {Video} from '../data';
import {useVideoNav} from '../routes';
import {useVideoStore} from '../store';
import {STRINGS} from '../strings';

export const THUMB_RATIO = 16 / 9;

const useCardStyles = createStyles(a => {
  const {space, radius} = a.tokens;
  return {
    card: {gap: space.s3, paddingBottom: space.s5},
    thumb: {position: 'relative'},
    badge: {position: 'absolute', bottom: space.s2, end: space.s2},
    info: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: space.s3,
      paddingStart: space.s4,
      paddingEnd: space.s2,
    },
    words: {flex: 1, gap: space.s1},
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: space.s3,
      paddingStart: space.s4,
      paddingEnd: space.s2,
      paddingVertical: space.s2,
    },
    rowThumb: {width: '42%'},
    rowArt: {borderRadius: radius.container, overflow: 'hidden'},
    pressed: {borderRadius: radius.container, overflow: 'hidden'},
  };
});

/** The 16:9 thumbnail with its duration badge. */
export function VideoThumb({
  item,
  radius = 'none',
  testID,
}: {
  item: Video;
  radius?: 'none' | 'container';
  testID?: string;
}): React.JSX.Element {
  const s = useCardStyles();
  return (
    <View style={s.thumb} {...(testID ? {testID} : null)}>
      <PlaceholderArt
        seed={item.seed}
        ratio={THUMB_RATIO}
        recipe={item.recipe}
        tone={item.tone}
        radius={radius}
      />
      <View
        style={s.badge}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <MediaTheme mode="dark">
          <Badge label={formatDuration(item.durationSec)} variant="neutral" />
        </MediaTheme>
      </View>
    </View>
  );
}

/** "Channel · 12K views · 3 days ago". */
export function videoMeta(item: Video, withChannel = true): string {
  const views = viewsLabel(item.views);
  const age = ageLabel(item.minutesAgo);
  return withChannel
    ? formatMessage(STRINGS.meta, {
        channel: channel(item.channelId).name,
        views,
        age,
      })
    : formatMessage(STRINGS.metaNoChannel, {views, age});
}

/** The whole card as one screen-reader element: title, channel, views, age, duration. */
export function cardLabel(item: Video): string {
  return formatMessage(STRINGS.cardLabel, {
    title: item.title,
    channel: channel(item.channelId).name,
    views: viewsLabel(item.views),
    age: ageLabel(item.minutesAgo),
    duration: spokenDuration(item.durationSec),
  });
}

/** The More menu's rows: Watch later, Share, Not interested (with Undo). */
export function useVideoMenu(): (item: Video) => DropdownMenuOption[] {
  const {state, dispatch} = useVideoStore();
  const notify = useNotify();
  return useCallback(
    (item: Video) => [
      {
        label: state.saved[item.id]
          ? STRINGS.removeFromWatchLater
          : STRINGS.saveToWatchLater,
        icon: state.saved[item.id] ? 'bookmarkFill' : 'bookmark',
        onClick: () => {
          notify(state.saved[item.id] ? STRINGS.unsaved : STRINGS.saved);
          dispatch({type: 'toggleSaved', videoId: item.id});
        },
      },
      {
        label: STRINGS.share,
        icon: 'share',
        onClick: () => notify(STRINGS.linkCopied),
      },
      {type: 'divider'},
      {
        label: STRINGS.notInterested,
        icon: 'eyeSlash',
        onClick: () => {
          dispatch({type: 'hide', videoId: item.id});
          notify(STRINGS.hidden, {
            label: STRINGS.undo,
            onPress: () => dispatch({type: 'unhide', videoId: item.id}),
          });
        },
      },
    ],
    [state.saved, dispatch, notify],
  );
}

/** A full-width feed card: the thumbnail, then the channel avatar, the title, the meta line and More. */
export function VideoCard({
  item,
  testID,
}: {
  item: Video;
  testID: string;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useCardStyles();
  const nav = useVideoNav();
  const menu = useVideoMenu();
  const feedback = usePressFeedback(a.tokens.space.s0);
  const words = usePressFeedback(a.tokens.radius.element);
  const ch = channel(item.channelId);
  return (
    <View style={s.card} testID={testID}>
      <Pressable
        testID={`${testID}-open`}
        accessibilityRole="button"
        accessibilityLabel={cardLabel(item)}
        onPress={() => nav.openVideo(item.id)}
        android_ripple={feedback.androidRipple}>
        {state => (
          <>
            <VideoThumb item={item} />
            {feedback.overlay(state)}
          </>
        )}
      </Pressable>
      <View style={s.info}>
        <Avatar
          name={ch.name}
          size="md"
          tooltip={false}
          onClick={() => nav.openChannel(ch.id)}
          alt={formatMessage(STRINGS.openChannel, {channel: ch.name})}
          id={`${testID}-channel`}
        />
        {/* The words open the video too; the card's thumbnail is the screen-reader element. */}
        <Pressable
          style={s.words}
          onPress={() => nav.openVideo(item.id)}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          android_ripple={words.androidRipple}>
          {state => (
            <>
              <Text type="large" weight="semibold" maxLines={2}>
                {item.title}
              </Text>
              <Text type="supporting" color="secondary" maxLines={2}>
                {videoMeta(item)}
              </Text>
              {words.overlay(state)}
            </>
          )}
        </Pressable>
        <MoreMenu
          label={formatMessage(STRINGS.moreFor, {title: item.title})}
          icon="moreVertical"
          variant="ghost"
          size="sm"
          items={menu(item)}
          id={`${testID}-more`}
        />
      </View>
    </View>
  );
}

/** A compact row: the thumbnail at the leading side, the title and the meta beside it, then More. */
export function VideoRow({
  item,
  testID,
  onPress,
  withChannel = true,
}: {
  item: Video;
  testID: string;
  onPress?: () => void;
  withChannel?: boolean;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useCardStyles();
  const nav = useVideoNav();
  const menu = useVideoMenu();
  const feedback = usePressFeedback(a.tokens.radius.container);
  const words = usePressFeedback(a.tokens.radius.element);
  const open = onPress ?? (() => nav.openVideo(item.id));
  return (
    <View style={s.row} testID={testID}>
      <Pressable
        testID={`${testID}-open`}
        style={s.rowThumb}
        accessibilityRole="button"
        accessibilityLabel={cardLabel(item)}
        onPress={open}
        android_ripple={feedback.androidRipple}>
        {state => (
          <View style={s.rowArt}>
            <VideoThumb item={item} radius="container" />
            {feedback.overlay(state)}
          </View>
        )}
      </Pressable>
      <Pressable
        style={s.words}
        onPress={open}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        android_ripple={words.androidRipple}>
        {state => (
          <>
            <Text type="body" weight="semibold" maxLines={3}>
              {item.title}
            </Text>
            <Text type="supporting" color="secondary" maxLines={3}>
              {videoMeta(item, withChannel)}
            </Text>
            {words.overlay(state)}
          </>
        )}
      </Pressable>
      <MoreMenu
        label={formatMessage(STRINGS.moreFor, {title: item.title})}
        icon="moreVertical"
        variant="ghost"
        size="sm"
        items={menu(item)}
        id={`${testID}-more`}
      />
    </View>
  );
}
