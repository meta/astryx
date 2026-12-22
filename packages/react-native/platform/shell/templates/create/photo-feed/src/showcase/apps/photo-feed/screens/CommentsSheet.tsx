// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The comments sheet (`Comments`, a native `formSheet` with detents 60% and full and a grabber): the caption, then the
 * comments (avatar, name, text with @ and # entities, time, likes, Reply; a heart trailing), then the composer — a row
 * of quick emoji over the library's ChatComposer (compact). Reply puts "@handle " in the composer. The composer rides
 * the keyboard with React Native's KeyboardAvoidingView (G13: no library keyboard primitive). Sent comments stay for
 * the session. Besides the swipe down, a Close button leaves the sheet (rulebook R19); comment text is selectable (R35).
 * A comment is one selectable React Native Text — the author's handle as a bold lead run, then the words — not the
 * library's RichText: RichText has neither a lead run nor a selectable option, and its pressable entity spans would
 * not mix with a selectable paragraph (gap ledger).
 */
import React, {useCallback, useMemo, useState} from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Text as RNText,
  View,
} from 'react-native';
import {
  Avatar,
  Button,
  Carousel,
  ChatComposer,
  Divider,
  Heading,
  IconButton,
  Text,
  Timestamp,
  useAstryx,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {textStyle} from '@astryxdesign/react-native/theme';
import {ago, compactCount, person, QUICK_EMOJI} from '../data';
import type {Comment} from '../data';
import type {PhotoRootParams} from '../routes';
import {usePhotoStore} from '../store';
import {STRINGS} from '../strings';
import {likeColor, weightedText} from '../tokens';
import {EmptyNote} from '../components/EmptyNote';
import {IconToggle} from '../_standins/IconToggle';
import {PressableArea} from '../_standins/PressableArea';
import {useSafeAreaInsets} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

const useCommentStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    root: {flex: 1, backgroundColor: color.backgroundSurface},
    title: {
      paddingTop: space.s5,
      paddingBottom: space.s3,
      paddingHorizontal: space.s12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // The sheet's Close: a 44 pt glass circle 16 pt from the screen edge (the sheet's content starts 8 pt in; iOS 26
    // sheets; Showcase icon-button references).
    close: {position: 'absolute', end: space.s2, top: space.s3},
    list: {flex: 1},
    listContent: {paddingVertical: space.s2},
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: space.s3,
      paddingStart: space.s4,
      paddingEnd: space.s1,
      paddingVertical: space.s2,
    },
    words: {flex: 1, gap: space.s1},
    meta: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      columnGap: space.s3,
    },
    composer: {
      paddingHorizontal: space.s3,
      paddingTop: space.s2,
      gap: space.s1,
    },
    body: {...textStyle(a, 'body'), color: color.textPrimary},
    lead: {...weightedText(a, 'body', 'semibold'), color: color.textPrimary},
  };
});

function CommentRow({
  comment,
  onReply,
}: {
  comment: Comment;
  onReply: (handle: string) => void;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useCommentStyles();
  const {state, dispatch} = usePhotoStore();
  const author = person(comment.authorId);
  const isLiked = state.commentLiked[comment.id] === true;
  const likes = comment.likes + (isLiked ? 1 : 0);
  return (
    <View style={s.row} testID={`photo-comment-${comment.id}`}>
      <Avatar name={author.name} size="md" tooltip={false} />
      <View style={s.words}>
        <RNText
          style={s.body}
          selectable
          testID={`photo-comment-${comment.id}-text`}>
          <RNText style={s.lead}>{author.handle}</RNText> {comment.text}
        </RNText>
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
            />
          )}
          {likes > 0 ? (
            <Text type="supporting" color="secondary">
              {formatMessage(STRINGS.commentLikes, {
                count: compactCount(likes),
              })}
            </Text>
          ) : null}
          <PressableArea
            onPress={() => onReply(author.handle)}
            accessibilityLabel={`${STRINGS.reply}, ${author.name}`}
            testID={`photo-comment-${comment.id}-reply`}>
            <Text type="supporting" weight="semibold" color="secondary">
              {STRINGS.reply}
            </Text>
          </PressableArea>
        </View>
      </View>
      <IconToggle
        label={formatMessage(STRINGS.commentLike, {name: author.name})}
        isOn={isLiked}
        onChange={() =>
          dispatch({type: 'toggleCommentLike', commentId: comment.id})
        }
        icon="heart"
        onIcon="photo:heartFill"
        onColor={likeColor(a)}
        testID={`photo-comment-${comment.id}-like`}
      />
    </View>
  );
}

export function CommentsSheet({
  navigation,
  route,
}: StackScreenProps<PhotoRootParams, 'Comments'>): React.JSX.Element {
  const a = useAstryx();
  const s = useCommentStyles();
  const insets = useSafeAreaInsets();
  const {state, dispatch, findPost} = usePhotoStore();
  const post = findPost(route.params?.postId ?? '');
  const [draft, setDraft] = useState('');

  const comments = useMemo(
    () =>
      post ? [...post.comments, ...(state.addedComments[post.id] ?? [])] : [],
    [post, state.addedComments],
  );
  const caption: Comment | null =
    post && post.caption
      ? {
          id: `${post.id}-caption`,
          authorId: post.authorId,
          text: post.caption,
          minutesAgo: post.minutesAgo,
          likes: 0,
        }
      : null;
  const onReply = useCallback((handle: string) => setDraft(`@${handle} `), []);
  const submit = useCallback(
    (value: string) => {
      if (!post || !value.trim()) {
        return;
      }
      dispatch({type: 'addComment', postId: post.id, text: value});
      setDraft('');
    },
    [dispatch, post],
  );

  if (!post) {
    return <View style={s.root} />;
  }
  const author = person(post.authorId);
  return (
    <KeyboardAvoidingView
      style={s.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      testID="photo-comments">
      <View style={s.title}>
        <Heading level={4} accessibilityLevel={1}>
          {STRINGS.commentsTitle}
        </Heading>
        <View style={s.close}>
          <IconButton
            label={STRINGS.commentsClose}
            icon="close"
            variant="ghost"
            surface="glass"
            onClick={() => navigation.goBack()}
            id="photo-comments-close"
          />
        </View>
      </View>
      <Divider />
      <FlatList
        nestedScrollEnabled
        style={s.list}
        testID="photo-comments-list"
        contentContainerStyle={s.listContent}
        data={comments}
        keyExtractor={item => item.id}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          caption ? (
            <CommentRow comment={caption} onReply={onReply} />
          ) : undefined
        }
        ListEmptyComponent={
          <EmptyNote title={STRINGS.noComments} body={STRINGS.noCommentsBody} />
        }
        renderItem={({item}) => <CommentRow comment={item} onReply={onReply} />}
      />
      <Divider />
      <View
        style={[
          s.composer,
          {paddingBottom: Math.max(insets.bottom, a.tokens.space.s2)},
        ]}>
        <Carousel hasButtons={false} hasEdgeFade={false} gap={1}>
          {QUICK_EMOJI.map(emoji => (
            <Button
              key={emoji}
              label={emoji}
              variant="ghost"
              size="sm"
              onClick={() => setDraft(current => `${current}${emoji}`)}
              id={`photo-emoji-${emoji}`}
            />
          ))}
        </Carousel>
        <ChatComposer
          placeholder={formatMessage(STRINGS.commentsComposer, {
            name: author.handle,
          })}
          value={draft}
          onChange={setDraft}
          onSubmit={submit}
          density="compact"
          id="photo-comments-composer"
        />
      </View>
    </KeyboardAvoidingView>
  );
}
