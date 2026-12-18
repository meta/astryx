// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Animated, View} from 'react-native';
import {DropdownMenu, IconButton, useAstryx} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {
  FeedWithBar,
  FeedWordmarkBar,
  useFeedBar,
} from '../../../FeedWordmarkBar';
import {useNotify} from '../chrome';
import type {Post} from '../data';
import {useSocialNav} from '../routes';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {useScreenStyles} from '../styles';
import {ComposerPrompt, StoriesRow} from '../components/FeedHeader';
import {FeedItem} from '../components/PostCard';
import {useScreenContentStyle, useScreenScrollProps} from '../../../../nav';

export function CreateMenu(): React.JSX.Element {
  const nav = useSocialNav();
  const notify = useNotify();
  // The trigger is the same IconButton as Search beside it, so the two bar glyphs keep one size at every text size (a
  // MoreMenu trigger grew its plus to about 40 pt at AX5 while Search stayed at the bar size).
  return (
    <DropdownMenu
      title={STRINGS.create}
      renderTrigger={trigger => (
        <IconButton
          label={STRINGS.create}
          icon="plus"
          variant="ghost"
          surface="glass"
          onClick={trigger.onClick}
          id="social-create-trigger"
        />
      )}
      items={[
        {
          label: STRINGS.createPost,
          icon: 'compose',
          onClick: () => nav.openComposer(),
        },
        {
          label: STRINGS.createPhoto,
          icon: 'photo',
          onClick: () => nav.openComposer(true),
        },
        {type: 'divider'},
        {
          label: STRINGS.createStory,
          icon: 'camera',
          onClick: () => notify(STRINGS.notInDemo),
        },
        {
          label: STRINGS.createEvent,
          icon: 'calendar',
          onClick: () => notify(STRINGS.notInDemo),
        },
      ]}
      id="social-create"
    />
  );
}

// iOS 26 bar buttons: 44 pt glass circles, 8 pt apart (Showcase icon-button references).
const useHeaderStyles = createStyles(a => ({
  items: {flexDirection: 'row', alignItems: 'center', gap: a.tokens.space.s2},
}));

export function FeedHeaderRight(): React.JSX.Element {
  const s = useHeaderStyles();
  const nav = useSocialNav();
  return (
    <View style={s.items}>
      <CreateMenu />
      <IconButton
        label={STRINGS.search}
        icon="search"
        variant="ghost"
        surface="glass"
        onClick={nav.openSearch}
        id="social-search"
      />
    </View>
  );
}

export function FeedSeparator(): React.JSX.Element {
  const s = useScreenStyles();
  return <View style={s.gap} />;
}

export function FeedScreen(): React.JSX.Element {
  const a = useAstryx();
  const s = useScreenStyles();
  const {state, dispatch} = useSocialStore();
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
    <View style={s.screen} testID="social-feed">
      <FeedWithBar
        bar={feedBar}
        header={
          <FeedWordmarkBar
            testID="social-feed-bar"
            title={STRINGS.name}
            trailing={<FeedHeaderRight />}
            bar={bar}
          />
        }>
        <Animated.FlatList
          {...scroll}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={contentStyle}
          testID="social-feed-list"
          data={state.feed}
          extraData={state}
          keyExtractor={(post: Post) => post.id}
          ListHeaderComponent={
            <View>
              <ComposerPrompt />
              <FeedSeparator />
              <StoriesRow />
              <FeedSeparator />
            </View>
          }
          ItemSeparatorComponent={FeedSeparator}
          renderItem={({item}: {item: Post}) => <FeedItem post={item} />}
          initialNumToRender={3}
          windowSize={7}
        />
      </FeedWithBar>
    </View>
  );
}
