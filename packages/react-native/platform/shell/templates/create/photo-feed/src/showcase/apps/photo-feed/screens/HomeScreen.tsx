// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Home: the story rail, then the posts, with pull to refresh (the navigation tier's `useScreenScrollProps(refresh)`:
 * React Native's RefreshControl tinted from tokens). The first refresh brings two new posts in at the top.
 *
 * The top bar is a photo feed's (the Showcase's `FeedWordmarkBar`): a leading wordmark-style title ("Photo feed" in a
 * display face) with the Messages button trailing, scrolling away as the feed scrolls down and back as it scrolls up.
 * The route hides the native header (`headerShown: false`): a large or centred inline title stayed fixed while the
 * feed scrolled under it (header fix).
 */
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Animated, View} from 'react-native';
import {Divider, IconButton, useAstryx} from '@astryxdesign/react-native';
import {
  FeedWithBar,
  FeedWordmarkBar,
  useFeedBar,
} from '../../../FeedWordmarkBar';
import type {Post} from '../data';
import {usePhotoNav} from '../routes';
import {usePhotoStore} from '../store';
import {STRINGS} from '../strings';
import {HiddenPost, PostCard} from '../components/PostCard';
import {StoryRail} from '../components/StoryRail';
import {useScreenStyles} from './styles';
import {useScreenContentStyle, useScreenScrollProps} from '../../../../nav';

export function MessagesButton(): React.JSX.Element {
  const nav = usePhotoNav();
  return (
    <IconButton
      label={STRINGS.messages}
      icon="send"
      variant="ghost"
      surface="glass"
      onClick={nav.openMessages}
      id="photo-messages"
    />
  );
}

export function HomeScreen(): React.JSX.Element {
  const a = useAstryx();
  const s = useScreenStyles();
  const {state, dispatch} = usePhotoStore();
  const [isRefreshing, setRefreshing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    [],
  );
  // A short simulated load (no network): the theme's slow duration, twice.
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    timer.current = setTimeout(() => {
      dispatch({type: 'refresh'});
      setRefreshing(false);
    }, a.tokens.motion.slow * 2);
  }, [dispatch, a.tokens.motion.slow]);
  const refresh = useMemo(
    () => ({isRefreshing, onRefresh}),
    [isRefreshing, onRefresh],
  );
  const scroll = useScreenScrollProps(refresh);
  const feedBar = useFeedBar();
  const {barHeight, onScroll, bar} = feedBar;
  const contentStyle = useScreenContentStyle(
    useMemo(() => ({paddingTop: barHeight}), [barHeight]),
  );
  return (
    <View style={s.screen} testID="photo-home">
      <FeedWithBar
        bar={feedBar}
        header={
          <FeedWordmarkBar
            testID="photo-home-bar"
            title={STRINGS.homeTitle}
            trailing={<MessagesButton />}
            bar={bar}
          />
        }>
        <Animated.FlatList
          {...scroll}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={contentStyle}
          testID="photo-feed-list"
          data={state.feed}
          extraData={state.hidden}
          keyExtractor={(post: Post) => post.id}
          ListHeaderComponent={
            <View>
              <StoryRail />
              <Divider />
            </View>
          }
          renderItem={({item}: {item: Post}) =>
            state.hidden[item.id] ? (
              <HiddenPost post={item} />
            ) : (
              <PostCard post={item} />
            )
          }
          initialNumToRender={3}
          windowSize={7}
        />
      </FeedWithBar>
    </View>
  );
}
