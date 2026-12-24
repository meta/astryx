// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Search (the Search tab, under the native large title) and Tag (`Tag`, pushed: the threads with one #tag).
 *
 * Search uses the library SearchInput in the content, as a text-feed app does (a magnifier, the query, a clear
 * button, and on iOS an animated Cancel while editing; Material 3's search bar on Android). Results filter as you type
 * (rulebook R34): profiles (PersonRow) then threads (FeedItem). With no query it shows follow suggestions and trending
 * tags (library Items that open the tag). The list dismisses the keyboard on drag (R36).
 */
import React, {useMemo, useState} from 'react';
import {FlatList, View} from 'react-native';
import {Icon, Item, Text} from '@astryxdesign/react-native';
import {SearchInput} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {
  compactCount,
  PEOPLE,
  searchPeople,
  searchPosts,
  TRENDING,
} from '../data';
import type {Person, Post} from '../data';
import {useTextFeedNav} from '../routes';
import type {TextFeedStackParams} from '../routes';
import {forYouFeed, useTextFeedStore} from '../store';
import {STRINGS} from '../strings';
import {EmptyNote} from '../components/EmptyNote';
import {FeedItem} from '../components/FeedItem';
import {PersonRow} from '../components/PersonRow';
import {useScreenScrollProps} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';
import {FULL_WIDTH_ROW} from '../../../shared/rows';

/** One row of Search's list. */
export type SearchRow =
  | {readonly kind: 'label'; readonly key: string; readonly label: string}
  | {readonly kind: 'person'; readonly key: string; readonly person: Person}
  | {readonly kind: 'post'; readonly key: string; readonly post: Post}
  | {
      readonly kind: 'tag';
      readonly key: string;
      readonly tag: string;
      readonly count: number;
    };

/** Search's rows for a query (pure; exported for tests). */
export function searchRows(
  query: string,
  following: Readonly<Record<string, boolean>>,
  posts: readonly Post[],
): SearchRow[] {
  if (!query.trim()) {
    const suggestions = PEOPLE.filter(item => !following[item.id]).slice(0, 5);
    return [
      {kind: 'label', key: 'label-suggested', label: STRINGS.suggested},
      ...suggestions.map(item => ({
        kind: 'person' as const,
        key: `person-${item.id}`,
        person: item,
      })),
      {kind: 'label', key: 'label-trending', label: STRINGS.trending},
      ...TRENDING.map(item => ({
        kind: 'tag' as const,
        key: `tag-${item.tag}`,
        tag: item.tag,
        count: item.count,
      })),
    ];
  }
  const people = searchPeople(query);
  const found = searchPosts(query, posts);
  return [
    ...(people.length > 0
      ? [
          {
            kind: 'label' as const,
            key: 'label-profiles',
            label: STRINGS.profiles,
          },
        ]
      : []),
    ...people.map(item => ({
      kind: 'person' as const,
      key: `person-${item.id}`,
      person: item,
    })),
    ...(found.length > 0
      ? [
          {
            kind: 'label' as const,
            key: 'label-posts',
            label: STRINGS.postsLabel,
          },
        ]
      : []),
    ...found.map(post => ({
      kind: 'post' as const,
      key: `post-${post.id}`,
      post,
    })),
  ];
}

const useSearchStyles = createStyles(a => ({
  screen: {flex: 1, backgroundColor: a.tokens.color.backgroundBody},
  field: {
    paddingHorizontal: a.tokens.space.s4,
    paddingBottom: a.tokens.space.s2,
  },
  label: {
    paddingHorizontal: a.tokens.space.s4,
    paddingTop: a.tokens.space.s4,
    paddingBottom: a.tokens.space.s1,
  },
}));

export function SearchScreen(): React.JSX.Element {
  const s = useSearchStyles();
  const nav = useTextFeedNav();
  const scroll = useScreenScrollProps();
  const {state, posts} = useTextFeedStore();
  const [query, setQuery] = useState('');
  const feed = useMemo(() => forYouFeed(state, posts), [state, posts]);
  const rows = useMemo(
    () => searchRows(query, state.following, feed),
    [query, state.following, feed],
  );
  return (
    <View style={s.screen} testID="threads-search" collapsable={false}>
      <FlatList<SearchRow>
        {...scroll}
        testID="threads-search-list"
        keyboardShouldPersistTaps="handled"
        data={rows}
        extraData={state}
        keyExtractor={row => row.key}
        ListHeaderComponent={
          <View style={s.field}>
            <SearchInput
              label={STRINGS.searchLabel}
              placeholder={STRINGS.searchPlaceholder}
              value={query}
              onChange={setQuery}
              id="threads-search-field"
            />
          </View>
        }
        renderItem={({item}) => {
          switch (item.kind) {
            case 'label':
              return (
                <View style={s.label}>
                  <Text type="label" weight="semibold" color="secondary">
                    {item.label}
                  </Text>
                </View>
              );
            case 'person':
              return <PersonRow who={item.person} />;
            case 'post':
              return <FeedItem post={item.post} canHide={false} />;
            case 'tag':
              return (
                <Item
                  {...FULL_WIDTH_ROW}
                  id={`threads-trending-${item.tag}`}
                  label={`#${item.tag}`}
                  description={formatMessage(STRINGS.trendingCount, {
                    count: compactCount(item.count),
                  })}
                  startContent={<Icon icon="tag" color="secondary" />}
                  onClick={() => nav.openTag(item.tag)}
                />
              );
          }
        }}
        ListEmptyComponent={
          <EmptyNote
            title={formatMessage(STRINGS.noResults, {query: query.trim()})}
            body={STRINGS.noResultsBody}
            testID="threads-search-empty"
          />
        }
      />
    </View>
  );
}

export function TagScreen({
  route,
}: StackScreenProps<TextFeedStackParams, 'Tag'>): React.JSX.Element {
  const s = useSearchStyles();
  const scroll = useScreenScrollProps();
  const {state, posts} = useTextFeedStore();
  const tag = route.params.tag.toLocaleLowerCase();
  const tagged = useMemo(
    () =>
      posts.filter(
        post =>
          post.parentId === undefined &&
          post.text.toLocaleLowerCase().includes(`#${tag}`),
      ),
    [posts, tag],
  );
  return (
    <View style={s.screen} testID={`threads-tag-${tag}`}>
      <FlatList<Post>
        {...scroll}
        data={tagged}
        extraData={state}
        keyExtractor={post => post.id}
        renderItem={({item}) => <FeedItem post={item} canHide={false} />}
        ListEmptyComponent={
          <EmptyNote title={STRINGS.tagEmpty} testID="threads-tag-empty" />
        }
      />
    </View>
  );
}
