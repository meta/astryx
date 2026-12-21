// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A note card in the two-column feed: the cover (the library's PlaceholderArt at the note's ratio, rounded top
 * corners), the title (two lines at most), the author's avatar and name, and the like count with a heart. The card opens the note; the heart likes it in place. One accessibility element: the card's label
 * reads the title, the author and the count; Like is its accessibility action (a heart inside the card's button is not
 * reachable on its own on iOS; rulebook R11).
 */
import React from 'react';
import {View} from 'react-native';
import type {AccessibilityActionEvent} from 'react-native';
import {
  Avatar,
  Icon,
  Text,
  useAstryx,
  useHaptics,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import type {Astryx} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {scaledLineHeight} from '@astryxdesign/react-native/theme';
import {compactCount, person} from '../data';
import type {Note} from '../data';
import {useNotesNav} from '../routes';
import {noteCounts, useNotesStore} from '../store';
import {STRINGS} from '../strings';
import {PressableArea} from '../_standins/PressableArea';

/** The card's avatar side (a core Avatar size). */
export const CARD_AVATAR = 20;

const useCardStyles = createStyles(a => {
  const {space, radius} = a.tokens;
  return {
    card: {
      borderRadius: radius.container,
      overflow: 'hidden',
      backgroundColor: a.tokens.color.backgroundSurface,
    },
    words: {padding: space.s2, gap: space.s2},
    title: {minHeight: scaledLineHeight(a, 'label')},
    footer: {flexDirection: 'row', alignItems: 'center', gap: space.s1},
    name: {flex: 1},
    count: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      paddingStart: space.s1,
    },
  };
});

/**
 * A card's height at `width` before it is measured: the cover's exact height plus the words at the current text size
 * (two title lines, the footer line, the paddings and gaps). The masonry corrects it from the first layout.
 */
export function estimateCardHeight(
  a: Astryx,
  note: Note,
  width: number,
): number {
  const {space} = a.tokens;
  const cover = width / note.images[0]!.ratio;
  const title = scaledLineHeight(a, 'label') * 2;
  const footer = Math.max(CARD_AVATAR, scaledLineHeight(a, 'supporting'));
  return cover + space.s2 * 3 + title + footer;
}

export function NoteCard({
  note,
  width,
  testID = `notes-card-${note.id}`,
}: {
  note: Note;
  width: number;
  testID?: string;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useCardStyles();
  const haptics = useHaptics();
  const nav = useNotesNav();
  const {state, dispatch} = useNotesStore();
  const author = person(note.authorId);
  const counts = noteCounts(state, note);
  const likes =
    counts.likes === 1
      ? STRINGS.likesOne
      : formatMessage(STRINGS.likesMany, {count: compactCount(counts.likes)});
  const label = formatMessage(STRINGS.noteCard, {
    title: note.title,
    name: author.name,
    likes,
  });
  const toggleLike = () => {
    haptics.toggle(!counts.isLiked);
    dispatch({type: 'toggleLike', noteId: note.id});
  };
  const onAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'like') {
      toggleLike();
    }
  };
  return (
    <PressableArea
      style={s.card}
      radius={a.tokens.radius.container}
      onPress={() => nav.openNote(note.id)}
      accessibilityLabel={label}
      accessibilityState={{selected: counts.isLiked}}
      accessibilityActions={[
        {name: 'like', label: counts.isLiked ? STRINGS.unlike : STRINGS.like},
      ]}
      onAccessibilityAction={onAction}
      testID={testID}>
      <View style={{width}}>
        <PlaceholderArt
          seed={String(note.images[0]!.seed)}
          ratio={note.images[0]!.ratio}
        />
      </View>
      <View style={s.words}>
        <View style={s.title}>
          <Text type="label" weight="semibold" maxLines={2}>
            {note.title}
          </Text>
        </View>
        <View style={s.footer}>
          <Avatar
            name={author.name}
            alt=""
            size={CARD_AVATAR}
            tooltip={false}
          />
          <View style={s.name}>
            <Text type="supporting" color="secondary" maxLines={1}>
              {author.name}
            </Text>
          </View>
          <PressableArea
            style={s.count}
            radius={a.tokens.radius.full}
            onPress={toggleLike}
            accessibilityLabel={counts.isLiked ? STRINGS.unlike : STRINGS.like}
            testID={`${testID}-like`}>
            <Icon
              icon={counts.isLiked ? 'heartFill' : 'heart'}
              size="xsm"
              color={counts.isLiked ? 'error' : 'secondary'}
            />
            <Text type="supporting" color="secondary" id={`${testID}-likes`}>
              {compactCount(counts.likes)}
            </Text>
          </PressableArea>
        </View>
      </View>
    </PressableArea>
  );
}
