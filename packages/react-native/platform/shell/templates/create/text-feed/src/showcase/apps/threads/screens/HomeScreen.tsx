// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Home: For you and Following. On iOS the switch is the header's title (the library SegmentedControl as a custom
 * `headerTitle`, compact header); on Android it is the library TabList at the top of the shown feed, under the top app
 * bar (rulebook R30): inside the list, so the screen's content padding seats it below the drawn bar (spacing audit G4:
 * as a fixed child above the lists it sat behind the bar, leaving an empty band over the first post). Both
 * feeds stay mounted — switching shows the other list where you left it, with no remount flash — and each is a
 * FlatList with the navigation tier's scroll props: pull to refresh (React Native's RefreshControl tinted from tokens;
 * the first refresh brings two new posts in at the top of For you) and, on For you, infinite scroll that appends a page
 * with the library Spinner in the footer (a short simulated load; no network).
 */
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {FlatList, Platform, View} from 'react-native';
import {Spinner, useAstryx} from '@astryxdesign/react-native';
import {STACK_AT_TEXT_SCALE} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import type {Post} from '../data';
import type {TextFeedStackParams} from '../routes';
import {followingFeed, forYouFeed, useTextFeedStore} from '../store';
import {STRINGS} from '../strings';
import {EmptyNote} from '../components/EmptyNote';
import {FeedItem} from '../components/FeedItem';
import {ViewSwitch} from '../components/ViewSwitch';
import type {ViewOption} from '../components/ViewSwitch';
import {useScreenScrollProps} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

export type HomeFeed = 'forYou' | 'following';
export const HOME_FEEDS: readonly ViewOption<HomeFeed>[] = [
  {value: 'forYou', label: STRINGS.forYou},
  {value: 'following', label: STRINGS.following},
];
/** For you loads this many threads per page. */
export const PAGE_SIZE = 15;

export const useHomeStyles = createStyles(a => ({
  screen: {flex: 1, backgroundColor: a.tokens.color.backgroundBody},
  list: {flex: 1},
  // The hide goes on a plain View around each feed, never on the FlatList: on Android a scroll view with a refresh
  // control is wrapped in a swipe-refresh layout that takes only the layout keys of its style (flex, sizes, margins), so
  // `display: 'none'` hid the inner list while its wrapper kept flex 1 and took half the screen beside the shown feed.
  hiddenList: {display: 'none'},
  footer: {paddingVertical: a.tokens.space.s6, alignItems: 'center'},
  title: {paddingHorizontal: a.tokens.space.s2},
}));

function useSimulatedLoad(): (run: () => void) => void {
  const a = useAstryx();
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const live = timers.current;
    return () => live.forEach(clearTimeout);
  }, []);
  // The theme's slow duration, twice: long enough to see the indicator.
  return useCallback(
    (run: () => void) => {
      const id = setTimeout(() => {
        timers.current.delete(id);
        run();
      }, a.tokens.motion.slow * 2);
      timers.current.add(id);
    },
    [a.tokens.motion.slow],
  );
}

function renderItem({item}: {item: Post}): React.JSX.Element {
  return <FeedItem post={item} />;
}

export function HomeScreen({
  navigation,
}: StackScreenProps<TextFeedStackParams, 'Home'>): React.JSX.Element {
  const s = useHomeStyles();
  const {state, dispatch, posts} = useTextFeedStore();
  const [feed, setFeed] = useState<HomeFeed>('forYou');
  const [pages, setPages] = useState(1);
  const [isLoadingMore, setLoadingMore] = useState(false);
  const [isRefreshing, setRefreshing] = useState(false);
  const later = useSimulatedLoad();

  const forYouAll = useMemo(() => forYouFeed(state, posts), [state, posts]);
  // Pages count the generated threads; your new threads and a refresh's posts come on top of them.
  const forYou = useMemo(() => {
    const extra = forYouAll.filter(
      post => post.id.startsWith('mine-') || post.id.startsWith('fresh-'),
    ).length;
    return forYouAll.slice(0, extra + pages * PAGE_SIZE);
  }, [forYouAll, pages]);
  const following = useMemo(() => followingFeed(state, posts), [state, posts]);
  const hasMore = forYou.length < forYouAll.length;

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    later(() => {
      dispatch({type: 'refresh'});
      setRefreshing(false);
    });
  }, [dispatch, later]);
  const refresh = useMemo(
    () => ({isRefreshing, onRefresh}),
    [isRefreshing, onRefresh],
  );
  const scroll = useScreenScrollProps(refresh);
  const onEndReached = useCallback(() => {
    if (!hasMore || isLoadingMore) {
      return;
    }
    setLoadingMore(true);
    later(() => {
      setPages(current => current + 1);
      setLoadingMore(false);
    });
  }, [hasMore, isLoadingMore, later]);

  const feedSwitch = useCallback(
    (layout: 'hug' | 'fill') => (
      <ViewSwitch
        label={STRINGS.feedLabel}
        value={feed}
        onChange={setFeed}
        options={HOME_FEEDS}
        layout={layout}
        id="threads-feed-switch"
      />
    ),
    [feed],
  );
  // At accessibility text sizes the switch leaves the bar (a bar keeps its height; the segments wrapped and spilled into
  // the status bar and over the first post) for the top of the feed, under the plain "Home" title, as on Android.
  const isLargeText = useAstryx().textScale >= STACK_AT_TEXT_SCALE;
  const isSwitchInBar = Platform.OS === 'ios' && !isLargeText;
  useLayoutEffect(() => {
    if (Platform.OS === 'ios') {
      navigation.setOptions({
        headerTitle: isSwitchInBar ? () => feedSwitch('hug') : undefined,
      });
    }
  }, [navigation, feedSwitch, isSwitchInBar]);
  // Off the bar (Android, or iOS at large text) the switch is the feed's own header, so the screen's inset puts it below
  // the bar (only the shown feed carries it: one switch).
  const listSwitch = (of: HomeFeed) =>
    !isSwitchInBar && feed === of ? feedSwitch('fill') : null;

  return (
    <View style={s.screen} testID="threads-home">
      <View
        style={[s.list, feed === 'forYou' ? null : s.hiddenList]}
        testID="threads-feed-forYou-frame">
        <FlatList<Post>
          {...scroll}
          style={s.list}
          testID="threads-feed-forYou"
          data={forYou}
          ListHeaderComponent={listSwitch('forYou') ?? undefined}
          keyExtractor={post => post.id}
          renderItem={renderItem}
          extraData={state}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            isLoadingMore ? (
              <View style={s.footer}>
                <Spinner size="md" label={STRINGS.loadingMore} />
              </View>
            ) : undefined
          }
          initialNumToRender={6}
          windowSize={9}
        />
      </View>
      <View
        style={[s.list, feed === 'following' ? null : s.hiddenList]}
        testID="threads-feed-following-frame">
        <FlatList<Post>
          {...scroll}
          style={s.list}
          testID="threads-feed-following"
          data={following}
          ListHeaderComponent={listSwitch('following') ?? undefined}
          keyExtractor={post => post.id}
          renderItem={renderItem}
          extraData={state}
          ListEmptyComponent={
            <EmptyNote
              title={STRINGS.followingEmpty}
              body={STRINGS.followingEmptyBody}
              testID="threads-following-empty"
            />
          }
          initialNumToRender={6}
          windowSize={9}
        />
      </View>
    </View>
  );
}
