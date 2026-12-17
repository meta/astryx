// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Activity (the Activity tab, under the native large title): what happened to your threads. A library TokenGroup
 * (single choice, scrolling) filters All / Follows / Replies / Mentions / Quotes / Reposts. Each row is the person's
 * avatar with the library Badge's glyph for what they did (a filled heart, a reply bubble, a person, a repost…),
 * the library RichText with their handle as its lead run ("ada.brooks liked your thread"), the time, the post it is
 * about, and on a follow a Follow back button. A row opens the post (or, for a follow, the person) through the
 * library's row press model. Visiting the tab clears its badge.
 */
import React, {useCallback, useMemo, useState} from 'react';
import {FlatList, View} from 'react-native';
import {
  Avatar,
  Button,
  Token,
  TokenGroup,
  Badge,
  Text,
  Timestamp,
} from '@astryxdesign/react-native';
import {RichText} from '../../../../local-components/RichText';
import type {IconName} from '@astryxdesign/react-native';
import {Pressable, useRowPressFeedback} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {ACTIVITY, ago, person} from '../data';
import type {Activity, ActivityKind} from '../data';
import {useTextFeedNav} from '../routes';
import {useTextFeedStore} from '../store';
import {STRINGS} from '../strings';
import {EmptyNote} from '../components/EmptyNote';
import {useFocusEffect, useScreenScrollProps} from '../../../../nav';

export type ActivityFilter =
  'all' | 'follow' | 'reply' | 'mention' | 'quote' | 'repost';
export const ACTIVITY_FILTERS: ReadonlyArray<{
  readonly value: ActivityFilter;
  readonly label: string;
}> = [
  {value: 'all', label: STRINGS.filterAll},
  {value: 'follow', label: STRINGS.filterFollows},
  {value: 'reply', label: STRINGS.filterReplies},
  {value: 'mention', label: STRINGS.filterMentions},
  {value: 'quote', label: STRINGS.filterQuotes},
  {value: 'repost', label: STRINGS.filterReposts},
];

/** Each kind's badge: its glyph, its colour and its words. */
export const ACTIVITY_LOOK: Readonly<
  Record<
    ActivityKind,
    {
      glyph: IconName;
      variant: 'neutral' | 'info' | 'success' | 'warning' | 'error';
      verb: string;
    }
  >
> = {
  like: {glyph: 'heartFill', variant: 'error', verb: STRINGS.verbLike},
  reply: {glyph: 'comment', variant: 'info', verb: STRINGS.verbReply},
  follow: {glyph: 'person', variant: 'neutral', verb: STRINGS.verbFollow},
  mention: {glyph: 'send', variant: 'success', verb: STRINGS.verbMention},
  quote: {glyph: 'compose', variant: 'warning', verb: STRINGS.verbQuote},
  repost: {glyph: 'repeat', variant: 'success', verb: STRINGS.verbRepost},
};

export function filterActivity(
  items: readonly Activity[],
  filter: ActivityFilter,
): Activity[] {
  return filter === 'all'
    ? [...items]
    : items.filter(item => item.kind === filter);
}

const useActivityStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    screen: {flex: 1, backgroundColor: color.backgroundBody},
    // The filter chips start on the 16 pt/dp page gutter, the title's and the avatars' edge.
    chips: {paddingVertical: space.s2, paddingHorizontal: space.s4},
    surface: {backgroundColor: color.backgroundBody},
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: space.s3,
      paddingHorizontal: space.s4,
      paddingVertical: space.s3,
      borderBottomWidth: a.tokens.size.borderWidth,
      borderBottomColor: color.border,
    },
    words: {flex: 1, gap: space.s0_5},
    line: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'baseline',
      gap: space.s1,
    },
  };
});

function ActivityRow({item}: {item: Activity}): React.JSX.Element {
  const s = useActivityStyles();
  const nav = useTextFeedNav();
  const row = useRowPressFeedback();
  const {state, dispatch, findPost} = useTextFeedStore();
  const who = person(item.personId);
  const look = ACTIVITY_LOOK[item.kind];
  const post = item.postId !== undefined ? findPost(item.postId) : undefined;
  const isFollowing = state.following[who.id] === true;
  const testID = `threads-activity-${item.id}`;
  return (
    <Pressable
      {...row.pressableProps}
      onPress={() => {
        row.release();
        if (post) {
          nav.openThread(post.id);
        } else {
          nav.openPerson(who.id);
        }
      }}
      accessibilityRole="button"
      accessibilityLabel={
        post
          ? `${who.handle} ${look.verb}, ${post.text}`
          : `${who.handle} ${look.verb}`
      }
      // The row is one element for screen readers, so Follow back is also its action (rulebook R25).
      {...(item.kind === 'follow'
        ? {
            accessibilityActions: [
              {name: 'activate'},
              {
                name: 'follow',
                label: isFollowing
                  ? STRINGS.followingButton
                  : STRINGS.followBack,
              },
            ],
            onAccessibilityAction: (event: {
              nativeEvent: {actionName: string};
            }) => {
              if (event.nativeEvent.actionName === 'follow') {
                dispatch({type: 'toggleFollow', personId: who.id});
              } else {
                nav.openPerson(who.id);
              }
            },
          }
        : null)}
      style={s.surface}
      testID={testID}>
      {pressState => (
        <>
          {row.layer(pressState)}
          <View style={s.row}>
            <Badge
              glyph={look.glyph}
              variant={look.variant}
              placement="bottom-end"
              id={`${testID}-badge`}>
              <Avatar name={who.name} size="md" tooltip={false} />
            </Badge>
            <View style={s.words}>
              <View style={s.line}>
                <RichText lead={who.handle} entities={[]}>
                  {look.verb}
                </RichText>
                <Timestamp
                  value={ago(item.minutesAgo)}
                  format="relative_short"
                  hasTooltip={false}
                  type="supporting"
                  color="secondary"
                />
              </View>
              {post ? (
                <Text color="secondary" maxLines={2}>
                  {post.text}
                </Text>
              ) : null}
            </View>
            {item.kind === 'follow' ? (
              <Button
                label={
                  isFollowing ? STRINGS.followingButton : STRINGS.followBack
                }
                variant={isFollowing ? 'secondary' : 'primary'}
                size="sm"
                onClick={() =>
                  dispatch({type: 'toggleFollow', personId: who.id})
                }
                id={`${testID}-follow`}
              />
            ) : null}
          </View>
        </>
      )}
    </Pressable>
  );
}

export function ActivityScreen(): React.JSX.Element {
  const s = useActivityStyles();
  const scroll = useScreenScrollProps();
  const {state, dispatch} = useTextFeedStore();
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const items = useMemo(() => filterActivity(ACTIVITY, filter), [filter]);
  useFocusEffect(
    useCallback(() => {
      dispatch({type: 'readActivity'});
    }, [dispatch]),
  );
  return (
    <View style={s.screen} testID="threads-activity" collapsable={false}>
      <FlatList<Activity>
        {...scroll}
        testID="threads-activity-list"
        data={items}
        extraData={state.following}
        keyExtractor={item => item.id}
        ListHeaderComponent={
          <View style={s.chips}>
            <TokenGroup
              label={STRINGS.activityFilters}
              type="single"
              layout="scroll"
              value={[filter]}
              onChange={value =>
                setFilter((value[0] as ActivityFilter | undefined) ?? 'all')
              }
              id="threads-activity-filters">
              {ACTIVITY_FILTERS.map(option => (
                <Token
                  key={option.value}
                  label={option.label}
                  value={option.value}
                  variant="filter"
                  id={`threads-activity-filter-${option.value}`}
                />
              ))}
            </TokenGroup>
          </View>
        }
        renderItem={({item}) => <ActivityRow item={item} />}
        ListEmptyComponent={
          <EmptyNote
            title={STRINGS.activityEmpty}
            testID="threads-activity-empty"
          />
        }
      />
    </View>
  );
}
