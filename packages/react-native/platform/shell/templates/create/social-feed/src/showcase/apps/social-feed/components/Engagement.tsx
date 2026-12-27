// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useCallback} from 'react';
import {View} from 'react-native';
import {ContextMenu, IconButton, useHaptics} from '@astryxdesign/react-native';
import type {ContextMenuOption} from '@astryxdesign/react-native';
import {formatMessage, useStrings} from '@astryxdesign/react-native/i18n';
import {useScreenReaderEnabled} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {commentCount, compactCount, localeCount, person} from '../data';
import type {Comment, Post, ReactionId} from '../data';
import {REACTION_LIST, REACTIONS, reactionTotals} from '../reactions';
import {useSocialNav} from '../routes';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {useOpenShare} from './PostMenu';

const useEngagementStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    // Three equal columns on the card's gutter, each action (glyph and count) centred in its own and as wide as it.
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: space.s2,
      paddingVertical: space.s1,
      gap: space.s1,
    },
    action: {flex: 1, alignItems: 'center'},
  };
});

/** The words after the emoji stack (pure; exported for tests). */
export function reactionLine(
  post: Post,
  mine: ReactionId | undefined,
  total: number,
): string {
  if (total === 0) {
    return '';
  }
  if (mine) {
    const others = total - 1;
    if (others === 0) {
      return STRINGS.reactedYou;
    }
    return others === 1
      ? STRINGS.reactedYouAndOne
      : formatMessage(STRINGS.reactedYouAndOthers, {
          count: compactCount(others),
        });
  }
  if (post.reactorId && total > 1) {
    return formatMessage(STRINGS.reactedNameAndOthers, {
      name: person(post.reactorId).name,
      count: compactCount(total - 1),
    });
  }
  if (post.reactorId) {
    return person(post.reactorId).name;
  }
  return compactCount(total);
}

/** Every comment a post shows: its own, then the ones you added (and your replies counted in). */
export function usePostComments(post: Post): {
  list: readonly Comment[];
  count: number;
} {
  const {state} = useSocialStore();
  const added = state.addedComments[post.id] ?? [];
  const list = added.length ? [...post.comments, ...added] : post.comments;
  const replies = list.reduce(
    (sum, item) => sum + (state.addedReplies[item.id]?.length ?? 0),
    0,
  );
  return {list, count: commentCount(list) + replies};
}

/**
 * A counted action fills its column (a wide target, the glyph and number centred); an uncounted one stays the library's
 * square (it keeps its side under `width: fill`), in a content-sized slot its column centres: outside a library stack
 * a content-width button aligns itself to the start.
 */
function actionWidth(count: number): {width?: 'fill'} {
  return count > 0 ? {width: 'fill'} : {};
}

function ActionSlot({
  count,
  children,
}: {
  count: number;
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useEngagementStyles();
  return (
    <View style={s.action}>
      {count > 0 ? children : <View>{children}</View>}
    </View>
  );
}

/** The reaction picker: one row of the six reactions (emoji as the glyph, the name as its label), Like first. */
export function reactionMenuItems(
  onReact: (reaction: ReactionId) => void,
): ContextMenuOption[] {
  return [
    {
      type: 'section',
      layout: 'row',
      items: REACTION_LIST.map(reaction => ({
        label: reaction.label,
        glyph: reaction.emoji,
        onClick: () => onReact(reaction.id),
      })),
    },
  ];
}

export function LikeButton({
  post,
  testID,
}: {
  post: Post;
  testID: string;
}): React.JSX.Element {
  const haptics = useHaptics();
  const isScreenReader = useScreenReaderEnabled();
  const {locale} = useStrings();
  const {state, dispatch} = useSocialStore();
  const mine = state.reactions[post.id];
  const reaction = mine ? REACTIONS[mine] : undefined;
  const {total} = reactionTotals(post.reactions, mine);
  const onReact = useCallback(
    (id: ReactionId) => {
      haptics.select();
      dispatch({type: 'react', postId: post.id, reaction: id});
    },
    [dispatch, haptics, post.id],
  );
  return (
    <ContextMenu
      label={STRINGS.reactionsMenu}
      items={reactionMenuItems(onReact)}
      isDisabled={isScreenReader}
      id={`${testID}-reactions-menu`}>
      <IconButton
        label={reaction ? reaction.label : STRINGS.like}
        icon="social:thumbsUp"
        pressedIcon={reaction ? reaction.icon : 'social:thumbsUpFill'}
        isPressed={mine !== undefined}
        onPressedChange={() => dispatch({type: 'toggleLike', postId: post.id})}
        variant="ghost"
        {...actionWidth(total)}
        count={total}
        countLabel={localeCount(total, locale)}
        id={`${testID}-like`}
      />
    </ContextMenu>
  );
}

export function ActionBar({
  post,
  testID,
}: {
  post: Post;
  testID: string;
}): React.JSX.Element {
  const s = useEngagementStyles();
  const nav = useSocialNav();
  const openShare = useOpenShare();
  const {locale} = useStrings();
  const {state} = useSocialStore();
  const reactions = reactionTotals(
    post.reactions,
    state.reactions[post.id],
  ).total;
  const comments = usePostComments(post).count;
  return (
    <View style={s.bar} testID={`${testID}-actions`}>
      <ActionSlot count={reactions}>
        <LikeButton post={post} testID={testID} />
      </ActionSlot>
      <ActionSlot count={comments}>
        {/* Opens the comments to read: the composer waits for a tap. */}
        <IconButton
          label={STRINGS.comment}
          icon="comment"
          variant="ghost"
          {...actionWidth(comments)}
          count={comments}
          countLabel={localeCount(comments, locale)}
          onClick={() => nav.openComments(post.id)}
          id={`${testID}-comment`}
        />
      </ActionSlot>
      <ActionSlot count={post.shares}>
        <IconButton
          label={STRINGS.share}
          icon="share"
          variant="ghost"
          {...actionWidth(post.shares)}
          count={post.shares}
          countLabel={localeCount(post.shares, locale)}
          onClick={() => openShare(post.id)}
          id={`${testID}-share`}
        />
      </ActionSlot>
    </View>
  );
}
