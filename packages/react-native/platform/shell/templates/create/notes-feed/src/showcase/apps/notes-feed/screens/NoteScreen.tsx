// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A note's page: the photos (the library's Pager, paged at the cover's ratio, with PageDots under them), the title and
 * body, the tags, when and where, then the comments; a bottom bar with the comment field (the library's TextInput;
 * Return posts), Like, Save and Share (ghost IconButtons with toggle state and counts). The header (native stack) carries
 * the author — avatar and name, opening their profile — and a Follow button.
 *
 * The bar rides the keyboard (React Native `KeyboardAvoidingView`, gap G13) and keeps the home indicator's inset only
 * while the keyboard is down.
 */
import React, {useState} from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from 'react-native';
import {
  Avatar,
  Button,
  Divider,
  Icon,
  IconButton,
  Text,
  TextInput,
  Timestamp,
  useAstryx,
  useHaptics,
  VStack,
} from '@astryxdesign/react-native';
import {PageDots, Pager} from '../../../shared/Pager';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify} from '../chrome';
import {ago, compactCount, findNote, ME, person} from '../data';
import type {Comment, Note} from '../data';
import type {NotesRootParams} from '../routes';
import {useNotesNav} from '../routes';
import {noteCounts, useNotesStore} from '../store';
import {STRINGS} from '../strings';
import {PressableArea} from '../_standins/PressableArea';
import {
  StackHeaderButton,
  stackHeaderOptions,
  useSafeAreaInsets,
  useScreenScrollProps,
} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

const useNoteStyles = createStyles(a => {
  const {space} = a.tokens;
  const c = a.tokens.color;
  return {
    screen: {flex: 1, backgroundColor: c.backgroundBody},
    dots: {alignItems: 'center', paddingTop: space.s2},
    words: {
      paddingHorizontal: space.s4,
      paddingTop: space.s3,
      paddingBottom: space.s4,
      gap: space.s3,
    },
    tags: {flexDirection: 'row', flexWrap: 'wrap', gap: space.s2},
    comments: {
      paddingHorizontal: space.s4,
      paddingVertical: space.s4,
      gap: space.s4,
    },
    comment: {flexDirection: 'row', gap: space.s3},
    commentWords: {flex: 1, gap: space.s1},
    commentMeta: {flexDirection: 'row', alignItems: 'center', gap: space.s1},
    commentLike: {minWidth: a.tokens.size.elementMd},
    // Share's glyph sits 16 pt from the edge like the field's start (an 8 pt end padding plus the square's own).
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      paddingStart: space.s4,
      paddingEnd: space.s2,
      paddingTop: space.s2,
      borderTopWidth: a.tokens.size.borderWidth,
      borderTopColor: a.border(),
      backgroundColor: c.backgroundBody,
    },
    field: {flex: 1},
    author: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      paddingEnd: space.s2,
    },
    headerActions: {flexDirection: 'row', alignItems: 'center', gap: space.s1},
  };
});

type Props = StackScreenProps<NotesRootParams, 'Note'>;

export function NoteScreen({
  route,
  navigation,
}: Props): React.JSX.Element | null {
  const note = findNote(route.params.noteId);
  useNoteHeaderItems(note, navigation);
  return note ? <NoteView note={note} /> : null;
}

/**
 * Android's note header (the library's drawn header takes data, not views): the author's name as the title and Follow /
 * Following trailing (none on your own note). iOS shows NoteAuthorTitle and NoteFollowButton in the system bar instead.
 */
function useNoteHeaderItems(
  note: Note | undefined,
  navigation: Props['navigation'],
): void {
  const {state, dispatch} = useNotesStore();
  const authorId = note?.authorId;
  const isFollowing =
    authorId !== undefined && state.following[authorId] === true;
  React.useLayoutEffect(() => {
    if (Platform.OS === 'ios' || authorId === undefined) {
      return;
    }
    navigation.setOptions({
      title: person(authorId).name,
      ...stackHeaderOptions({
        endContent:
          authorId === ME.id ? (
            []
          ) : (
            <StackHeaderButton
              id="notes-note-follow"
              label={isFollowing ? STRINGS.following : STRINGS.follow}
              variant={isFollowing ? 'plain' : 'prominent'}
              onClick={() =>
                dispatch({type: 'toggleFollow', personId: authorId})
              }
            />
          ),
      }),
    });
  }, [navigation, authorId, isFollowing, dispatch]);
}

function NoteView({note}: {note: Note}): React.JSX.Element {
  const a = useAstryx();
  const s = useNoteStyles();
  const insets = useSafeAreaInsets();
  // While the keyboard is up the bar sits on it: the home indicator's inset would leave a gap above the keys.
  const [isKeyboardUp, setKeyboardUp] = React.useState(false);
  React.useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setKeyboardUp(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardUp(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const haptics = useHaptics();
  const notify = useNotify();
  const scroll = useScreenScrollProps();
  const {state, dispatch} = useNotesStore();
  const counts = noteCounts(state, note);
  // Pages are numbered from 1 (the library Pager's and PageDots' shared value).
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState('');
  const pageCount = note.images.length;
  const comments: readonly Comment[] = [
    ...note.comments,
    ...(state.addedComments[note.id] ?? []),
  ];
  const send = () => {
    if (!draft.trim()) {
      return;
    }
    dispatch({type: 'addComment', noteId: note.id, text: draft});
    setDraft('');
  };
  const photo = (index: number) => (
    <View
      key={index}
      accessible
      accessibilityRole="image"
      accessibilityLabel={formatMessage(STRINGS.photo, {
        index: index + 1,
        count: pageCount,
      })}
      testID={`notes-note-photo-${index}`}>
      <PlaceholderArt
        seed={String(note.images[index]!.seed)}
        ratio={note.images[index]!.ratio}
      />
    </View>
  );
  return (
    <KeyboardAvoidingView
      style={s.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
      testID="notes-note">
      <ScrollView {...scroll} testID="notes-note-scroll">
        {pageCount > 1 ? (
          <Pager
            page={page}
            onPageChange={setPage}
            label={STRINGS.photos}
            id="notes-note-pager">
            {note.images.map((_, index) => photo(index))}
          </Pager>
        ) : (
          photo(0)
        )}
        {pageCount > 1 ? (
          <View
            style={s.dots}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            <PageDots
              size="sm"
              page={page}
              totalPages={pageCount}
              id="notes-note-dots"
            />
          </View>
        ) : null}
        <View style={s.words}>
          <Text type="large" weight="semibold" id="notes-note-title">
            {note.title}
          </Text>
          <Text>{note.body}</Text>
          <View style={s.tags}>
            {note.tags.map(tag => (
              <PressableArea
                key={tag}
                onPress={() => notify(STRINGS.tagSoon)}
                accessibilityRole="link"
                accessibilityLabel={formatMessage(STRINGS.tag, {tag})}
                testID={`notes-note-tag-${tag}`}>
                <Text color="accent">{`#${tag}`}</Text>
              </PressableArea>
            ))}
          </View>
          <View style={s.commentMeta}>
            <Timestamp
              value={ago(note.minutesAgo)}
              format="date"
              hasTooltip={false}
              type="supporting"
              color="secondary"
            />
            <Text type="supporting" color="secondary">{`· ${note.place}`}</Text>
          </View>
        </View>
        <Divider />
        <View style={s.comments} testID="notes-note-comments">
          <Text type="supporting" color="secondary">
            {counts.comments === 0
              ? STRINGS.noComments
              : counts.comments === 1
                ? STRINGS.commentsOne
                : formatMessage(STRINGS.commentsCount, {
                    count: counts.comments,
                  })}
          </Text>
          {comments.map(comment => (
            <CommentRow key={comment.id} comment={comment} />
          ))}
        </View>
      </ScrollView>
      <View
        style={[
          s.bar,
          {
            paddingBottom: isKeyboardUp
              ? a.tokens.space.s2
              : Math.max(insets.bottom, a.tokens.space.s2),
          },
        ]}
        testID="notes-note-bar">
        <View style={s.field}>
          <TextInput
            label={STRINGS.commentField}
            isLabelHidden
            size="sm"
            placeholder={STRINGS.commentPlaceholder}
            value={draft}
            onChange={setDraft}
            onEnter={send}
            id="notes-note-comment-field"
          />
        </View>
        <IconButton
          label={STRINGS.like}
          icon="heart"
          pressedIcon={<Icon icon="heartFill" color="error" />}
          variant="ghost"
          isPressed={counts.isLiked}
          onPressedChange={() => {
            haptics.toggle(!counts.isLiked);
            dispatch({type: 'toggleLike', noteId: note.id});
          }}
          count={counts.likes}
          countLabel={compactCount(counts.likes)}
          id="notes-note-like"
        />
        <IconButton
          label={STRINGS.save}
          icon="bookmark"
          pressedIcon="bookmarkFill"
          variant="ghost"
          isPressed={counts.isSaved}
          onPressedChange={() =>
            dispatch({type: 'toggleSave', noteId: note.id})
          }
          count={counts.saves}
          countLabel={compactCount(counts.saves)}
          id="notes-note-save"
        />
        <IconButton
          label={STRINGS.share}
          icon="share"
          variant="ghost"
          onClick={() => notify(STRINGS.shareSoon)}
          id="notes-note-share"
        />
      </View>
    </KeyboardAvoidingView>
  );
}

function CommentRow({comment}: {comment: Comment}): React.JSX.Element {
  const a = useAstryx();
  const s = useNoteStyles();
  const nav = useNotesNav();
  const {state, dispatch} = useNotesStore();
  const who = person(comment.authorId);
  const isLiked = state.commentLiked[comment.id] === true;
  const likes = comment.likes + (isLiked ? 1 : 0);
  return (
    <View style={s.comment} testID={`notes-comment-${comment.id}`}>
      <PressableArea
        onPress={() => nav.openPerson(who.id)}
        radius={a.tokens.radius.full}
        accessibilityLabel={who.name}>
        <Avatar name={who.name} alt="" size={32} tooltip={false} />
      </PressableArea>
      <View style={s.commentWords}>
        <Text type="supporting" color="secondary">
          {who.name}
        </Text>
        <Text>{comment.text}</Text>
        <View style={s.commentMeta}>
          <Timestamp
            value={ago(comment.minutesAgo)}
            format="date"
            hasTooltip={false}
            type="supporting"
            color="secondary"
          />
        </View>
      </View>
      <View style={s.commentLike}>
        {/* A library stack centres the heart over its count: outside one, a content-width button sits at the start. */}
        <VStack hAlign="center">
          <IconButton
            label={formatMessage(STRINGS.commentLike, {name: who.name})}
            icon="heart"
            pressedIcon={<Icon icon="heartFill" color="error" size="sm" />}
            variant="ghost"
            size="sm"
            isPressed={isLiked}
            onPressedChange={() =>
              dispatch({type: 'toggleCommentLike', commentId: comment.id})
            }
            id={`notes-comment-${comment.id}-like`}
          />
          {likes > 0 ? (
            <Text type="supporting" color="secondary">
              {compactCount(likes)}
            </Text>
          ) : null}
        </VStack>
      </View>
    </View>
  );
}

/** The note page's header title: the author's avatar and name; opens their profile. */
export function NoteAuthorTitle({
  noteId,
}: {
  noteId: string;
}): React.JSX.Element | null {
  const s = useNoteStyles();
  const nav = useNotesNav();
  const note = findNote(noteId);
  if (!note) {
    return null;
  }
  const who = person(note.authorId);
  return (
    <PressableArea
      style={s.author}
      onPress={() => nav.openPerson(who.id)}
      accessibilityLabel={formatMessage(STRINGS.author, {name: who.name})}
      testID="notes-note-author">
      <Avatar name={who.name} alt="" size={32} tooltip={false} />
      <Text weight="semibold" maxLines={1}>
        {who.name}
      </Text>
    </PressableArea>
  );
}

/** The note page's header action: Follow (or Following) the author; none on your own note. */
export function NoteFollowButton({
  noteId,
}: {
  noteId: string;
}): React.JSX.Element | null {
  const {state, dispatch} = useNotesStore();
  const note = findNote(noteId);
  if (!note || note.authorId === ME.id) {
    return null;
  }
  const isFollowing = state.following[note.authorId] === true;
  return (
    <Button
      label={isFollowing ? STRINGS.following : STRINGS.follow}
      variant={isFollowing ? 'secondary' : 'primary'}
      size="sm"
      onClick={() => dispatch({type: 'toggleFollow', personId: note.authorId})}
      id="notes-note-follow"
    />
  );
}
