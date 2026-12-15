// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Search (pushed from Home's header): the library SearchInput at the top of the page, focused as the page opens (the
 * keyboard comes up with it), so the field is the first thing in the accessibility tree before any tap; on iOS Cancel
 * trails it while it is focused and leaves the page (Social apps' pushed search); on Android its leading Back does.
 * Results filter as the person types (rulebook R34). Empty, it shows recent people; with a query, matching people,
 * groups and posts as library Items.
 * M4: it was the native header search bar, which on iOS 26 trails a Close (×) glyph instead of Cancel, waits for a tap
 * to focus and stays out of the accessibility tree until then in an inline-title bar.
 */
import React, {useMemo, useState} from 'react';
import {ScrollView, View} from 'react-native';
import {Avatar, Item, Text} from '@astryxdesign/react-native';
import {SearchInput} from '../../../../sdk-transition/root';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {FEED, GROUPS, ME, PEOPLE, person} from '../data';
import {useSocialNav} from '../routes';
import {STRINGS} from '../strings';
import {useScreenStyles} from '../styles';
import {groupMeta} from './GroupsScreen';
import {useNavigation, useScreenScrollProps} from '../../../../nav';

/** What a query finds (pure; exported for tests). */
export function searchAll(query: string): {
  people: typeof PEOPLE;
  groups: typeof GROUPS;
  posts: typeof FEED;
} {
  const q = query.trim().toLowerCase();
  if (!q) {
    return {people: [], groups: [], posts: []};
  }
  return {
    people: PEOPLE.filter(
      item => item.id !== ME.id && item.name.toLowerCase().includes(q),
    ),
    groups: GROUPS.filter(item => item.name.toLowerCase().includes(q)),
    posts: FEED.filter(post => post.text.toLowerCase().includes(q)).slice(0, 8),
  };
}

const useSearchStyles = createStyles(a => ({
  // A plain list page on the surface fill, so the field's muted capsule reads (Neutral's muted fill is the body's).
  page: {flex: 1, backgroundColor: a.tokens.color.backgroundSurface},
  field: {
    paddingHorizontal: a.tokens.space.s4,
    paddingTop: a.tokens.space.s2,
    paddingBottom: a.tokens.space.s2,
  },
}));

export function SearchScreen(): React.JSX.Element {
  const s = useScreenStyles();
  const m = useSearchStyles();
  const nav = useSocialNav();
  const navigation = useNavigation();
  const scroll = useScreenScrollProps();
  const [query, setQuery] = useState('');
  const found = useMemo(() => searchAll(query), [query]);
  const isEmpty =
    query.trim() !== '' &&
    found.people.length + found.groups.length + found.posts.length === 0;
  const heading = (label: string) => (
    <View style={s.section}>
      <Text type="label" weight="semibold">
        {label}
      </Text>
    </View>
  );
  return (
    <View style={m.page} testID="social-search">
      <ScrollView
        {...scroll}
        style={m.page}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        <View style={m.field}>
          <SearchInput
            id="social-search-field"
            label={STRINGS.searchTitle}
            placeholder={STRINGS.searchPlaceholder}
            value={query}
            onChange={setQuery}
            hasAutoFocus
            onCancel={() => navigation.goBack()}
          />
        </View>
        {query.trim() === '' ? (
          <View>
            {heading(STRINGS.searchRecent)}
            {PEOPLE.slice(2, 8).map(item => (
              <Item
                key={item.id}
                label={item.name}
                startContent={
                  <Avatar name={item.name} size={40} tooltip={false} />
                }
                onClick={() => nav.openProfile(item.id)}
                id={`social-search-recent-${item.id}`}
              />
            ))}
          </View>
        ) : null}
        {isEmpty ? (
          <View style={s.section} testID="social-search-empty">
            <Text weight="semibold">
              {formatMessage(STRINGS.noResults, {query: query.trim()})}
            </Text>
            <Text color="secondary">{STRINGS.noResultsBody}</Text>
          </View>
        ) : null}
        {found.people.length ? heading(STRINGS.searchPeople) : null}
        {found.people.map(item => (
          <Item
            key={item.id}
            label={item.name}
            description={item.city}
            startContent={<Avatar name={item.name} size={40} tooltip={false} />}
            onClick={() => nav.openProfile(item.id)}
            id={`social-search-person-${item.id}`}
          />
        ))}
        {found.groups.length ? heading(STRINGS.searchGroups) : null}
        {found.groups.map(item => (
          <Item
            key={item.id}
            label={item.name}
            description={groupMeta(item)}
            startContent={
              <Avatar
                name={item.name}
                size={40}
                shape="rounded"
                tooltip={false}
              />
            }
            onClick={() => nav.openGroup(item.id)}
            id={`social-search-group-${item.id}`}
          />
        ))}
        {found.posts.length ? heading(STRINGS.searchPosts) : null}
        {found.posts.map(post => (
          <Item
            key={post.id}
            label={post.text}
            labelLines={2}
            description={person(post.authorId).name}
            startContent={
              <Avatar
                name={person(post.authorId).name}
                size={40}
                tooltip={false}
              />
            }
            onClick={() => nav.openComments(post.id, {showPost: true})}
            id={`social-search-post-${post.id}`}
          />
        ))}
      </ScrollView>
    </View>
  );
}
