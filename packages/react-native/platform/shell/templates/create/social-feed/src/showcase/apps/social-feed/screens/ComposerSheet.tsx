// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Create post (`Composer`, a full-height native `formSheet`): Cancel leading and Post trailing in its header (rulebook
 * R18; Post stays dimmed until there is something to post), your name with an audience picker (the library's Selector:
 * a short option list is a menu, R33), the post text (the library's TextArea, focused on open), an attached photo with
 * a remove button, and "Add to your post" as the library's filter Chips (Photo attaches procedural art; Feeling adds a
 * line). Leaving with a draft — Cancel, a swipe down, Android back — asks first (R16, R21) with the library AlertDialog
 * (Discard, destructive; Keep Editing): the system action sheet on iOS through the platform package, Material's dialog
 * on Android. React Navigation's `usePreventRemove` holds the sheet: it is a navigation `formSheet` route, so
 * BottomSheet's `onDismissAttempt` does not apply (gap ledger); a discard replays the held navigation action. Post closes the
 * sheet; the post appears at the top of Home and the "Posting…" bar shows above the tab bar.
 */
import React, {useEffect, useRef, useState} from 'react';
import {ScrollView, View} from 'react-native';
import {
  AlertDialog,
  Avatar,
  Button,
  Token,
  TokenGroup,
  Heading,
  HStack,
  IconButton,
  MediaTheme,
  Selector,
  Text,
  TextArea,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {ME} from '../data';
import type {Audience} from '../data';
import type {SocialRootParams} from '../routes';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {usePreventRemove} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

/** The photo a new post attaches (procedural art; the demo has no photo library). */
export const COMPOSER_PHOTO_SEED = 6100;

const AUDIENCES: {value: Audience; label: string}[] = [
  {value: 'public', label: STRINGS.audiencePublic},
  {value: 'friends', label: STRINGS.audienceFriends},
  {value: 'onlyMe', label: STRINGS.audienceOnlyMe},
];

const useComposerStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    root: {flex: 1, backgroundColor: color.backgroundSurface},
    titleFrame: {
      position: 'absolute',
      start: 0,
      end: 0,
      top: space.s3,
      bottom: space.s2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    content: {padding: space.s4, gap: space.s4},
    who: {flexDirection: 'row', alignItems: 'center', gap: space.s3},
    whoWords: {flex: 1, gap: space.s1, alignItems: 'flex-start'},
    photo: {position: 'relative'},
    remove: {position: 'absolute', top: space.s2, end: space.s2},
    add: {gap: space.s2},
  };
});

export function composedText(text: string, feeling: boolean): string {
  return feeling ? `${text.trim()}${STRINGS.feelingSuffix}` : text.trim();
}

export function ComposerSheet({
  navigation,
  route,
}: StackScreenProps<SocialRootParams, 'Composer'>): React.JSX.Element {
  const s = useComposerStyles();
  const {dispatch} = useSocialStore();
  const [text, setText] = useState('');
  const [audience, setAudience] = useState<Audience>('friends');
  const [extras, setExtras] = useState<readonly string[]>(
    route.params?.withPhoto ? ['photo'] : [],
  );
  const [isPosted, setPosted] = useState(false);
  const hasPhoto = extras.includes('photo');
  const feeling = extras.includes('feeling');
  const canPost = text.trim().length > 0 || hasPhoto;
  const isDirty = !isPosted && (text.trim().length > 0 || hasPhoto || feeling);

  // The navigation action a dirty sheet held back; a discard replays it.
  const held = useRef<Parameters<typeof navigation.dispatch>[0] | null>(null);
  const [isAsking, setAsking] = useState(false);
  usePreventRemove(isDirty, ({data}) => {
    held.current = data.action;
    setAsking(true);
  });
  const discard = () => {
    const action = held.current;
    held.current = null;
    if (action) {
      navigation.dispatch(action);
    }
  };

  const post = () => {
    if (!canPost) {
      return;
    }
    dispatch({
      type: 'publish',
      text: composedText(text, feeling),
      audience,
      ...(hasPhoto ? {photoSeed: COMPOSER_PHOTO_SEED} : null),
    });
    setPosted(true);
  };
  // Once the sheet is no longer held: close it (Home shows the new post first; the bar says it is posting).
  useEffect(() => {
    if (isPosted) {
      navigation.goBack();
    }
  }, [isPosted, navigation]);

  return (
    <View style={s.root} testID="social-composer">
      {/* A library stack centres Post on Cancel: outside one, a content-width Button sits at the row's top. */}
      <HStack
        hAlign="between"
        vAlign="center"
        paddingInline={2}
        paddingBlockStart={3}
        paddingBlockEnd={2}>
        <View style={s.titleFrame} pointerEvents="none">
          <Heading level={4} accessibilityLevel={1}>
            {STRINGS.composerTitle}
          </Heading>
        </View>
        <Button
          label={STRINGS.composerCancel}
          variant="ghost"
          onClick={() => navigation.goBack()}
          id="social-composer-cancel"
        />
        <Button
          label={STRINGS.composerPost}
          variant="primary"
          size="sm"
          isDisabled={!canPost}
          onClick={post}
          id="social-composer-post"
        />
      </HStack>
      <ScrollView
        nestedScrollEnabled
        contentContainerStyle={s.content}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled">
        <View style={s.who}>
          <Avatar name={ME.name} size={48} tooltip={false} />
          <View style={s.whoWords}>
            <Text weight="semibold">{ME.name}</Text>
            <Selector
              label={STRINGS.composerAudience}
              isLabelHidden
              options={AUDIENCES}
              value={audience}
              onChange={value => setAudience(value as Audience)}
              size="sm"
              variant="secondary"
              id="social-composer-audience"
            />
          </View>
        </View>
        <TextArea
          label={STRINGS.composerText}
          isLabelHidden
          placeholder={formatMessage(STRINGS.composerPromptName, {
            name: ME.first,
          })}
          value={text}
          onChange={setText}
          rows={5}
          hasAutoFocus
          id="social-composer-text"
        />
        {hasPhoto ? (
          <View style={s.photo} testID="social-composer-photo">
            <PlaceholderArt
              seed={String(COMPOSER_PHOTO_SEED)}
              ratio={4 / 3}
              radius="container"
              alt={STRINGS.composerPhotoLabel}
            />
            <View style={s.remove}>
              <MediaTheme mode="dark">
                <IconButton
                  label={STRINGS.composerRemovePhoto}
                  icon="close"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setExtras(current =>
                      current.filter(item => item !== 'photo'),
                    )
                  }
                  id="social-composer-remove-photo"
                />
              </MediaTheme>
            </View>
          </View>
        ) : null}
        <View style={s.add}>
          <Text type="label" weight="semibold">
            {STRINGS.composerAddToPost}
          </Text>
          <TokenGroup
            label={STRINGS.composerAddToPost}
            type="multiple"
            value={extras}
            onChange={setExtras}
            layout="wrap"
            id="social-composer-add">
            <Token
              label={STRINGS.composerPhotoChip}
              value="photo"
              icon="photo"
              variant="filter"
            />
            <Token
              label={STRINGS.composerFeelingChip}
              value="feeling"
              variant="filter"
            />
          </TokenGroup>
        </View>
      </ScrollView>
      <AlertDialog
        isOpen={isAsking}
        onOpenChange={setAsking}
        title={STRINGS.discardTitle}
        actions={[
          {label: STRINGS.discard, variant: 'destructive', onClick: discard},
        ]}
        cancelLabel={STRINGS.keepEditing}
        id="social-composer-discard"
      />
    </View>
  );
}
