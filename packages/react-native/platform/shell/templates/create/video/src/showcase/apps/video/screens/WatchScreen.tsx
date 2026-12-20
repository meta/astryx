// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Watch: the player at the top (dark, under the status bar), then the title and its views · age, the channel row with
 * Subscribe, the actions (Like with its count, Dislike, Share, Save), the description (the library's ExpandableText,
 * two lines until "more"), the comments preview (the count and the top comment; a tap opens the comments sheet) and
 * Up next. Opening another video replaces this one in place (one watch page) and scrolls back to the top. Leaving the
 * page (back, the Minimize button) keeps the video playing in the mini player.
 */
import React, {useEffect, useRef} from 'react';
import {ScrollView, View} from 'react-native';
import {
  Avatar,
  Button,
  Divider,
  Heading,
  HStack,
  MediaTheme,
  Text,
  ToggleButton,
  useAstryx,
} from '@astryxdesign/react-native';
import {ExpandableText} from '../../../../local-components/ExpandableText';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {Pressable, usePressFeedback} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useMiniClearance, useNotify} from '../chrome';
import {
  useHostControlBottomClearance,
  withHostClearance,
} from '../../../hostControl';
import {
  ageLabel,
  channel,
  compactCount,
  upNext,
  video,
  viewsLabel,
} from '../data';
import type {Video} from '../data';
import {usePlayback} from '../playback';
import type {VideoRootParams} from '../routes';
import {useVideoNav} from '../routes';
import {useVideoStore} from '../store';
import {STRINGS} from '../strings';
import {Player} from '../components/Player';
import {VideoRow} from '../components/VideoCard';
import {useSafeAreaInsets} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

const useWatchStyles = createStyles(a => {
  const {space, color, radius} = a.tokens;
  return {
    root: {flex: 1, backgroundColor: color.backgroundBody},
    top: {backgroundColor: color.backgroundBody},
    body: {gap: space.s4, paddingTop: space.s3},
    gutter: {paddingHorizontal: space.s4, gap: space.s1},
    channelOpen: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s3,
      borderRadius: radius.element,
      overflow: 'hidden',
    },
    channelWords: {flex: 1, gap: space.s0},
    actions: {gap: space.s2, paddingHorizontal: space.s4},
    // A card with a hairline, so it reads in dark mode too (where the card fill is close to the page's).
    box: {
      marginHorizontal: space.s4,
      padding: space.s3,
      gap: space.s2,
      borderRadius: radius.container,
      backgroundColor: color.backgroundCard,
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
      overflow: 'hidden',
    },
    commentRow: {flexDirection: 'row', alignItems: 'center', gap: space.s2},
    boxHead: {flexDirection: 'row', alignItems: 'baseline', gap: space.s2},
    upNext: {gap: space.s0},
    heading: {paddingHorizontal: space.s4, paddingBottom: space.s1},
  };
});

function ChannelRow({item}: {item: Video}): React.JSX.Element {
  const a = useAstryx();
  const s = useWatchStyles();
  const nav = useVideoNav();
  const {state, dispatch} = useVideoStore();
  const feedback = usePressFeedback(a.tokens.radius.element);
  const ch = channel(item.channelId);
  const isSubscribed = state.subscribed[ch.id] === true;
  return (
    // A library stack centres Subscribe on the channel: outside one, a content-width Button sits at the row's top.
    <HStack vAlign="center" gap={3} paddingInline={4}>
      <Pressable
        style={s.channelOpen}
        testID="video-watch-channel"
        accessibilityRole="button"
        accessibilityLabel={`${ch.name}, ${formatMessage(STRINGS.subscribers, {count: compactCount(ch.subscribers)})}`}
        accessibilityHint={formatMessage(STRINGS.openChannel, {
          channel: ch.name,
        })}
        onPress={() => nav.openChannel(ch.id)}
        android_ripple={feedback.androidRipple}>
        {pressState => (
          <>
            <Avatar name={ch.name} alt="" size="md" tooltip={false} />
            <View style={s.channelWords}>
              <Text type="body" weight="semibold" maxLines={1}>
                {ch.name}
              </Text>
              <Text type="supporting" color="secondary" maxLines={1}>
                {formatMessage(STRINGS.subscribers, {
                  count: compactCount(ch.subscribers),
                })}
              </Text>
            </View>
            {feedback.overlay(pressState)}
          </>
        )}
      </Pressable>
      <Button
        label={isSubscribed ? STRINGS.subscribed : STRINGS.subscribe}
        variant={isSubscribed ? 'secondary' : 'primary'}
        size="sm"
        {...(isSubscribed ? {icon: 'bell' as const} : null)}
        onClick={() => dispatch({type: 'toggleSubscribed', channelId: ch.id})}
        id="video-subscribe"
      />
    </HStack>
  );
}

function Actions({item}: {item: Video}): React.JSX.Element {
  const s = useWatchStyles();
  const notify = useNotify();
  const {state, dispatch} = useVideoStore();
  const rating = state.ratings[item.id];
  const likes = item.likes + (rating === 'like' ? 1 : 0);
  const isSaved = state.saved[item.id] === true;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.actions}
      testID="video-actions">
      <ToggleButton
        label={formatMessage(STRINGS.likeCount, {count: compactCount(likes)})}
        icon="thumbsUp"
        pressedIcon="thumbsUpFill"
        isPressed={rating === 'like'}
        onPressedChange={() =>
          dispatch({type: 'rate', videoId: item.id, rating: 'like'})
        }
        size="sm"
        id="video-like">
        {compactCount(likes)}
      </ToggleButton>
      <ToggleButton
        label={STRINGS.dislike}
        icon="thumbsDown"
        pressedIcon="thumbsDownFill"
        isIconOnly
        isPressed={rating === 'dislike'}
        onPressedChange={() =>
          dispatch({type: 'rate', videoId: item.id, rating: 'dislike'})
        }
        size="sm"
        id="video-dislike"
      />
      <Button
        label={STRINGS.share}
        icon="share"
        variant="secondary"
        size="sm"
        onClick={() => notify(STRINGS.linkCopied)}
        id="video-share"
      />
      <ToggleButton
        label={STRINGS.save}
        icon="bookmark"
        pressedIcon="bookmarkFill"
        isPressed={isSaved}
        onPressedChange={() => {
          notify(isSaved ? STRINGS.unsaved : STRINGS.saved);
          dispatch({type: 'toggleSaved', videoId: item.id});
        }}
        size="sm"
        id="video-save">
        {STRINGS.save}
      </ToggleButton>
    </ScrollView>
  );
}

function CommentsPreview({item}: {item: Video}): React.JSX.Element {
  const a = useAstryx();
  const s = useWatchStyles();
  const nav = useVideoNav();
  const {state} = useVideoStore();
  const feedback = usePressFeedback(a.tokens.radius.container);
  const added = state.addedComments[item.id] ?? [];
  const top = added[0] ?? item.comments[0];
  const count = item.commentCount + added.length;
  return (
    <Pressable
      style={s.box}
      testID="video-comments-preview"
      accessibilityRole="button"
      accessibilityLabel={`${formatMessage(STRINGS.commentsCount, {count: compactCount(count)})}${top ? `. ${top.name}: ${top.text}` : ''}`}
      accessibilityHint={STRINGS.commentsOpen}
      onPress={() => nav.openComments(item.id)}
      android_ripple={feedback.androidRipple}>
      {pressState => (
        <>
          <View style={s.boxHead}>
            <Text type="body" weight="semibold">
              {STRINGS.comments}
            </Text>
            <Text type="supporting" color="secondary">
              {compactCount(count)}
            </Text>
          </View>
          {top ? (
            <View style={s.commentRow}>
              <Avatar name={top.name} alt="" size={24} tooltip={false} />
              <View style={s.channelWords}>
                <Text type="supporting" maxLines={2}>
                  {top.text}
                </Text>
              </View>
            </View>
          ) : null}
          {feedback.overlay(pressState)}
        </>
      )}
    </Pressable>
  );
}

/** The dark band behind the status bar and the player (inside the MediaTheme, so its fill is the dark body). */
function PlayerBand({
  topInset,
  children,
}: {
  topInset: number;
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useWatchStyles();
  return <View style={[s.top, {paddingTop: topInset}]}>{children}</View>;
}

export function WatchScreen({
  route,
  navigation,
}: StackScreenProps<VideoRootParams, 'Watch'>): React.JSX.Element {
  const s = useWatchStyles();
  const insets = useSafeAreaInsets();
  const playback = usePlayback();
  const nav = useVideoNav();
  const {clearance} = useMiniClearance();
  // Up next's last row scrolls clear of the Showcase's floating tools button too (a plain scroll view: no inset adjustment).
  const toolsClearance = useHostControlBottomClearance({insetAdjusted: false});
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const videoId = route.params.videoId;
  const item = video(videoId);
  // Not interested hides a video from Up next too, as it does from Home and the channel.
  const hidden = useVideoStore().state.hidden;
  const {load} = playback;

  useEffect(() => {
    load(videoId);
    scroll.current?.scrollTo({y: 0, animated: false});
  }, [videoId, load]);

  if (!item) {
    return <View style={s.root} />;
  }
  return (
    <View style={s.root} testID="video-watch">
      <MediaTheme mode="dark">
        <PlayerBand topInset={insets.top}>
          <Player
            mode="inline"
            onMinimize={() => navigation.goBack()}
            onFullscreen={nav.openFullscreen}
          />
        </PlayerBand>
      </MediaTheme>
      <ScrollView
        ref={scroll}
        style={s.root}
        contentContainerStyle={[
          s.body,
          withHostClearance(
            {paddingBottom: insets.bottom + clearance},
            toolsClearance,
          ),
        ]}
        testID="video-watch-scroll">
        <View style={s.gutter}>
          <Heading level={4} accessibilityLevel={1}>
            {item.title}
          </Heading>
          <Text type="supporting" color="secondary">
            {`${viewsLabel(item.views)} · ${ageLabel(item.minutesAgo)}`}
          </Text>
        </View>
        <ChannelRow item={item} />
        <Actions item={item} />
        <View style={s.box} testID="video-description">
          <ExpandableText
            maxLines={2}
            type="supporting"
            moreLabel={STRINGS.descriptionMore}
            lessLabel={STRINGS.descriptionLess}
            id="video-description-text">
            {item.description}
          </ExpandableText>
        </View>
        <CommentsPreview item={item} />
        <Divider />
        <View style={s.upNext} testID="video-up-next">
          <View style={s.heading}>
            <Heading level={5}>{STRINGS.upNext}</Heading>
          </View>
          {upNext(item.id)
            .filter(next => !hidden[next.id])
            .map(next => (
              <VideoRow
                key={next.id}
                item={next}
                testID={`video-next-${next.id}`}
                onPress={() => navigation.setParams({videoId: next.id})}
              />
            ))}
        </View>
      </ScrollView>
    </View>
  );
}
