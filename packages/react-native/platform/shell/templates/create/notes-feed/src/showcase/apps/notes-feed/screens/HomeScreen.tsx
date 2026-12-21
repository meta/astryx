// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Home: the feed switch (Follow · Discover · Saved, the library's TabList) with Search trailing, the topic chips under
 * Discover (library Chips, one selected), and the two-column feed. Pull to refresh (the navigation tier's
 * `useScreenScrollProps(refresh)`) brings four new notes in at the top once; scrolling near the end loads the next page
 * (a spinner under the grid while it loads) until the demo's pages run out.
 *
 * - Follow: notes by the people you follow (follow someone on a note to add theirs).
 * - Discover: every note, or one topic's.
 * - Saved: the notes you saved this session (the Me tab's Saved; no refresh or paging), or a bookmark and one short
 *   line when there are none (guideline: one short line at most).
 *
 * The route hides the native header; the bar is drawn here under the status bar and stays put while the grid scrolls.
 */
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ScrollView, View} from 'react-native';
import {
  Token,
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  Icon,
  IconButton,
  Spinner,
  Tab,
  TabList,
  Text,
  useAstryx,
  VStack,
} from '@astryxdesign/react-native';
import {
  MIN_TOUCH_TARGET,
  useStackAtLargeText,
} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify} from '../chrome';
import {TOPICS} from '../data';
import type {Topic} from '../data';
import {hasMore, savedNotes, useNotesStore} from '../store';
import {STRINGS, TOPIC_LABELS} from '../strings';
import {NotesGrid} from '../components/NotesGrid';
import {useSafeAreaInsets, useScreenScrollProps} from '../../../../nav';

export type FeedKind = 'follow' | 'discover' | 'saved';

const useHomeStyles = createStyles(a => {
  const {space} = a.tokens;
  const c = a.tokens.color;
  return {
    screen: {flex: 1, backgroundColor: c.backgroundBody},
    bar: {backgroundColor: c.backgroundBody},
    // Search is an iOS 26 bar button: a 44 pt glass circle 16 pt from the edge (Showcase icon-button references); the
    // leading side keeps the same width so the switch stays centred.
    barRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: space.s4,
    },
    barSide: {width: MIN_TOUCH_TARGET, alignItems: 'center'},
    // The switch shrinks and scrolls before it pushes Search off the row (large text).
    barTabs: {flex: 1, minWidth: 0, alignItems: 'center'},
    barMenu: {flex: 1, minWidth: 0, alignItems: 'flex-start'},
    chips: {
      paddingHorizontal: space.s3,
      paddingVertical: space.s2,
      gap: space.s2,
    },
    footer: {paddingVertical: space.s4},
    empty: {
      paddingHorizontal: space.s6,
      paddingVertical: space.s10,
      alignItems: 'center',
      gap: space.s3,
    },
  };
});

/**
 * The home bar: the Follow / Discover / Saved switch centred between a leading spacer and Search. At the accessibility
 * text sizes it is a menu button naming the current feed (AX5: the tabs scrolled with Follow or Saved cut, in the slot
 * between the buttons and on a full-width row alike).
 */
export function FeedSwitchBar({
  feed,
  onFeed,
  onSearch,
  insetTop = 0,
  children,
}: {
  feed: FeedKind;
  onFeed: (feed: FeedKind) => void;
  onSearch: () => void;
  insetTop?: number;
  children?: React.ReactNode;
}): React.JSX.Element {
  const s = useHomeStyles();
  const isStacked = useStackAtLargeText();
  const search = (
    <IconButton
      label={STRINGS.search}
      icon="search"
      variant="ghost"
      surface="glass"
      onClick={onSearch}
      id="notes-search"
    />
  );
  if (isStacked) {
    // At the accessibility text sizes three tabs do not fit even a full-width row (AX5: Saved cut, then Follow), so the
    // switch becomes a menu button naming the feed, beside Search (a segmented control's large-text form on iOS).
    return (
      <View style={[s.bar, {paddingTop: insetTop}]}>
        <View style={s.barRow} testID="notes-bar-row">
          <View style={s.barMenu}>
            <DropdownMenu
              id="notes-feed-switch"
              items={[]}
              button={{label: FEED_LABELS[feed], variant: 'ghost', size: 'md'}}
              placement="below">
              <DropdownMenuRadioGroup
                label={STRINGS.feedLabel}
                value={feed}
                onChange={value => onFeed(value as FeedKind)}>
                {FEEDS.map(kind => (
                  <DropdownMenuRadioItem
                    key={kind}
                    value={kind}
                    label={FEED_LABELS[kind]}
                    id={`notes-feed-${kind}`}
                  />
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenu>
          </View>
          <View style={s.barSide}>{search}</View>
        </View>
        {children}
      </View>
    );
  }
  return (
    <View style={[s.bar, {paddingTop: insetTop}]}>
      <View style={s.barRow} testID="notes-bar-row">
        <View style={s.barSide} />
        <View style={s.barTabs}>
          <TabList
            value={feed}
            onChange={value => onFeed(value as FeedKind)}
            overflow="scroll"
            id="notes-feed-switch">
            {FEEDS.map(kind => (
              <Tab
                key={kind}
                value={kind}
                label={FEED_LABELS[kind]}
                id={`notes-feed-${kind}`}
              />
            ))}
          </TabList>
        </View>
        <View style={s.barSide}>{search}</View>
      </View>
      {children}
    </View>
  );
}

const FEEDS: readonly FeedKind[] = ['follow', 'discover', 'saved'];
const FEED_LABELS: Readonly<Record<FeedKind, string>> = {
  follow: STRINGS.feedFollow,
  discover: STRINGS.feedDiscover,
  saved: STRINGS.feedSaved,
};

export function HomeScreen(): React.JSX.Element {
  const a = useAstryx();
  const s = useHomeStyles();
  const insets = useSafeAreaInsets();
  const notify = useNotify();
  const {state, dispatch} = useNotesStore();
  const [feed, setFeed] = useState<FeedKind>('discover');
  const [topic, setTopic] = useState<Topic | 'all'>('all');

  // Simulated loads (no network): the theme's slow duration, twice.
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = useCallback(
    (run: () => void) =>
      timers.current.push(setTimeout(run, a.tokens.motion.slow * 2)),
    [a.tokens.motion.slow],
  );

  const [isRefreshing, setRefreshing] = useState(false);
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
  // Saved is this session's list: nothing to refresh.
  const savedScroll = useScreenScrollProps();

  const [isLoadingMore, setLoadingMore] = useState(false);
  const more = hasMore(state);
  const onEndReached = useCallback(() => {
    if (!more || isLoadingMore) {
      return;
    }
    setLoadingMore(true);
    later(() => {
      dispatch({type: 'loadMore'});
      setLoadingMore(false);
    });
  }, [more, isLoadingMore, dispatch, later]);

  const notes = useMemo(() => {
    if (feed === 'saved') {
      return savedNotes(state);
    }
    if (feed === 'follow') {
      return state.feed.filter(note => state.following[note.authorId]);
    }
    if (feed === 'discover' && topic !== 'all') {
      return state.feed.filter(note => note.topic === topic);
    }
    return state.feed;
  }, [feed, topic, state]);

  return (
    <View style={s.screen} testID="notes-home">
      <FeedSwitchBar
        feed={feed}
        onFeed={setFeed}
        onSearch={() => notify(STRINGS.searchSoon)}
        insetTop={insets.top}>
        {feed === 'discover' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.chips}
            accessibilityLabel={STRINGS.topicsLabel}
            testID="notes-topics">
            {(['all', ...TOPICS] as const).map(id => (
              <Token
                key={id}
                variant="filter"
                size="sm"
                label={TOPIC_LABELS[id]}
                isSelected={topic === id}
                onSelectedChange={() => setTopic(id)}
                id={`notes-topic-${id}`}
              />
            ))}
          </ScrollView>
        ) : null}
      </FeedSwitchBar>
      <NotesGrid
        key={`${feed}-${topic}`}
        notes={notes}
        scrollProps={feed === 'saved' ? savedScroll : scroll}
        {...(feed === 'saved' ? null : {onEndReached})}
        header={
          notes.length === 0 && feed === 'follow' ? (
            <View style={s.empty}>
              <Text color="secondary">{STRINGS.followEmpty}</Text>
            </View>
          ) : notes.length === 0 && feed === 'saved' ? (
            <View style={s.empty} testID="notes-saved-empty">
              <Icon icon="bookmark" size="lg" color="secondary" />
              <Text color="secondary">{STRINGS.savedEmpty}</Text>
            </View>
          ) : undefined
        }
        // The spinner sits in a centring stack: in a plain View a content-width part hugs the leading edge.
        footer={
          isLoadingMore ? (
            <View style={s.footer}>
              <VStack hAlign="center">
                <Spinner size="sm" id="notes-loading-more" />
              </VStack>
            </View>
          ) : (
            <View style={s.footer} />
          )
        }
        testID="notes-feed-list"
      />
    </View>
  );
}
