// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Profiles: yours (the Me tab) and someone else's (pushed from a note's author or a comment). The header — avatar,
 * name and handle, bio, the three counts (Following, Followers, Likes & saves) and Edit profile or Follow — scrolls with
 * the notes below it in the same two-column grid as Home. Yours has three sections (Notes, Saved, Liked; the library's
 * TabList); Saved and Liked list what you saved and liked this session.
 */
import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import {
  Avatar,
  Button,
  Heading,
  Tab,
  TabList,
  Text,
  useAstryx,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify} from '../chrome';
import {compactCount, findNote, ME, notesBy, person} from '../data';
import type {Note} from '../data';
import type {NotesRootParams} from '../routes';
import {savedNotes, useNotesStore} from '../store';
import {STRINGS} from '../strings';
import {NotesGrid} from '../components/NotesGrid';
import {useScreenScrollProps} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

/** The profile avatar side (a core Avatar size). */
export const PROFILE_AVATAR = 72;

type Section = 'notes' | 'saved' | 'liked';

const useProfileStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    screen: {flex: 1, backgroundColor: a.tokens.color.backgroundBody},
    header: {paddingHorizontal: space.s4, paddingTop: space.s4, gap: space.s4},
    who: {flexDirection: 'row', alignItems: 'center', gap: space.s4},
    whoWords: {flex: 1, gap: space.s1},
    stats: {flexDirection: 'row', alignItems: 'center', gap: space.s5},
    stat: {alignItems: 'flex-start'},
    statsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s4,
      flexWrap: 'wrap',
    },
    action: {marginStart: 'auto'},
    sections: {paddingTop: space.s2},
    empty: {paddingVertical: space.s10, alignItems: 'center'},
  };
});

function Stat({
  count,
  label,
  testID,
}: {
  count: number;
  label: string;
  testID: string;
}): React.JSX.Element {
  const s = useProfileStyles();
  return (
    <View
      style={s.stat}
      accessible
      accessibilityLabel={formatMessage(STRINGS.statLabel, {
        count: compactCount(count),
        label,
      })}
      testID={testID}>
      <Text weight="semibold">{compactCount(count)}</Text>
      <Text type="supporting" color="secondary">
        {label}
      </Text>
    </View>
  );
}

export function ProfileView({personId}: {personId: string}): React.JSX.Element {
  const a = useAstryx();
  const s = useProfileStyles();
  const notify = useNotify();
  const scroll = useScreenScrollProps();
  const {state, dispatch} = useNotesStore();
  const who = person(personId);
  const isMe = personId === ME.id;
  const isFollowing = state.following[personId] === true;
  const [section, setSection] = useState<Section>('notes');
  const own = useMemo(() => notesBy(personId), [personId]);
  const notes = useMemo((): readonly Note[] => {
    if (section === 'saved') {
      return savedNotes(state);
    }
    if (section === 'liked') {
      return Object.keys(state.liked)
        .filter(id => state.liked[id])
        .map(id => findNote(id))
        .filter((note): note is Note => note !== undefined);
    }
    return own;
  }, [section, own, state]);
  const followers = who.followers + (!isMe && isFollowing ? 1 : 0);

  const header = (
    <View style={s.header} testID="notes-profile-header">
      <View style={s.who}>
        <Avatar name={who.name} size={PROFILE_AVATAR} tooltip={false} />
        <View style={s.whoWords}>
          <Heading level={1} weight="semibold">
            {who.name}
          </Heading>
          <Text type="supporting" color="secondary">{`@${who.handle}`}</Text>
        </View>
      </View>
      <Text>{who.bio}</Text>
      <View style={s.statsRow}>
        <View style={s.stats}>
          <Stat
            count={who.following}
            label={STRINGS.profileFollowing}
            testID="notes-profile-following"
          />
          <Stat
            count={followers}
            label={STRINGS.profileFollowers}
            testID="notes-profile-followers"
          />
          <Stat
            count={who.likesAndSaves}
            label={STRINGS.profileLikes}
            testID="notes-profile-likes"
          />
        </View>
        <View style={s.action}>
          {isMe ? (
            <Button
              label={STRINGS.profileEdit}
              variant="secondary"
              size="sm"
              onClick={() => notify(STRINGS.profileEditSoon)}
              id="notes-profile-edit"
            />
          ) : (
            <Button
              label={isFollowing ? STRINGS.following : STRINGS.follow}
              variant={isFollowing ? 'secondary' : 'primary'}
              size="sm"
              onClick={() => dispatch({type: 'toggleFollow', personId})}
              id="notes-profile-follow"
            />
          )}
        </View>
      </View>
      {isMe ? (
        <View style={s.sections}>
          <TabList
            value={section}
            onChange={value => setSection(value as Section)}
            layout="fill"
            hasDivider
            id="notes-profile-sections">
            <Tab
              value="notes"
              label={STRINGS.profileNotes}
              id="notes-profile-notes"
            />
            <Tab
              value="saved"
              label={STRINGS.profileSaved}
              id="notes-profile-saved"
            />
            <Tab
              value="liked"
              label={STRINGS.profileLiked}
              id="notes-profile-liked"
            />
          </TabList>
        </View>
      ) : null}
      {notes.length === 0 ? (
        <View style={s.empty}>
          <Text color="secondary">
            {section === 'saved' ? STRINGS.savedEmpty : STRINGS.profileEmpty}
          </Text>
        </View>
      ) : null}
    </View>
  );
  return (
    <View
      style={s.screen}
      testID={isMe ? 'notes-me' : `notes-person-${personId}`}>
      <NotesGrid
        key={section}
        notes={notes}
        header={header}
        scrollProps={scroll}
        footer={<View style={{height: a.tokens.space.s4}} />}
        testID="notes-profile-grid"
      />
    </View>
  );
}

export function MeScreen(): React.JSX.Element {
  return <ProfileView personId={ME.id} />;
}

export function PersonScreen({
  route,
}: StackScreenProps<NotesRootParams, 'Person'>): React.JSX.Element {
  return <ProfileView personId={route.params.personId} />;
}
