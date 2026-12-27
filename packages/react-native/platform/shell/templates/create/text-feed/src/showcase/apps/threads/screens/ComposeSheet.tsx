// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The compose sheet: the library BottomSheet (`tall`, with a half-height stop) that the Compose tab, a post's Reply and
 * Quote, and a thread's "Reply to …" bar open above the tabs.
 *
 * - Header (pinned, `header`): Cancel leading, the title, Post trailing (rulebook R18; Post is dimmed until a post has
 *   words or a photo, R42). The title is the sheet's one heading.
 * - A thread of posts: each draft is your avatar, your handle, a library TextArea, its photos (library PlaceholderArt
 *   with a remove button) and its tools (Add Photo; Remove Post on all but the first). The thread line (stand-in)
 *   joins each draft's avatar to the next and to "Add to thread", which adds a post once the last one has something
 *   in it. A reply shows the post it answers above, joined by the line; a quote shows the quoted post under the
 *   first draft (QuotePost, static).
 * - Audience: a library DropdownMenu with a radio group — Anyone / Profiles you follow / Mentioned only — which the doc
 *   site's host presents as the system pull-down UIMenu on iOS (a short option list is a menu, R33).
 * - Stops (`detentIndex`, tallest first: 0 = full, 1 = half): the sheet opens full (HIG: compose sheets take the large
 *   detent); you may drag it to half to look at the feed behind; focusing a post (TextArea `onFocus`) raises it back to
 *   full, so the field being edited is never in a half sheet (the library BottomSheet's own advice for text entry).
 * - Leaving with a draft (Cancel, a swipe down, Android back) asks first (R16, R21): the sheet's purpose becomes `form`,
 *   so a swipe rubber-bands and reports `onDismissAttempt`; the library AlertDialog asks (Discard Thread, destructive;
 *   Keep Editing): the system action sheet on iOS through the platform package, Material's dialog on Android. An empty
 *   sheet just closes.
 * - Post publishes the thread (a root, your continuation posts, or a reply or quote), closes the sheet, plays the
 *   library's success `outcome` haptic (R37: a significant action's completion) and confirms with a toast whose View
 *   opens the new thread (also reachable from your profile, R38).
 */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ScrollView, View} from 'react-native';
import {
  Avatar,
  BottomSheet,
  Button,
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  Heading,
  HStack,
  IconButton,
  AlertDialog,
  Text,
  TextArea,
  useHaptics,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {ThreadConnector} from '../../../../local-components/ThreadConnector';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify} from '../chrome';
import {useComposer} from '../compose';
import {ME, person, RATIO_PORTRAIT, RATIO_SQUARE} from '../data';
import type {Media} from '../data';
import {nextPublishedId, postableDrafts, useTextFeedStore} from '../store';
import type {Audience, ComposeMode, Draft} from '../store';
import {STRINGS} from '../strings';
import {QuotePost} from '../components/QuotePost';
import {useNavigation} from '../../../../nav';

/** The sheet's stops below its full height (a fraction of the screen). */
export const COMPOSE_SNAP_POINTS: readonly number[] = [0.5];
export const DETENT_FULL = 0;

export const AUDIENCES: ReadonlyArray<{
  readonly value: Audience;
  readonly label: string;
}> = [
  {value: 'anyone', label: STRINGS.audienceAnyone},
  {value: 'following', label: STRINGS.audienceFollowing},
  {value: 'mentioned', label: STRINGS.audienceMentioned},
];

export function isDirty(drafts: readonly Draft[]): boolean {
  return postableDrafts(drafts).length > 0;
}

/** The sheet's title for what it writes. */
export function composeTitle(mode: ComposeMode | null): string {
  if (mode?.kind === 'reply') {
    return STRINGS.composeReplyTitle;
  }
  if (mode?.kind === 'quote') {
    return STRINGS.composeQuoteTitle;
  }
  return STRINGS.composeTitle;
}

const useComposeStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    title: {
      position: 'absolute',
      start: 0,
      end: 0,
      top: 0,
      bottom: space.s2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {paddingHorizontal: space.s4, paddingBottom: space.s6},
    row: {flexDirection: 'row', gap: space.s3},
    content: {
      flex: 1,
      gap: space.s2,
      paddingTop: space.s2,
      paddingBottom: space.s4,
    },
    handleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    strip: {gap: space.s2},
    thumb: {
      width: space.s12 * 2,
      overflow: 'hidden',
      borderRadius: a.tokens.radius.inner,
    },
    thumbRemove: {position: 'absolute', top: space.s1, end: space.s1},
    tools: {flexDirection: 'row', alignItems: 'center', marginStart: -space.s2},
    addRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s3,
      paddingBottom: space.s4,
    },
    addAvatar: {width: a.tokens.size.elementMd, alignItems: 'center'},
    footer: {
      borderTopWidth: a.tokens.size.borderWidth,
      borderTopColor: color.border,
      paddingTop: space.s3,
      alignItems: 'flex-start',
    },
    parentWords: {gap: space.s1, paddingBottom: space.s4, flex: 1},
  };
});

let draftCounter = 0;
function newDraft(): Draft {
  draftCounter += 1;
  return {key: `draft-${draftCounter}`, text: '', media: []};
}

function ReplyContext({postId}: {postId: string}): React.JSX.Element | null {
  const s = useComposeStyles();
  const {findPost} = useTextFeedStore();
  const post = findPost(postId);
  if (!post) {
    return null;
  }
  const author = person(post.authorId);
  return (
    <View style={s.row} testID="threads-compose-parent">
      <ThreadConnector below insetTop={2}>
        <Avatar name={author.name} size="md" tooltip={false} />
      </ThreadConnector>
      <View style={[s.content, s.parentWords]}>
        <Text type="label" weight="semibold">
          {author.handle}
        </Text>
        <Text maxLines={3}>{post.text}</Text>
      </View>
    </View>
  );
}

interface DraftRowProps {
  draft: Draft;
  index: number;
  count: number;
  mode: ComposeMode;
  onChange: (draft: Draft) => void;
  onRemove: () => void;
  onAddPhoto: () => void;
  onFocus: () => void;
}

function DraftRow({
  draft,
  index,
  count,
  mode,
  onChange,
  onRemove,
  onAddPhoto,
  onFocus,
}: DraftRowProps): React.JSX.Element {
  const s = useComposeStyles();
  const {findPost} = useTextFeedStore();
  const placeholder =
    index > 0
      ? STRINGS.composeMore
      : mode.kind === 'reply'
        ? formatMessage(STRINGS.replyTo, {
            handle: person(findPost(mode.postId)?.authorId ?? ME.id).handle,
          })
        : STRINGS.composePlaceholder;
  const testID = `threads-compose-draft-${index}`;
  return (
    <View style={s.row} testID={testID}>
      <ThreadConnector below insetTop={2} id={`${testID}-thread`}>
        <Avatar name={ME.name} size="md" tooltip={false} />
      </ThreadConnector>
      <View style={s.content}>
        <View style={s.handleRow}>
          <Text type="label" weight="semibold">
            {ME.handle}
          </Text>
          {index > 0 ? (
            <IconButton
              label={formatMessage(STRINGS.removePost, {index: index + 1})}
              icon="close"
              variant="ghost"
              size="sm"
              onClick={onRemove}
              id={`${testID}-remove`}
            />
          ) : null}
        </View>
        <TextArea
          label={formatMessage(STRINGS.postOf, {index: index + 1, count})}
          isLabelHidden
          placeholder={placeholder}
          value={draft.text}
          onChange={text => onChange({...draft, text})}
          onFocus={onFocus}
          rows={2}
          hasAutoFocus={index === count - 1}
          id={`${testID}-text`}
        />
        {draft.media.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.strip}
            keyboardShouldPersistTaps="handled">
            {draft.media.map((art, photo) => (
              <View
                key={art.seed}
                style={s.thumb}
                testID={`${testID}-photo-${photo}`}>
                <PlaceholderArt
                  seed={String(art.seed)}
                  ratio={art.ratio}
                  alt={formatMessage(STRINGS.attachedPhoto, {index: photo + 1})}
                />
                <View style={s.thumbRemove}>
                  <IconButton
                    label={formatMessage(STRINGS.removePhoto, {
                      index: photo + 1,
                    })}
                    icon="close"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      onChange({
                        ...draft,
                        media: draft.media.filter(
                          item => item.seed !== art.seed,
                        ),
                      })
                    }
                    id={`${testID}-photo-${photo}-remove`}
                  />
                </View>
              </View>
            ))}
          </ScrollView>
        ) : null}
        {index === 0 && mode.kind === 'quote' ? (
          <QuotePost
            post={findPost(mode.postId)}
            isStatic
            testID="threads-compose-quote"
          />
        ) : null}
        <View style={s.tools}>
          <IconButton
            label={STRINGS.addPhoto}
            icon="photo"
            variant="ghost"
            size="sm"
            onClick={onAddPhoto}
            id={`${testID}-add-photo`}
          />
        </View>
      </View>
    </View>
  );
}

let photoCounter = 0;
function nextPhoto(): Media {
  photoCounter += 1;
  return {
    seed: 12000 + photoCounter * 29,
    ratio: photoCounter % 2 === 0 ? RATIO_SQUARE : RATIO_PORTRAIT,
  };
}

export function ComposeSheet(): React.JSX.Element {
  const s = useComposeStyles();
  const haptics = useHaptics();
  const notify = useNotify();
  const navigation = useNavigation();
  const composer = useComposer();
  const {state, dispatch} = useTextFeedStore();
  const mode = composer.mode;
  const [drafts, setDrafts] = useState<Draft[]>(() => [newDraft()]);
  const [audience, setAudience] = useState<Audience>('anyone');
  const [detent, setDetent] = useState(DETENT_FULL);
  const dirty = isDirty(drafts);

  // Every opening starts a fresh draft at the full stop.
  const wasOpen = useRef(false);
  useEffect(() => {
    const isOpen = mode !== null;
    if (isOpen && !wasOpen.current) {
      // Mention (from a profile) starts the first post with the handle.
      setDrafts([
        {
          ...newDraft(),
          text: mode.kind === 'new' && mode.mention ? `@${mode.mention} ` : '',
        },
      ]);
      setAudience('anyone');
      setDetent(DETENT_FULL);
    }
    wasOpen.current = isOpen;
  }, [mode]);

  const close = composer.close;
  const [isAsking, setAsking] = useState(false);
  const leave = useCallback(
    () => (dirty ? setAsking(true) : close()),
    [dirty, close],
  );
  const update = (index: number, draft: Draft) => {
    setDrafts(current =>
      current.map((item, at) => (at === index ? draft : item)),
    );
  };
  const last = drafts[drafts.length - 1]!;
  const canAdd = last.text.trim().length > 0 || last.media.length > 0;

  const publish = () => {
    if (!mode || !dirty) {
      return;
    }
    const firstId = nextPublishedId(state);
    dispatch({type: 'publish', drafts, mode, audience});
    close();
    haptics.outcome('success');
    const nav = navigation as unknown as {
      navigate: (name: string, params?: object) => void;
    };
    notify(mode.kind === 'reply' ? STRINGS.replied : STRINGS.posted, {
      label: STRINGS.view,
      onPress: () =>
        nav.navigate('Tabs', {
          screen: 'ProfileTab',
          params: {screen: 'Thread', params: {postId: firstId}, initial: false},
        }),
    });
  };

  const title = composeTitle(mode);
  const header = (
    // A library stack centres Post on Cancel: outside one, a content-width Button sits at the row's top.
    <HStack
      hAlign="between"
      vAlign="center"
      gap={2}
      paddingInline={2}
      paddingBlockEnd={2}>
      <View style={s.title} pointerEvents="none">
        <Heading level={4} accessibilityLevel={1}>
          {title}
        </Heading>
      </View>
      <Button
        label={STRINGS.cancel}
        variant="ghost"
        onClick={leave}
        id="threads-compose-cancel"
      />
      <Button
        label={STRINGS.post}
        variant="primary"
        size="sm"
        isDisabled={!dirty}
        onClick={publish}
        id="threads-compose-post"
      />
    </HStack>
  );

  const audienceLabel = AUDIENCES.find(item => item.value === audience)!.label;
  return (
    <>
      <BottomSheet
        isOpen={mode !== null}
        onOpenChange={open => (open ? null : leave())}
        purpose={dirty ? 'form' : 'info'}
        onDismissAttempt={leave}
        label={title}
        height="tall"
        snapPoints={COMPOSE_SNAP_POINTS}
        detentIndex={detent}
        onDetentChange={setDetent}
        header={header}
        padding={0}
        id="threads-compose">
        {mode ? (
          <View style={s.body} testID="threads-compose-body">
            {mode.kind === 'reply' ? (
              <ReplyContext postId={mode.postId} />
            ) : null}
            {drafts.map((draft, index) => (
              <DraftRow
                key={draft.key}
                draft={draft}
                index={index}
                count={drafts.length}
                mode={mode}
                onChange={next => update(index, next)}
                onRemove={() =>
                  setDrafts(current =>
                    current.filter(item => item.key !== draft.key),
                  )
                }
                onAddPhoto={() =>
                  update(index, {
                    ...draft,
                    media: [...draft.media, nextPhoto()],
                  })
                }
                onFocus={() => setDetent(DETENT_FULL)}
              />
            ))}
            <View style={s.addRow}>
              <View style={s.addAvatar}>
                <Avatar name={ME.name} size="xsm" tooltip={false} />
              </View>
              <Button
                label={STRINGS.addToThread}
                variant="ghost"
                size="sm"
                isDisabled={!canAdd}
                onClick={() => setDrafts(current => [...current, newDraft()])}
                id="threads-compose-add"
              />
            </View>
            <View style={s.footer}>
              <DropdownMenu
                items={[]}
                button={{
                  label: audienceLabel,
                  variant: 'ghost',
                  size: 'sm',
                  icon: 'person',
                }}
                id="threads-compose-audience">
                <DropdownMenuRadioGroup
                  label={STRINGS.audienceLabel}
                  value={audience}
                  onChange={value => setAudience(value as Audience)}>
                  {AUDIENCES.map(item => (
                    <DropdownMenuRadioItem
                      key={item.value}
                      value={item.value}
                      label={item.label}
                    />
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenu>
            </View>
          </View>
        ) : (
          <View />
        )}
      </BottomSheet>
      <AlertDialog
        isOpen={isAsking}
        onOpenChange={setAsking}
        title={STRINGS.discardTitle}
        actions={[
          {label: STRINGS.discard, variant: 'destructive', onClick: close},
        ]}
        cancelLabel={STRINGS.keepEditing}
        id="threads-discard"
      />
    </>
  );
}
