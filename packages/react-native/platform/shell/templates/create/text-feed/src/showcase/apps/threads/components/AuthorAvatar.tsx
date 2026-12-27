// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AuthorAvatar: a post's author in the avatar column — the library Avatar (initials on a token colour), the library
 * AvatarRing around it when the person has something new on their profile today, and the library Badge's plus on
 * people you do not follow yet. The whole is one press target (the PressableArea stand-in: the library Pressable with
 * its press state and a 44 pt hit area) that opens the profile; the ring and the plus are said in its name, never only
 * drawn (R46). The face inside is decorative (`alt=""`): the press target is the one screen-reader and keyboard stop.
 */
import React from 'react';
import {Avatar, Badge, useAstryx} from '@astryxdesign/react-native';
import {AvatarRing} from '../../../../local-components/AvatarRing';
import type {AvatarCoreProps} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {ME, person} from '../data';
import {useTextFeedNav} from '../routes';
import {useTextFeedStore} from '../store';
import {STRINGS} from '../strings';
import {PressableArea} from '../_standins/PressableArea';

export interface AuthorAvatarProps {
  personId: string;
  size?: AvatarCoreProps['size'];
  /** Show the follow plus on someone you do not follow (feed rows: yes; compact rows: no). */
  hasFollowBadge?: boolean;
  testID?: string;
}

/** The words a screen reader hears for an author's avatar (pure; exported for tests). */
export function avatarLabel(
  name: string,
  hasNew: boolean,
  isFollowing: boolean,
  hasFollowBadge: boolean,
): string {
  const parts = [formatMessage(STRINGS.openProfile, {name})];
  if (hasNew) {
    parts.push(STRINGS.newOnProfile);
  }
  if (hasFollowBadge && !isFollowing) {
    parts.push(STRINGS.notFollowing);
  }
  return parts.join(', ');
}

export function AuthorAvatar({
  personId,
  size = 'md',
  hasFollowBadge = true,
  testID,
}: AuthorAvatarProps): React.JSX.Element {
  const a = useAstryx();
  const nav = useTextFeedNav();
  const {state} = useTextFeedStore();
  const who = person(personId);
  const isFollowing = personId === ME.id || state.following[personId] === true;
  const showBadge = hasFollowBadge && !isFollowing;
  let face: React.ReactNode = (
    <Avatar name={who.name} alt="" size={size} tooltip={false} />
  );
  if (who.hasNew) {
    face = <AvatarRing>{face}</AvatarRing>;
  }
  if (showBadge) {
    face = (
      <Badge glyph="plus" placement="bottom-end" variant="neutral">
        {face}
      </Badge>
    );
  }
  return (
    <PressableArea
      onPress={() => nav.openPerson(personId)}
      radius={a.tokens.radius.full}
      accessibilityLabel={avatarLabel(
        who.name,
        who.hasNew,
        isFollowing,
        hasFollowBadge,
      )}
      testID={testID}>
      {face}
    </PressableArea>
  );
}
