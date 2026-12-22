// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Search: the explore grid under the native large title with the navigation tier's integrated search bar. With no
 * query, 120 cells in repeating blocks (a 2×2 cell every nine, alternating sides). With a query, matching accounts
 * and tags as library Items; an account opens its profile, a tag its grid. `TagScreen` is that grid.
 */
import React, {useCallback, useMemo, useState} from 'react';
import {FlatList, ScrollView, useWindowDimensions, View} from 'react-native';
import {Avatar, Item, Text, useAstryx} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {compactCount, EXPLORE, FEED, PEOPLE, person, TAG_COUNTS} from '../data';
import {usePhotoNav} from '../routes';
import type {PhotoStackParams} from '../routes';
import {STRINGS} from '../strings';
import {gridGutter} from '../tokens';
import {chunk, ExploreBlock, GridRow} from '../components/PhotoGrid';
import type {ExploreItem} from '../components/PhotoGrid';
import {EmptyNote} from '../components/EmptyNote';
import {useScreenStyles} from './styles';
import {
  ScreenView,
  StackHeaderSearch,
  searchBarOptions,
  stackHeaderOptions,
  useScreenContentStyle,
  useScreenScrollProps,
} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

export const EXPLORE_ITEMS: readonly ExploreItem[] = EXPLORE.map(cell => ({
  id: cell.id,
  post: cell.post,
  seed: cell.art.seed,
  label: formatMessage(STRINGS.exploreCell, {
    name: person(cell.post.authorId).name,
  }),
}));
export const EXPLORE_BLOCKS: readonly ExploreItem[][] = chunk(EXPLORE_ITEMS, 9);

function Separator(): React.JSX.Element {
  const a = useAstryx();
  return <View style={{height: gridGutter(a)}} />;
}

function SearchResults({query}: {query: string}): React.JSX.Element {
  const s = useScreenStyles();
  const nav = usePhotoNav();
  const scroll = useScreenScrollProps();
  const emptyStyle = useScreenContentStyle(s.center);
  const q = query.trim().toLowerCase().replace(/^[@#]/, '');
  const people = PEOPLE.filter(
    item => item.name.toLowerCase().includes(q) || item.handle.includes(q),
  );
  const tags = TAG_COUNTS.filter(item => item.tag.includes(q));
  if (people.length === 0 && tags.length === 0) {
    return (
      <ScrollView
        {...scroll}
        contentContainerStyle={emptyStyle}
        testID="photo-search-results">
        <EmptyNote
          title={formatMessage(STRINGS.noResults, {query: query.trim()})}
          body={STRINGS.noResultsBody}
        />
      </ScrollView>
    );
  }
  return (
    <ScrollView {...scroll} testID="photo-search-results">
      {people.length ? (
        <View style={s.section}>
          <Text type="label" color="secondary">
            {STRINGS.peopleResults}
          </Text>
        </View>
      ) : null}
      {people.map(item => (
        <Item
          key={item.id}
          label={item.handle}
          description={item.name}
          startContent={<Avatar name={item.name} size="md" tooltip={false} />}
          onClick={() => nav.openPerson(item.id)}
          id={`photo-search-person-${item.id}`}
        />
      ))}
      {tags.length ? (
        <View style={s.section}>
          <Text type="label" color="secondary">
            {STRINGS.tagResults}
          </Text>
        </View>
      ) : null}
      {tags.map(item => (
        <Item
          key={item.tag}
          label={`#${item.tag}`}
          description={formatMessage(STRINGS.tagPosts, {
            count: compactCount(item.count),
          })}
          onClick={() => nav.openTag(item.tag)}
          id={`photo-search-tag-${item.tag}`}
        />
      ))}
    </ScrollView>
  );
}

function ExploreGrid(): React.JSX.Element {
  const nav = usePhotoNav();
  const scroll = useScreenScrollProps();
  const {width} = useWindowDimensions();
  const open = useCallback(
    (item: ExploreItem) => nav.openPost(item.post.id),
    [nav],
  );
  return (
    <FlatList
      {...scroll}
      testID="photo-explore"
      accessibilityLabel={STRINGS.explore}
      data={EXPLORE_BLOCKS}
      keyExtractor={(_, index) => `block-${index}`}
      ItemSeparatorComponent={Separator}
      renderItem={({item, index}) => (
        <ExploreBlock
          items={item}
          width={width}
          flip={index % 2 === 1}
          onOpen={open}
        />
      )}
      initialNumToRender={3}
      windowSize={5}
    />
  );
}

export function SearchScreen(): React.JSX.Element {
  const a = useAstryx();
  const [query, setQuery] = useState('');
  const options = useMemo(
    () =>
      stackHeaderOptions({
        search: (
          <StackHeaderSearch
            {...searchBarOptions(a, {
              placeholder: STRINGS.searchPlaceholder,
              // M4: Cancel, close and an empty blur end search and restore the full list.
              onQueryChange: setQuery,
            })}
          />
        ),
      }),
    [a],
  );
  return (
    <ScreenView options={options} testID="photo-search">
      {query.trim() ? <SearchResults query={query} /> : <ExploreGrid />}
    </ScreenView>
  );
}

/** A tag's grid: every post whose caption carries the tag, three across. */
export function TagScreen({
  route,
}: StackScreenProps<PhotoStackParams, 'Tag'>): React.JSX.Element {
  const s = useScreenStyles();
  const nav = usePhotoNav();
  const scroll = useScreenScrollProps();
  const {width} = useWindowDimensions();
  const tag = route.params?.tag ?? '';
  const items = useMemo(() => {
    const posts = [...FEED, ...EXPLORE.map(cell => cell.post)].filter(post =>
      post.caption.toLowerCase().includes(`#${tag.toLowerCase()}`),
    );
    return posts.map(post => ({
      id: post.id,
      post,
      seed: post.media[0]!.seed,
      label: formatMessage(STRINGS.exploreCell, {
        name: person(post.authorId).name,
      }),
    }));
  }, [tag]);
  const open = useCallback(
    (item: ExploreItem) => nav.openPost(item.post.id),
    [nav],
  );
  return (
    <View style={s.screen} testID="photo-tag">
      <FlatList
        {...scroll}
        data={chunk(items, 3)}
        keyExtractor={(_, index) => `row-${index}`}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View style={s.section}>
            <Text color="secondary">
              {formatMessage(STRINGS.tagPosts, {count: items.length})}
            </Text>
          </View>
        }
        renderItem={({item}) => (
          <GridRow items={item} width={width} onOpen={open} />
        )}
      />
    </View>
  );
}
