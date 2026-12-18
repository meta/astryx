// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Home: the category chips (the library's TokenGroup, one horizontally scrolling row, one selected) over the feed of
 * full-width video cards. A chip filters the feed in place; "Not interested" hides a card (Undo in the toast). The list
 * ends above the mini player when one is docked.
 */
import React, {useCallback, useMemo, useRef, useState} from 'react';
import {FlatList, Platform, View} from 'react-native';
import {Token, TokenGroup, useAstryx} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useMiniClearance} from '../chrome';
import {CATEGORIES, videosIn} from '../data';
import type {CategoryId, Video} from '../data';
import {useVideoStore} from '../store';
import {STRINGS} from '../strings';
import {VideoCard} from '../components/VideoCard';
import {
  useSafeAreaInsets,
  useScreenContentStyle,
  useScreenScrollProps,
} from '../../../../nav';

const useHomeStyles = createStyles(a => ({
  root: {flex: 1, backgroundColor: a.tokens.color.backgroundBody},
  // TokenGroup's scrolling row has no content inset (gap ledger): the gutter sits on the row's frame.
  chips: {
    paddingVertical: a.tokens.space.s3,
    paddingHorizontal: a.tokens.space.s4,
  },
}));

export function HomeScreen(): React.JSX.Element {
  const a = useAstryx();
  const s = useHomeStyles();
  const insets = useSafeAreaInsets();
  const {clearance} = useMiniClearance();
  const {state} = useVideoStore();
  const [category, setCategory] = useState<CategoryId>('all');
  const list = useRef<FlatList<Video>>(null);
  // iOS (Astryx router): the stack host finds the screen's main scroll view only by its scroll target (large title,
  // scroll-edge effect, tab re-select), so the feed takes the screen's scroll props there; Android keeps its own props.
  const scroll = useScreenScrollProps();
  const iosScroll = Platform.OS === 'ios' ? scroll : null;
  const targetRef = iosScroll?.ref;
  const setList = useCallback(
    (node: FlatList<Video> | null) => {
      list.current = node;
      if (typeof targetRef === 'function') {
        targetRef(node);
      } else if (targetRef) {
        (targetRef as {current: unknown}).current = node;
      }
    },
    [targetRef],
  );
  const items = useMemo(
    () => videosIn(category).filter(item => !state.hidden[item.id]),
    [category, state.hidden],
  );
  // The screen's content padding (as the Channel page): on Android it seats the chips below the drawn top app bar (spacing
  // audit G4: without it the chips and the first card's top sat behind the bar). On Android its bottom already clears the
  // navigation bar, and src/nav keeps the end clear of the floating tools button (at least its room, never added on top),
  // so ours is only the docked mini player's room and the gap there; iOS keeps its padding.
  const bottom =
    (Platform.OS === 'android' ? 0 : insets.bottom) +
    clearance +
    a.tokens.space.s4;
  const contentStyle = useScreenContentStyle(
    useMemo(() => ({paddingBottom: bottom}), [bottom]),
  );

  return (
    <View style={s.root} testID="video-home">
      <FlatList
        {...iosScroll}
        ref={setList}
        testID="video-feed"
        accessibilityLabel={STRINGS.feed}
        contentInsetAdjustmentBehavior="automatic"
        data={items}
        keyExtractor={item => item.id}
        contentContainerStyle={contentStyle}
        ListHeaderComponent={
          <View style={s.chips}>
            <TokenGroup
              id="video-categories"
              label={STRINGS.categories}
              type="single"
              layout="scroll"
              value={[category]}
              onChange={value => {
                setCategory((value[0] as CategoryId | undefined) ?? 'all');
                list.current?.scrollToOffset({offset: 0, animated: false});
              }}>
              {CATEGORIES.map(entry => (
                <Token
                  key={entry.id}
                  label={entry.label}
                  value={entry.id}
                  id={`video-chip-${entry.id}`}
                />
              ))}
            </TokenGroup>
          </View>
        }
        renderItem={({item}) => (
          <VideoCard item={item} testID={`video-card-${item.id}`} />
        )}
        initialNumToRender={4}
        windowSize={7}
      />
    </View>
  );
}
