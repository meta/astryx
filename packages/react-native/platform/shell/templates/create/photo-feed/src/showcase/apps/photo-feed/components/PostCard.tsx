// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PostCard: one photo post, edge to edge — the header (avatar, name, place, More menu), the media (the library's Pager
 * for an album with the library's numeric PageDots as the "2/4" pill, double-tap to like with a heart burst, a
 * touch-and-hold for the post's menu through the library's ContextMenu), the action row (Like and Save animated
 * toggles, Comment and Share icon buttons, the library's PageDots centred), the likes line, the caption (the library's
 * ExpandableText with pressable @ and # entities led by the author as a mention, "… more"), the comments link and the time.
 *
 * One touch on the photo is one gesture (rulebook R1, R2): a double tap likes, a hold opens the menu (which cancels the
 * photo's own press), a sideways drag pages the album (and at the first page releases a back swipe). The menu's rows
 * are the More menu's rows (R11).
 */
import React, {useCallback, useMemo, useState} from 'react';
import {View} from 'react-native';
import {
  Avatar,
  Button,
  IconButton,
  MediaTheme,
  MoreMenu,
  STACK_AT_TEXT_SCALE,
  Text,
  Timestamp,
  useAstryx,
  useHaptics,
} from '@astryxdesign/react-native';
import {PageDots, Pager} from '../../../shared/Pager';
import {ExpandableText} from '../../../../local-components/ExpandableText';
import type {RichTextEntity} from '../../../../local-components/RichText';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {Pressable} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify} from '../chrome';
import {ago, compactCount, person} from '../data';
import type {Post} from '../data';
import {usePhotoNav} from '../routes';
import {postCounts, usePhotoStore} from '../store';
import {STRINGS} from '../strings';
import {ArtImage} from './ArtImage';
import {likeColor} from '../tokens';
import {HeartBurst, useDoubleTap} from '../_standins/DoubleTap';
import type {Burst, TapPoint} from '../_standins/DoubleTap';
import {IconToggle} from '../_standins/IconToggle';
import {PressableArea} from '../_standins/PressableArea';
import {PostContextMenu, usePostMenuItems} from './PostMenu';

const usePostStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    root: {paddingBottom: space.s4},
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      paddingStart: space.s3,
      paddingEnd: space.s2,
      paddingVertical: space.s2,
    },
    author: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      minHeight: a.tokens.size.elementLg,
    },
    authorWords: {flex: 1},
    // At accessibility sizes the avatar sits above the handle and place, so the handle has the header's whole width.
    authorStacked: {
      flexDirection: 'column',
      alignItems: 'flex-start',
      paddingVertical: space.s1,
    },
    authorWordsStacked: {alignSelf: 'stretch'},
    media: {position: 'relative'},
    count: {position: 'absolute', top: space.s3, end: space.s3},
    // The action glyphs sit about 16 pt from the edges (an 8 pt padding plus each 36 pt square's own), not 10.
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: space.s2,
      paddingTop: space.s1,
    },
    actionsStart: {flexDirection: 'row', alignItems: 'center'},
    actionsDots: {position: 'absolute', start: 0, end: 0, alignItems: 'center'},
    actionsEnd: {marginStart: 'auto'},
    words: {paddingHorizontal: space.s4, gap: space.s1},
    link: {alignSelf: 'flex-start'},
  };
});

export interface PostCardProps {
  post: Post;
  testID?: string;
}

/** The caption clamps after this many lines with "… more", as Instagram's feed does. */
export const CAPTION_LINES = 2;
/** At accessibility text sizes each line holds a few words, so the caption keeps twice the lines before "… more". */
export const CAPTION_LINES_LARGE_TEXT = 4;

/** The caption's collapsed lines at a text scale (pure; exported for tests). */
export function captionLines(textScale: number): number {
  return textScale >= STACK_AT_TEXT_SCALE
    ? CAPTION_LINES_LARGE_TEXT
    : CAPTION_LINES;
}

/** Whether the header stacks the avatar above the handle (pure; exported for tests): at accessibility text sizes. */
export function isAuthorStacked(textScale: number): boolean {
  return textScale >= STACK_AT_TEXT_SCALE;
}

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

export function PostCard({
  post,
  testID = `photo-post-${post.id}`,
}: PostCardProps): React.JSX.Element {
  const a = useAstryx();
  const s = usePostStyles();
  const haptics = useHaptics();
  const notify = useNotify();
  const nav = usePhotoNav();
  const menuFor = usePostMenuItems();
  const {state, dispatch} = usePhotoStore();
  const author = person(post.authorId);
  const counts = postCounts(state, post);
  // Pages are numbered from 1 (the library Pager's and PageDots' shared value).
  const [page, setPage] = useState(1);
  const [bursts, setBursts] = useState<Burst[]>([]);

  const isLiked = counts.isLiked;
  const onDoubleTap = useCallback(
    (point: TapPoint) => {
      // The `toggle` moment only when the like changes (a second double-tap never unlikes and plays nothing).
      if (!isLiked) {
        haptics.toggle(true);
      }
      dispatch({type: 'like', postId: post.id});
      setBursts(current => [
        ...current,
        {id: (current[current.length - 1]?.id ?? 0) + 1, ...point},
      ]);
    },
    [dispatch, haptics, post.id, isLiked],
  );
  const onMediaPress = useDoubleTap(onDoubleTap);
  const removeBurst = useCallback(
    (id: number) =>
      setBursts(current => current.filter(burst => burst.id !== id)),
    [],
  );
  const onEntityPress = useCallback(
    (entity: RichTextEntity) =>
      entity.kind === 'mention'
        ? nav.openHandle(entity.value)
        : entity.kind === 'hashtag'
          ? nav.openTag(entity.value)
          : undefined,
    [nav],
  );

  const likesLine = useMemo(() => {
    if (counts.likes === 0) {
      return null;
    }
    if (post.likedById && counts.likes > 1 && !counts.isLiked) {
      const others = counts.likes - 1;
      return formatMessage(STRINGS.likedBy, {
        name: person(post.likedById).handle,
        others:
          others === 1
            ? STRINGS.othersOne
            : formatMessage(STRINGS.othersMany, {count: compactCount(others)}),
      });
    }
    return counts.likes === 1
      ? STRINGS.likesOne
      : formatMessage(STRINGS.likesMany, {count: compactCount(counts.likes)});
  }, [counts.likes, counts.isLiked, post.likedById]);

  const count = post.media.length;
  const menuItems = menuFor(post, 'post');
  const mediaPage = (index: number) => {
    const art = post.media[index]!;
    const label =
      count > 1
        ? formatMessage(STRINGS.postMedia, {
            index: index + 1,
            count,
            name: author.name,
          })
        : formatMessage(STRINGS.postMediaSingle, {name: author.name});
    return (
      <Pressable
        key={index}
        onPress={onMediaPress}
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        testID={`${testID}-media-${index}`}>
        <ArtImage art={art} />
      </Pressable>
    );
  };

  return (
    <View testID={testID} style={s.root}>
      <View style={s.header}>
        <PressableArea
          style={
            isAuthorStacked(a.textScale)
              ? [s.author, s.authorStacked]
              : s.author
          }
          onPress={() => nav.openPerson(author.id)}
          accessibilityLabel={
            post.location ? `${author.name}, ${post.location}` : author.name
          }
          testID={`${testID}-author`}>
          <Avatar name={author.name} alt="" size="md" tooltip={false} />
          <View
            style={
              isAuthorStacked(a.textScale)
                ? s.authorWordsStacked
                : s.authorWords
            }>
            {/* One line, as Instagram keeps a handle (wrapping broke it mid-word, "ada.brook|s"); at accessibility sizes it
                takes the header's width under the avatar and shrinks to fit, never below 75%, rather than cutting. */}
            <Text
              type="label"
              weight="semibold"
              maxLines={1}
              {...handleFit(a.textScale)}
              id={`${testID}-handle`}>
              {author.handle}
            </Text>
            {post.location ? (
              <Text type="supporting" color="secondary">
                {post.location}
              </Text>
            ) : null}
          </View>
        </PressableArea>
        <MoreMenu
          label={STRINGS.moreOptions}
          variant="ghost"
          items={menuItems}
          id={`${testID}-more`}
        />
      </View>

      <View style={s.media}>
        <PostContextMenu items={menuItems} id={`${testID}-menu-area`}>
          {count > 1 ? (
            <Pager
              page={page}
              onPageChange={setPage}
              label={`${STRINGS.photos}, ${author.name}`}
              id={`${testID}-pager`}>
              {post.media.map((_, index) => mediaPage(index))}
            </Pager>
          ) : (
            mediaPage(0)
          )}
        </PostContextMenu>
        {count > 1 ? (
          // The "2/4" pill on the photo, dark whatever the theme (the media's own side). The pager reads its page.
          <View
            style={s.count}
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            <MediaTheme mode="dark">
              <PageDots
                variant="numeric"
                size="sm"
                page={page}
                totalPages={count}
                id={`${testID}-count`}
              />
            </MediaTheme>
          </View>
        ) : null}
        <HeartBurst bursts={bursts} onDone={removeBurst} />
      </View>

      <View style={s.actions}>
        {count > 1 ? (
          <View
            style={s.actionsDots}
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID={`${testID}-dots-frame`}>
            <PageDots
              size="sm"
              page={page}
              totalPages={count}
              id={`${testID}-dots`}
            />
          </View>
        ) : null}
        <View style={s.actionsStart}>
          <IconToggle
            label={STRINGS.like}
            isOn={counts.isLiked}
            onChange={() => dispatch({type: 'toggleLike', postId: post.id})}
            icon="heart"
            onIcon="photo:heartFill"
            onColor={likeColor(a)}
            testID={`${testID}-like`}
          />
          <IconButton
            label={STRINGS.comment}
            icon="photo:comment"
            variant="ghost"
            size="lg"
            onClick={() => nav.openComments(post.id)}
            id={`${testID}-comment`}
          />
          <IconButton
            label={STRINGS.share}
            icon="send"
            variant="ghost"
            size="lg"
            onClick={() => notify(STRINGS.shareSoon)}
            id={`${testID}-share`}
          />
        </View>
        <View style={s.actionsEnd}>
          <IconToggle
            label={STRINGS.save}
            isOn={counts.isSaved}
            onChange={() => dispatch({type: 'toggleSave', postId: post.id})}
            icon="bookmark"
            onIcon="photo:bookmarkFill"
            testID={`${testID}-save`}
          />
        </View>
      </View>

      <View style={s.words}>
        {likesLine ? (
          <Text weight="semibold" id={`${testID}-likes`}>
            {likesLine}
          </Text>
        ) : null}
        {post.caption ? (
          <ExpandableText
            maxLines={captionLines(a.textScale)}
            moreLabel={STRINGS.more}
            entities={CAPTION_ENTITIES}
            onEntityPress={onEntityPress}
            id={`${testID}-caption`}>
            {captionText(author.handle, post.caption)}
          </ExpandableText>
        ) : null}
        {counts.comments > 0 ? (
          <PressableArea
            style={s.link}
            onPress={() => nav.openComments(post.id)}
            testID={`${testID}-comments`}>
            <Text color="secondary">
              {counts.comments === 1
                ? STRINGS.viewOneComment
                : formatMessage(STRINGS.viewComments, {count: counts.comments})}
            </Text>
          </PressableArea>
        ) : null}
        <Timestamp
          value={ago(post.minutesAgo)}
          format="relative"
          hasTooltip={false}
        />
      </View>
    </View>
  );
}

/**
 * The caption leads with the author: RichText has no bold lead run (gap ledger), so the name is the caption's first
 * mention — drawn in the mention style and pressable (opens the author's profile), with the "@" a lead run would drop.
 */
export function captionText(handle: string, caption: string): string {
  return `@${handle} ${caption}`;
}

/** Captions find @mentions (open the person) and #tags (open the tag's grid); there are no links in the demo data. */
export const CAPTION_ENTITIES: ReadonlyArray<'mention' | 'hashtag'> = [
  'mention',
  'hashtag',
];

const useHiddenStyles = createStyles(a => ({
  root: {
    paddingHorizontal: a.tokens.space.s4,
    paddingVertical: a.tokens.space.s5,
    gap: a.tokens.space.s1,
    alignItems: 'flex-start',
  },
}));

/**
 * A hidden post's place in the feed: what happened and Undo, in place (rulebook R38: an auto-hiding toast is never the
 * only way to undo).
 */
export function HiddenPost({post}: {post: Post}): React.JSX.Element {
  const s = useHiddenStyles();
  const {dispatch} = usePhotoStore();
  return (
    <View style={s.root} testID={`photo-post-${post.id}-hidden`}>
      <Text weight="semibold">{STRINGS.hiddenTitle}</Text>
      <Text color="secondary">{STRINGS.hiddenPost}</Text>
      <Button
        label={STRINGS.undo}
        variant="secondary"
        size="sm"
        onClick={() => dispatch({type: 'unhide', postId: post.id})}
        id={`photo-post-${post.id}-undo`}
      />
    </View>
  );
}
