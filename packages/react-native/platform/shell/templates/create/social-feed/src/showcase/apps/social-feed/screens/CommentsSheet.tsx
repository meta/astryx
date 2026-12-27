// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The comments sheet (`Comments`, a native `formSheet` at its large detent with a grabber, over the feed), modelled on
 * a social feed's mobile comments sheet:
 *
 * - Header: the post's reaction summary (the emoji stack and "Ada Brooks and 29 others") — the sheet's heading for a
 *   screen reader ("Comments, 30 reactions…", rulebook R45) — with Close on the trailing edge (R19; a swipe down on the
 *   grabber or the list's top also dismisses), then the sort pull-down ("Most relevant").
 * - The list: threaded comments one level deep. Each is the author's avatar, then a grey rounded bubble with the name
 *   in bold above the selectable text (R35), a like badge on the bubble's corner, and under it the time · Like · Reply
 *   row. Replies are indented with smaller avatars behind "View N more replies". The post itself is shown first only
 *   when the sheet opens away from the feed (a notification, search: `showPost`), since from the feed it is right
 *   behind the sheet. The list hands its scroll to the sheet's drag at the top (UIKit's form sheet tracks the scroll
 *   view), so pulling down at the top dismisses.
 * - The composer: your avatar beside the library's ChatComposer (flat, compact): "Write a comment…", camera, emoji and
 *   GIF as icons, and Send, docked in the library's KeyboardAccessoryView, which rides the keyboard inside the sheet
 *   (the sheet tells it how: an iPhone form sheet UIKit leaves at the window's bottom pads by the keyboard's height; the
 *   Android drawn sheet already rises to the keyboard's top, so it pads by nothing more) and, with the keyboard hidden,
 *   rests one small gap above the sheet's bottom inset edge (above the home indicator in an iPhone form sheet; on the drawn sheet's own
 *   navigation-bar padding on Android — the accessory knows which, so the inset is never counted twice). With the keyboard up the list
 *   above fills the rest of the sheet, scrolled to the newest comment. Reply shows "Replying to <name> ·
 *   Cancel" above it and focuses it. Opening the sheet never focuses it: the comments come first, no
 *   keyboard rises, and VoiceOver starts on the header; a tap on the field (or Reply) focuses it. A comment you send
 *   is scrolled into view.
 */
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {FlatList, View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import {
  Avatar,
  ChatComposer,
  Divider,
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  HStack,
  IconButton,
  KeyboardAccessoryView,
  Text,
  Timestamp,
  useKeyboardFrame,
} from '@astryxdesign/react-native';
import {RichText} from '../../../../local-components/RichText';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import type {InputHandle} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {ago, compactCount, ME, person} from '../data';
import type {Comment, Post} from '../data';
import {REACTIONS, reactionTotals} from '../reactions';
import type {SocialRootParams} from '../routes';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {PostCard, POST_ENTITIES, useEntityPress} from '../components/PostCard';
import {reactionLine, usePostComments} from '../components/Engagement';
import {PressRegion} from '../_standins/PressRegion';
import type {StackScreenProps} from '../../../../nav';

export type CommentSort = 'relevant' | 'newest' | 'all';

/** Comments in the chosen order (pure; exported for tests): data order, or newest first. */
export function sortComments(
  list: readonly Comment[],
  sort: CommentSort,
): Comment[] {
  return sort === 'newest'
    ? [...list].sort((x, y) => x.minutesAgo - y.minutesAgo)
    : [...list];
}

/** The emoji the composer's emoji button adds. */
const EMOJI = '🙂';

const useCommentStyles = createStyles(a => {
  const {space, color, radius, size, shadow} = a.tokens;
  const disc = a.scaled(space.s5);
  return {
    root: {flex: 1, backgroundColor: color.backgroundSurface},
    summary: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1_5,
      minHeight: size.elementLg,
    },
    stack: {flexDirection: 'row'},
    disc: {
      width: disc,
      height: disc,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: color.backgroundSurface,
      borderWidth: size.borderWidth,
      borderColor: color.backgroundSurface,
    },
    discOverlap: {marginStart: -space.s1},
    sort: {
      flexDirection: 'row',
      paddingHorizontal: space.s2,
      paddingBottom: space.s1,
    },
    list: {flex: 1},
    listContent: {paddingTop: space.s2, paddingBottom: space.s4},
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: space.s2,
      paddingStart: space.s3,
      paddingEnd: space.s4,
      paddingTop: space.s2,
    },
    replyRow: {paddingStart: space.s12 + space.s1},
    body: {flex: 1, alignItems: 'flex-start'},
    // The like badge straddles the bubble's bottom-trailing corner: the frame leaves room below and beside the bubble,
    // so the badge covers only the bubble's corner padding, never its words.
    bubbleFrame: {
      maxWidth: '100%',
      paddingEnd: space.s4,
      paddingBottom: space.s1,
    },
    bubbleFrameBadged: {paddingBottom: space.s4},
    // `color.neutral`: a translucent tint over the sheet — darker than the sheet in light mode, lighter in dark mode.
    bubble: {
      backgroundColor: color.neutral,
      borderRadius: radius.container + space.s1,
      paddingHorizontal: space.s3,
      paddingVertical: space.s2,
      gap: space.s0_5,
    },
    nameLine: {
      flexDirection: 'row',
      alignItems: 'baseline',
      flexWrap: 'wrap',
      columnGap: space.s1,
    },
    badge: {
      position: 'absolute',
      end: space.s0,
      bottom: space.s0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s0_5,
      paddingHorizontal: space.s1,
      paddingVertical: space.s0_5,
      borderRadius: radius.full,
      backgroundColor: color.backgroundSurface,
      boxShadow: shadow.low,
    },
    meta: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      columnGap: space.s2,
      paddingStart: space.s3,
    },
    link: {paddingVertical: space.s1},
    replies: {paddingStart: space.s12 + space.s1, paddingTop: space.s1},
    // The accessory pads by the keyboard's overlap while it is up (the sheet decides how much) and by the sheet's bottom
    // inset at rest (its own rest: the home indicator in an iPhone form sheet, none on the Android drawn sheet, whose body
    // already pads the navigation bar — the window's inset, `useInsets()`, would count that bar a second time). The dock's
    // own gap below the field is the same either way (as ChatLayout's dock): nothing in it changes with the keyboard, so
    // nothing moves the field inside the accessory as the keyboard's event lands (Android's hide event lags the IME).
    dock: {
      paddingHorizontal: space.s3,
      paddingTop: space.s2,
      paddingBottom: space.s2,
      gap: space.s1,
      backgroundColor: color.backgroundSurface,
    },
    composerRow: {flexDirection: 'row', alignItems: 'flex-end', gap: space.s2},
    composer: {flex: 1},
    replying: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      paddingStart: space.s10,
    },
    empty: {padding: space.s6, alignItems: 'center', gap: space.s1},
  };
});

interface RowProps {
  comment: Comment;
  postAuthorId: string;
  isReply?: boolean;
  onReply: (comment: Comment) => void;
}

function CommentRow({
  comment,
  postAuthorId,
  isReply = false,
  onReply,
}: RowProps): React.JSX.Element {
  const s = useCommentStyles();
  const {state, dispatch} = useSocialStore();
  const onEntityPress = useEntityPress();
  const author = person(comment.authorId);
  const isLiked = state.commentLiked[comment.id] === true;
  const likes = comment.likes + (isLiked ? 1 : 0);
  const id = `social-comment-${comment.id}`;
  return (
    <View style={[s.row, isReply ? s.replyRow : null]} testID={id}>
      <Avatar name={author.name} size={isReply ? 24 : 32} tooltip={false} />
      <View style={s.body}>
        <View style={[s.bubbleFrame, likes > 0 ? s.bubbleFrameBadged : null]}>
          <View style={s.bubble}>
            <View style={s.nameLine}>
              <Text type="label" weight="semibold" id={`${id}-name`}>
                {author.name}
              </Text>
              {author.id === postAuthorId ? (
                <Text type="supporting" color="secondary">
                  {STRINGS.commentAuthor}
                </Text>
              ) : null}
            </View>
            <RichText
              entities={POST_ENTITIES}
              onEntityPress={onEntityPress}
              isSelectable
              id={`${id}-text`}>
              {comment.text}
            </RichText>
          </View>
          {likes > 0 ? (
            <View
              style={s.badge}
              testID={`${id}-badge`}
              accessible
              accessibilityLabel={
                likes === 1
                  ? STRINGS.commentReactionLabelOne
                  : formatMessage(STRINGS.commentReactionLabel, {
                      count: compactCount(likes),
                    })
              }>
              <Text type="supporting">{REACTIONS.like.emoji}</Text>
              <Text type="supporting" color="secondary">
                {compactCount(likes)}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={s.meta}>
          {comment.minutesAgo === 0 ? (
            <Text type="supporting" color="secondary">
              {STRINGS.justNow}
            </Text>
          ) : (
            <Timestamp
              value={ago(comment.minutesAgo)}
              format="relative_short"
              hasTooltip={false}
              type="supporting"
              color="secondary"
            />
          )}
          <PressRegion
            style={s.link}
            onPress={() =>
              dispatch({type: 'toggleCommentLike', commentId: comment.id})
            }
            accessibilityRole="togglebutton"
            accessibilityLabel={formatMessage(STRINGS.commentLikeLabel, {
              name: author.name,
            })}
            accessibilityState={{checked: isLiked}}
            testID={`${id}-like`}>
            <Text
              type="supporting"
              weight="semibold"
              color={isLiked ? 'accent' : 'secondary'}>
              {STRINGS.commentLike}
            </Text>
          </PressRegion>
          <PressRegion
            style={s.link}
            onPress={() => onReply(comment)}
            accessibilityLabel={formatMessage(STRINGS.commentReplyLabel, {
              name: author.name,
            })}
            testID={`${id}-reply`}>
            <Text type="supporting" weight="semibold" color="secondary">
              {STRINGS.commentReply}
            </Text>
          </PressRegion>
        </View>
      </View>
    </View>
  );
}

function Thread({
  comment,
  post,
  onReply,
}: {
  comment: Comment;
  post: Post;
  onReply: (comment: Comment) => void;
}): React.JSX.Element {
  const s = useCommentStyles();
  const {state} = useSocialStore();
  const added = state.addedReplies[comment.id] ?? [];
  const replies = added.length
    ? [...comment.replies, ...added]
    : comment.replies;
  // A thread you replied to stays open; the rest start folded.
  const [isOpen, setOpen] = useState(added.length > 0);
  const open = isOpen || added.length > 0;
  return (
    <View>
      <CommentRow
        comment={comment}
        postAuthorId={post.authorId}
        onReply={onReply}
      />
      {replies.length > 0 && !open ? (
        <View style={s.replies}>
          <PressRegion
            style={s.link}
            onPress={() => setOpen(true)}
            accessibilityState={{expanded: false}}
            testID={`social-comment-${comment.id}-replies`}>
            <Text type="supporting" weight="semibold" color="secondary">
              {replies.length === 1
                ? STRINGS.viewReply
                : formatMessage(STRINGS.viewReplies, {count: replies.length})}
            </Text>
          </PressRegion>
        </View>
      ) : null}
      {open
        ? replies.map(reply => (
            <CommentRow
              key={reply.id}
              comment={reply}
              postAuthorId={post.authorId}
              isReply
              onReply={() => onReply(comment)}
            />
          ))
        : null}
    </View>
  );
}

function SortMenu({
  sort,
  onSort,
}: {
  sort: CommentSort;
  onSort: (sort: CommentSort) => void;
}): React.JSX.Element {
  const label =
    sort === 'newest'
      ? STRINGS.sortNewest
      : sort === 'all'
        ? STRINGS.sortAll
        : STRINGS.sortRelevant;
  return (
    <DropdownMenu
      button={{label, variant: 'ghost', size: 'sm'}}
      items={[]}
      id="social-comments-sort">
      <DropdownMenuRadioGroup
        label={STRINGS.commentsSort}
        value={sort}
        onChange={value => onSort(value as CommentSort)}>
        <DropdownMenuRadioItem value="relevant" label={STRINGS.sortRelevant} />
        <DropdownMenuRadioItem value="newest" label={STRINGS.sortNewest} />
        <DropdownMenuRadioItem value="all" label={STRINGS.sortAll} />
      </DropdownMenuRadioGroup>
    </DropdownMenu>
  );
}

/** The header's reaction summary: the emoji stack and who reacted; the sheet's heading for a screen reader. */
function ReactionHeader({post}: {post: Post}): React.JSX.Element {
  const s = useCommentStyles();
  const {state} = useSocialStore();
  const mine = state.reactions[post.id];
  const {total, top} = reactionTotals(post.reactions, mine);
  const line = reactionLine(post, mine, total);
  const label =
    total > 0
      ? formatMessage(STRINGS.commentsReactionsLabel, {
          count: compactCount(total),
          kinds: top.map(id => REACTIONS[id].label).join(', '),
          line,
        })
      : STRINGS.commentsHeading;
  return (
    <View
      style={s.summary}
      accessible
      accessibilityRole="header"
      accessibilityLabel={label}
      testID="social-comments-reactions">
      {total > 0 ? (
        <>
          <View style={s.stack}>
            {top.map((reaction, index) => (
              <View
                key={reaction}
                style={[s.disc, index > 0 ? s.discOverlap : null]}>
                <Text type="supporting">{REACTIONS[reaction].emoji}</Text>
              </View>
            ))}
          </View>
          <Text type="label" weight="semibold" maxLines={1}>
            {line}
          </Text>
        </>
      ) : (
        <Text type="label" weight="semibold">
          {STRINGS.commentsHeading}
        </Text>
      )}
    </View>
  );
}

/** When the keyboard's show has settled (its motion, then the list's frame animation): the newest-comment passes. */
const KEYBOARD_SETTLE_MS: readonly number[] = [600, 1200];
/**
 * A list touch this recent when the keyboard's show is first seen belongs to that show (as does any list touch after the
 * tap on the composer): React Native's keyboard event (the shared frame) arrives some frames into the IME's rise on
 * Android, after a drag that starts right after the tap (measured: a drag 0.15 s after the tap, then the jump to the
 * newest in 5 of 5; with the window alone, 1 of 5 still jumped).
 */
const SHOW_TOUCH_WINDOW_MS = 500;
// Monotonic clock without the DOM lib: the consumer tsconfig has no `performance` global.
const nowMs = (): number =>
  (globalThis as {performance?: {now(): number}}).performance?.now() ??
  Date.now();

export function CommentsSheet({
  navigation,
  route,
}: StackScreenProps<SocialRootParams, 'Comments'>): React.JSX.Element {
  const s = useCommentStyles();
  const frame = useKeyboardFrame();
  const isKeyboardUp = frame.top !== null && frame.height > 0;
  const {dispatch, findPost} = useSocialStore();
  const post = findPost(route.params?.postId ?? '');
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [sort, setSort] = useState<CommentSort>('relevant');
  const [notice, setNotice] = useState<string | null>(null);
  const comments = usePostComments(post ?? EMPTY_POST);
  const sorted = useMemo(
    () => sortComments(comments.list, sort),
    [comments.list, sort],
  );

  const list = useRef<FlatList<Comment>>(null);
  const composer = useRef<InputHandle>(null);
  const onReply = useCallback((comment: Comment) => {
    setReplyTo(comment);
    composer.current?.focus();
  }, []);
  // A comment you sent scrolls into view (it is added at the end).
  const [sent, setSent] = useState(0);
  useEffect(() => {
    if (sent > 0) {
      list.current?.scrollToEnd({animated: true});
    }
  }, [sent]);
  // Each time the keyboard shows, the list brings the newest comment into view — the end in data order, the top when
  // sorted newest first: at the list's resize as the keyboard rises (iOS: it shrinks above the docked composer) and again
  // as the show settles, where the list's native frame has stopped moving (iOS: a scroll while the shrink still animates
  // stops short at the old frame's end — 3 comments short at the resize, half the time at 500 ms; the Android drawn sheet
  // rises whole without resizing the list). Only the first resize counts (the composer growing a line or a notice row is
  // not the keyboard's), a touch on the list cancels the rest of the show's passes — any touch, not only a scroll the
  // list itself starts: at the list's top a downward drag is the sheet's (it hands its scroll to the sheet's drag), and
  // the list never sees a scroll begin (Android: a drag 0.15 s into the show was followed by the jump to the
  // newest) — nothing runs after the last settle pass, and a reply keeps the list where Reply was tapped.
  const listHeight = useRef(0);
  const newest = useRef({
    armed: false,
    isResizeSpent: false,
    sort,
    isReplying: false,
  });
  // When the list's last touch began, and the composer's (the tap that starts a show): a list touch after that tap, or
  // just before the show is seen, is the show's.
  const touchStartedAt = useRef(-Infinity);
  // The order of the two (a count, not the clock: two touches can share a timestamp).
  const touchOrder = useRef({count: 0, list: 0, dock: 0});
  newest.current.sort = sort;
  newest.current.isReplying = replyTo !== null;
  const showNewest = useCallback(() => {
    const pending = newest.current;
    if (!pending.armed || pending.isReplying) {
      return;
    }
    if (pending.sort === 'newest') {
      list.current?.scrollToOffset({offset: 0, animated: false});
    } else {
      list.current?.scrollToEnd({animated: false});
    }
  }, []);
  // A layout effect: armed in the same commit the keyboard change lays out, before that layout's resize event arrives.
  useLayoutEffect(() => {
    const isListTouched =
      touchOrder.current.list > touchOrder.current.dock ||
      nowMs() - touchStartedAt.current < SHOW_TOUCH_WINDOW_MS;
    newest.current.armed = isKeyboardUp && !isListTouched;
    newest.current.isResizeSpent = false;
    if (!isKeyboardUp) {
      return undefined;
    }
    const passes = KEYBOARD_SETTLE_MS.map((delay, index) =>
      setTimeout(() => {
        showNewest();
        if (index === KEYBOARD_SETTLE_MS.length - 1) {
          newest.current.armed = false;
        }
      }, delay),
    );
    return () => passes.forEach(clearTimeout);
  }, [isKeyboardUp, showNewest]);
  const onListLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const next = event.nativeEvent.layout.height;
      const resized =
        listHeight.current > 0 && Math.abs(next - listHeight.current) > 1;
      listHeight.current = next;
      if (!resized || newest.current.isResizeSpent) {
        return;
      }
      newest.current.isResizeSpent = true;
      showNewest();
    },
    [showNewest],
  );
  // The person took the list (a touch on it, whoever ends up owning the drag): the show's remaining passes never fight it,
  // and a show first seen right after the touch began arms none.
  const onListTouch = useCallback(() => {
    newest.current.armed = false;
    touchStartedAt.current = nowMs();
    touchOrder.current.list = ++touchOrder.current.count;
  }, []);
  const onDockTouch = useCallback(() => {
    touchOrder.current.dock = ++touchOrder.current.count;
  }, []);
  const onListDrag = useCallback(() => {
    newest.current.armed = false;
  }, []);
  const change = useCallback((value: string) => {
    setDraft(value);
    setNotice(null);
  }, []);
  const submit = useCallback(
    (value: string) => {
      if (!post || !value.trim()) {
        return;
      }
      if (replyTo) {
        dispatch({
          type: 'addReply',
          postId: post.id,
          commentId: replyTo.id,
          text: value,
        });
      } else {
        dispatch({type: 'addComment', postId: post.id, text: value});
        setSent(count => count + 1);
      }
      setDraft('');
      setReplyTo(null);
      setNotice(null);
    },
    [dispatch, post, replyTo],
  );

  if (!post) {
    return <View style={s.root} />;
  }
  const showPost = route.params?.showPost === true;
  const replyName = replyTo ? person(replyTo.authorId) : null;
  return (
    <View style={s.root} testID="social-comments">
      {/* A library stack centres Close on the reaction summary: outside one, a content-width button sits at the top. */}
      <HStack
        vAlign="center"
        gap={2}
        paddingInlineStart={4}
        paddingInlineEnd={2}
        paddingBlockStart={4}
        paddingBlockEnd={1}>
        <ReactionHeader post={post} />
        <IconButton
          label={STRINGS.commentsClose}
          icon="close"
          variant="ghost"
          onClick={() => navigation.goBack()}
          id="social-comments-close"
        />
      </HStack>
      {sorted.length > 0 ? (
        <View style={s.sort}>
          <SortMenu sort={sort} onSort={setSort} />
        </View>
      ) : null}
      <Divider />
      <FlatList
        ref={list}
        nestedScrollEnabled
        style={s.list}
        onLayout={onListLayout}
        onTouchStart={onListTouch}
        onScrollBeginDrag={onListDrag}
        testID="social-comments-list"
        contentContainerStyle={s.listContent}
        data={sorted}
        keyExtractor={item => item.id}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          showPost ? (
            <View>
              <PostCard post={post} isDetail testID="social-detail-post" />
              <Divider />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={s.empty}>
            <Text weight="semibold">{STRINGS.noComments}</Text>
            <Text color="secondary">{STRINGS.noCommentsBody}</Text>
          </View>
        }
        renderItem={({item}) => (
          <Thread comment={item} post={post} onReply={onReply} />
        )}
      />
      <Divider />
      <KeyboardAccessoryView id="social-comments-keyboard-dock">
        <View
          style={s.dock}
          onTouchStart={onDockTouch}
          testID="social-comments-dock">
          {replyName ? (
            <View style={s.replying} testID="social-comments-replying">
              <Text type="supporting" color="secondary">
                {formatMessage(STRINGS.replyingTo, {name: replyName.name})}
              </Text>
              <Text type="supporting" color="secondary">
                ·
              </Text>
              <PressRegion
                style={s.link}
                onPress={() => setReplyTo(null)}
                testID="social-comments-cancel-reply">
                <Text type="supporting" weight="semibold" color="secondary">
                  {STRINGS.cancelReply}
                </Text>
              </PressRegion>
            </View>
          ) : null}
          <View style={s.composerRow}>
            <Avatar name={ME.name} size={32} tooltip={false} />
            <View style={s.composer}>
              <ChatComposer
                placeholder={
                  replyName
                    ? formatMessage(STRINGS.replyComposer, {
                        name: replyName.first,
                      })
                    : STRINGS.commentComposer
                }
                value={draft}
                onChange={change}
                onSubmit={submit}
                density="compact"
                elevation="none"
                {...(notice
                  ? {
                      status: {type: 'warning' as const, message: notice},
                      statusPosition: 'top' as const,
                    }
                  : null)}
                footerActions={
                  <>
                    <IconButton
                      label={STRINGS.composerCamera}
                      icon="camera"
                      variant="ghost"
                      size="sm"
                      onClick={() => setNotice(STRINGS.notInDemo)}
                      id="social-comments-camera"
                    />
                    <IconButton
                      label={STRINGS.composerEmoji}
                      icon="social:smile"
                      variant="ghost"
                      size="sm"
                      onClick={() => change(`${draft}${EMOJI}`)}
                      id="social-comments-emoji"
                    />
                    <IconButton
                      label={STRINGS.composerGif}
                      icon="social:gif"
                      variant="ghost"
                      size="sm"
                      onClick={() => setNotice(STRINGS.notInDemo)}
                      id="social-comments-gif"
                    />
                  </>
                }
                id="social-comments-composer"
                ref={composer}
              />
            </View>
          </View>
        </View>
      </KeyboardAccessoryView>
    </View>
  );
}

const EMPTY_POST: Post = {
  id: '',
  authorId: ME.id,
  minutesAgo: 0,
  audience: 'public',
  text: '',
  media: [],
  reactions: {like: 0, love: 0, laugh: 0, wow: 0, sad: 0, angry: 0},
  comments: [],
  shares: 0,
};
