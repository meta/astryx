// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PostRow: one post in a feed or a thread — the avatar column (the author's avatar, the thread line above and below
 * it, and under a root with replies a small cluster of the repliers' avatars), then the name, the time and the More
 * menu, the words (the library ExpandableText: @mentions, #tags and links as pressable spans, "… more" after six
 * lines), the photos, a quoted post and the action row.
 *
 * Press model (rulebook R1, R2, R6): the row is the library Pressable with the library's row press model
 * (`useRowPressFeedback`: the highlight after the onset, cancelled by travel, a scroll or a claim — the press controller)
 * and opens the post's thread; a touch-and-hold opens the post's context menu instead (the library ContextMenu, which
 * cancels the row's press once the hold is recognised). The avatar, the name, the time, the spans, the photos, the quote
 * and the action buttons are their own press targets on top of it. For screen readers the row is not one element (its
 * buttons stay reachable); the time is the "Open thread" button.
 */
import React from 'react';
import {View} from 'react-native';
import {
  Avatar,
  AvatarGroup,
  Button,
  Divider,
  MoreMenu,
  Text,
  Timestamp,
  useAstryx,
} from '@astryxdesign/react-native';
import {ExpandableText} from '../../../../local-components/ExpandableText';
import {ThreadConnector} from '../../../../local-components/ThreadConnector';
import type {RichTextEntity} from '../../../../local-components/RichText';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {
  Pressable,
  STACK_AT_TEXT_SCALE,
  useRowPressFeedback,
} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {ago, person} from '../data';
import type {Post} from '../data';
import {useTextFeedNav} from '../routes';
import {useTextFeedStore} from '../store';
import {STRINGS} from '../strings';
import {PressableArea} from '../_standins/PressableArea';
import {AuthorAvatar} from './AuthorAvatar';
import {PostActions} from './PostActions';
import {PostMedia} from './PostMedia';
import {PostContextMenu, usePostMenuItems} from './PostMenu';
import {QuotePost} from './QuotePost';

export const POST_LINES = 6;
/** At accessibility text sizes each line holds a few words, so the words keep twice the lines before "… more". */
export const POST_LINES_LARGE_TEXT = 12;

/** The smallest share of its requested size the handle may shrink to (at accessibility sizes: 75%, never smaller). */
export const SHRINK_FLOOR = 0.75;

/**
 * The handle at accessibility text sizes: one line that shrinks to fit, never below 75% of the requested size
 * (SHRINK_FLOOR), and only then cuts; a handle has no word break, so wrapping would split it mid-word ("ada.brook|s")
 * (pure; exported for tests). Null at the regular sizes.
 */
export function handleFit(
  textScale: number,
): {hasShrinkToFit: true; minimumScale: number} | null {
  if (textScale < STACK_AT_TEXT_SCALE) {
    return null;
  }
  return {hasShrinkToFit: true, minimumScale: SHRINK_FLOOR};
}
/** Which spans in a post's words are pressable. */
export const POST_ENTITIES: ReadonlyArray<'mention' | 'hashtag' | 'link'> = [
  'mention',
  'hashtag',
  'link',
];
/** At most this many repliers' avatars sit under a root. */
export const REPLIER_FACES = 3;

export const usePostRowStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    surface: {backgroundColor: a.tokens.color.backgroundBody},
    row: {flexDirection: 'row', paddingHorizontal: space.s4, gap: space.s3},
    content: {
      flex: 1,
      paddingTop: space.s3,
      paddingBottom: space.s3,
      gap: space.s1_5,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      marginEnd: -space.s2,
    },
    name: {flexShrink: 1},
    nameFill: {marginEnd: 'auto'},
    time: {marginEnd: 'auto'},
    timeUnder: {alignSelf: 'flex-start'},
    replying: {flexDirection: 'row', alignItems: 'center', gap: space.s1},
    hidden: {padding: space.s4, gap: space.s1, alignItems: 'flex-start'},
  };
});

export interface PostRowProps {
  post: Post;
  /** The thread line comes in from the post above (this post continues or answers it). */
  lineAbove?: boolean;
  /** The thread line goes on to the post below. */
  lineBelow?: boolean;
  /** People who replied, drawn as a small cluster at the end of the line under a root. */
  repliers?: readonly string[];
  /** Show "Replying to @name" above the words (the Profile's Replies tab). */
  showReplyingTo?: boolean;
  /** The post sits in a feed (its menu can hide it). */
  canHide?: boolean;
  hasDivider?: boolean;
  testID?: string;
}

export function PostRow({
  post,
  lineAbove = false,
  lineBelow = false,
  repliers,
  showReplyingTo = false,
  canHide = false,
  hasDivider = true,
  testID = `threads-post-${post.id}`,
}: PostRowProps): React.JSX.Element {
  const s = usePostRowStyles();
  // At accessibility text sizes the time goes under the handle (beside it, the handle shrank to two letters).
  const {textScale} = useAstryx();
  const isLargeText = textScale >= STACK_AT_TEXT_SCALE;
  const nav = useTextFeedNav();
  const menuFor = usePostMenuItems();
  const {findPost} = useTextFeedStore();
  const row = useRowPressFeedback();
  const author = person(post.authorId);
  const items = menuFor(post, canHide);
  const parent =
    post.parentId !== undefined ? findPost(post.parentId) : undefined;
  const faces = lineBelow ? [] : (repliers ?? []).slice(0, REPLIER_FACES);
  const onEntityPress = (entity: RichTextEntity) => {
    if (entity.kind === 'mention') {
      nav.openHandle(entity.value);
    } else if (entity.kind === 'hashtag') {
      nav.openTag(entity.value);
    }
  };
  const open = () => {
    row.release();
    nav.openThread(post.id);
  };
  const time = ago(post.minutesAgo);
  const timeLink = (
    <PressableArea
      style={isLargeText ? s.timeUnder : s.time}
      onPress={() => nav.openThread(post.id)}
      accessibilityLabel={formatMessage(STRINGS.openThread, {
        name: author.name,
      })}
      testID={`${testID}-time`}>
      <Timestamp
        value={time}
        format="relative_short"
        hasTooltip={false}
        type="supporting"
        color="secondary"
      />
    </PressableArea>
  );

  return (
    <View testID={testID}>
      <PostContextMenu items={items} id={`${testID}-menu-area`}>
        <Pressable
          {...row.pressableProps}
          onPress={open}
          accessible={false}
          style={s.surface}
          testID={`${testID}-row`}>
          {state => (
            <>
              {row.layer(state)}
              <View style={s.row}>
                <ThreadConnector
                  above={lineAbove}
                  below={lineBelow || faces.length > 0}
                  insetTop={3}
                  insetBottom={lineBelow ? 0 : 3}
                  id={`${testID}-line`}
                  footer={
                    faces.length > 0 ? (
                      <View
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                        testID={`${testID}-repliers`}>
                        <AvatarGroup size="xsm">
                          {faces.map(id => (
                            <Avatar
                              key={id}
                              name={person(id).name}
                              tooltip={false}
                            />
                          ))}
                        </AvatarGroup>
                      </View>
                    ) : null
                  }>
                  <AuthorAvatar
                    personId={post.authorId}
                    testID={`${testID}-avatar`}
                  />
                </ThreadConnector>
                <View style={s.content}>
                  <View style={s.header}>
                    <PressableArea
                      style={isLargeText ? [s.name, s.nameFill] : s.name}
                      onPress={() => nav.openPerson(author.id)}
                      accessibilityLabel={author.name}
                      testID={`${testID}-name`}>
                      <Text
                        type="label"
                        weight="semibold"
                        maxLines={1}
                        {...handleFit(textScale)}
                        id={`${testID}-handle`}>
                        {author.handle}
                      </Text>
                    </PressableArea>
                    {isLargeText ? null : timeLink}
                    <MoreMenu
                      label={STRINGS.moreOptions}
                      variant="ghost"
                      size="sm"
                      alignment="end"
                      items={items}
                      id={`${testID}-more`}
                    />
                  </View>
                  {isLargeText ? timeLink : null}
                  {showReplyingTo && parent ? (
                    <View style={s.replying}>
                      <Text type="supporting" color="secondary">
                        {formatMessage(STRINGS.replyingTo, {
                          handle: person(parent.authorId).handle,
                        })}
                      </Text>
                    </View>
                  ) : null}
                  {post.text ? (
                    <ExpandableText
                      maxLines={
                        isLargeText ? POST_LINES_LARGE_TEXT : POST_LINES
                      }
                      moreLabel={STRINGS.more}
                      entities={POST_ENTITIES}
                      onEntityPress={onEntityPress}
                      id={`${testID}-text`}>
                      {post.text}
                    </ExpandableText>
                  ) : null}
                  <PostMedia
                    postId={post.id}
                    authorName={author.name}
                    media={post.media}
                    testID={testID}
                  />
                  {post.quoteId !== undefined ? (
                    <QuotePost
                      post={findPost(post.quoteId)}
                      testID={`${testID}-quote`}
                    />
                  ) : null}
                  <PostActions post={post} testID={testID} />
                </View>
              </View>
            </>
          )}
        </Pressable>
      </PostContextMenu>
      {hasDivider && !lineBelow ? <Divider /> : null}
    </View>
  );
}

/** A hidden post's place in a feed: what happened and Undo, in place (rulebook R38). */
export function HiddenPost({post}: {post: Post}): React.JSX.Element {
  const s = usePostRowStyles();
  const {dispatch} = useTextFeedStore();
  return (
    <View testID={`threads-post-${post.id}-hidden`}>
      <View style={s.hidden}>
        <Text weight="semibold">{STRINGS.hiddenTitle}</Text>
        <Text color="secondary">{STRINGS.hiddenBody}</Text>
        <Button
          label={STRINGS.undo}
          variant="secondary"
          size="sm"
          onClick={() => dispatch({type: 'unhide', postId: post.id})}
          id={`threads-post-${post.id}-undo`}
        />
      </View>
      <Divider />
    </View>
  );
}
