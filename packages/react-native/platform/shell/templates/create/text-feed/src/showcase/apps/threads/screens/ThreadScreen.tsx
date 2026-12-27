// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Thread (`Thread`, pushed): the post in full and its replies.
 *
 * - Above it, the posts it answers (its ancestors), joined to it by the thread line.
 * - The post itself, expanded: a larger avatar and name, the words at the large type as selectable prose (the library
 *   RichText `isSelectable`: a hold selects and copies, rulebook R35 — so this post has no context menu, R12; its More
 *   menu carries the actions), its photos and quote, the full date (library Timestamp) and the action row.
 * - The replies below, nested: each reply is followed by the replies to it, and the thread line runs from a reply's
 *   avatar down to the next reply's avatar wherever that one answers it — continuously, across rows of any height.
 * - A "Reply to @name…" bar at the bottom opens the compose sheet replying to the post (HIG: a compose surface is a
 *   sheet, not an inline field here).
 */
import React, {useMemo} from 'react';
import {FlatList, View} from 'react-native';
import {
  Avatar,
  Divider,
  MoreMenu,
  Text,
  Timestamp,
  useAstryx,
} from '@astryxdesign/react-native';
import {RichText} from '../../../../local-components/RichText';
import {ThreadConnector} from '../../../../local-components/ThreadConnector';
import type {RichTextEntity} from '../../../../local-components/RichText';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useComposer} from '../compose';
import {ago, ME, person} from '../data';
import type {Post} from '../data';
import {useTextFeedNav} from '../routes';
import type {TextFeedStackParams} from '../routes';
import {repliesTo, useTextFeedStore} from '../store';
import {STRINGS} from '../strings';
import {EmptyNote} from '../components/EmptyNote';
import {AuthorAvatar} from '../components/AuthorAvatar';
import {PostActions} from '../components/PostActions';
import {PostMedia} from '../components/PostMedia';
import {usePostMenuItems} from '../components/PostMenu';
import {POST_ENTITIES, PostRow} from '../components/PostRow';
import {QuotePost} from '../components/QuotePost';
import {PressableArea} from '../_standins/PressableArea';
import {useScreenScrollProps} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

/** A reply in the thread's list, with whether the line joins it to the row above and below. */
export interface ThreadRow {
  readonly post: Post;
  readonly lineAbove: boolean;
  readonly lineBelow: boolean;
}

/**
 * The replies under a post, nested depth first: each reply, then the replies to it. The line joins two neighbouring
 * rows only when the lower one answers the upper one (pure; exported for tests).
 */
export function threadRows(
  posts: readonly Post[],
  postId: string,
): ThreadRow[] {
  const order: Post[] = [];
  const walk = (id: string) => {
    for (const reply of repliesTo(posts, id)) {
      order.push(reply);
      walk(reply.id);
    }
  };
  walk(postId);
  return order.map((post, index) => ({
    post,
    lineAbove: index > 0 && post.parentId === order[index - 1]!.id,
    lineBelow:
      index < order.length - 1 && order[index + 1]!.parentId === post.id,
  }));
}

/** The posts a reply answers, oldest first (pure; exported for tests). */
export function ancestorsOf(
  findPost: (id: string) => Post | undefined,
  post: Post,
): Post[] {
  const chain: Post[] = [];
  let parentId = post.parentId;
  while (parentId !== undefined) {
    const parent = findPost(parentId);
    if (!parent) {
      break;
    }
    chain.unshift(parent);
    parentId = parent.parentId;
  }
  return chain;
}

const useThreadStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    screen: {flex: 1, backgroundColor: color.backgroundBody},
    focus: {
      paddingHorizontal: space.s4,
      paddingTop: space.s3,
      paddingBottom: space.s3,
      gap: space.s3,
    },
    focusHeader: {flexDirection: 'row', alignItems: 'center', gap: space.s3},
    focusLine: {
      position: 'absolute',
      top: -space.s3,
      start: 0,
      end: 0,
      alignItems: 'center',
    },
    focusName: {flex: 1},
    focusMeta: {flexDirection: 'row', alignItems: 'center', gap: space.s1},
    repliesLabel: {paddingHorizontal: space.s4, paddingVertical: space.s3},
    replyBar: {
      borderTopWidth: a.tokens.size.borderWidth,
      borderTopColor: color.border,
      backgroundColor: color.backgroundSurface,
      paddingHorizontal: space.s4,
      paddingTop: space.s2,
      paddingBottom: space.s2,
    },
    replyField: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      borderRadius: a.tokens.radius.full,
      backgroundColor: color.backgroundMuted,
      paddingHorizontal: space.s3,
      minHeight: a.tokens.size.elementLg,
    },
    replyWords: {flex: 1},
  };
});

function FocusPost({
  post,
  hasLineAbove,
}: {
  post: Post;
  hasLineAbove: boolean;
}): React.JSX.Element {
  const s = useThreadStyles();
  const nav = useTextFeedNav();
  const menuFor = usePostMenuItems();
  const {findPost} = useTextFeedStore();
  const author = person(post.authorId);
  const testID = `threads-focus-${post.id}`;
  const onEntityPress = (entity: RichTextEntity) => {
    if (entity.kind === 'mention') {
      nav.openHandle(entity.value);
    } else if (entity.kind === 'hashtag') {
      nav.openTag(entity.value);
    }
  };
  return (
    <View testID={testID}>
      <View style={s.focus}>
        <View style={s.focusHeader}>
          <View>
            {hasLineAbove ? (
              <View style={s.focusLine}>
                <ThreadConnector above insetTop={3} id={`${testID}-line`} />
              </View>
            ) : null}
            <AuthorAvatar
              personId={post.authorId}
              size="lg"
              testID={`${testID}-avatar`}
            />
          </View>
          <View style={s.focusName}>
            <PressableArea
              onPress={() => nav.openPerson(author.id)}
              accessibilityLabel={author.name}
              testID={`${testID}-name`}>
              <Text weight="semibold">{author.handle}</Text>
            </PressableArea>
            <Text type="supporting" color="secondary">
              {author.name}
            </Text>
          </View>
          <MoreMenu
            label={STRINGS.moreOptions}
            variant="ghost"
            size="sm"
            alignment="end"
            items={menuFor(post, false)}
            id={`${testID}-more`}
          />
        </View>
        {post.text ? (
          <RichText
            type="large"
            entities={POST_ENTITIES}
            onEntityPress={onEntityPress}
            isSelectable
            id={`${testID}-text`}>
            {post.text}
          </RichText>
        ) : null}
        <PostMedia
          postId={post.id}
          authorName={author.name}
          media={post.media}
          testID={testID}
        />
        {post.quoteId !== undefined ? (
          <QuotePost post={findPost(post.quoteId)} testID={`${testID}-quote`} />
        ) : null}
        <View style={s.focusMeta}>
          <Timestamp
            value={ago(post.minutesAgo)}
            format="date_time"
            hasTooltip={false}
            type="supporting"
            color="secondary"
          />
        </View>
        <PostActions post={post} testID={testID} />
      </View>
      <Divider />
    </View>
  );
}

export function ThreadScreen({
  route,
}: StackScreenProps<TextFeedStackParams, 'Thread'>): React.JSX.Element {
  const a = useAstryx();
  const s = useThreadStyles();
  const scroll = useScreenScrollProps();
  const composer = useComposer();
  const {state, posts, findPost} = useTextFeedStore();
  const post = findPost(route.params.postId);
  const rows = useMemo(
    () => (post ? threadRows(posts, post.id) : []),
    [posts, post],
  );
  const ancestors = useMemo(
    () => (post ? ancestorsOf(findPost, post) : []),
    [findPost, post],
  );
  if (!post) {
    return (
      <EmptyNote
        title={STRINGS.threadMissing}
        testID="threads-thread-missing"
      />
    );
  }
  const author = person(post.authorId);
  return (
    <View style={s.screen} testID={`threads-thread-${post.id}`}>
      <FlatList<ThreadRow>
        {...scroll}
        testID="threads-thread-list"
        data={rows}
        extraData={state}
        keyExtractor={row => row.post.id}
        ListHeaderComponent={
          <View>
            {ancestors.map((item, index) => (
              <PostRow
                key={item.id}
                post={item}
                lineAbove={index > 0}
                lineBelow
                testID={`threads-ancestor-${item.id}`}
              />
            ))}
            <FocusPost post={post} hasLineAbove={ancestors.length > 0} />
            {rows.length > 0 ? (
              <View style={s.repliesLabel}>
                <Text type="label" weight="semibold">
                  {STRINGS.replies}
                </Text>
              </View>
            ) : null}
          </View>
        }
        renderItem={({item}) => (
          <PostRow
            post={item.post}
            lineAbove={item.lineAbove}
            lineBelow={item.lineBelow}
            testID={`threads-reply-${item.post.id}`}
          />
        )}
        ListEmptyComponent={
          <EmptyNote
            title={STRINGS.noReplies}
            body={STRINGS.noRepliesBody}
            testID="threads-thread-empty"
          />
        }
      />
      <View style={s.replyBar}>
        <PressableArea
          style={s.replyField}
          radius={a.tokens.radius.full}
          onPress={() => composer.open({kind: 'reply', postId: post.id})}
          accessibilityLabel={formatMessage(STRINGS.replyTo, {
            handle: author.handle,
          })}
          testID="threads-thread-reply">
          <Avatar name={ME.name} size="xsm" tooltip={false} />
          <View style={s.replyWords}>
            <Text color="secondary" maxLines={1}>
              {formatMessage(STRINGS.replyTo, {handle: author.handle})}
            </Text>
          </View>
        </PressableArea>
      </View>
    </View>
  );
}
