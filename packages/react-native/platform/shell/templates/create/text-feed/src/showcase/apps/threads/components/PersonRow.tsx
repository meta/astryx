// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PersonRow: a person in a list (Search's suggestions and results) — the library Item with the avatar (in the library
 * AvatarRing when they have something new), the name, "handle · N followers", and a Follow / Following library Button.
 * The row opens the profile; the button follows without opening it (its own press target).
 */
import React from 'react';
import {Avatar, Button, Item} from '@astryxdesign/react-native';
import {AvatarRing} from '../../../../local-components/AvatarRing';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {compactCount} from '../data';
import type {Person} from '../data';
import {useTextFeedNav} from '../routes';
import {useTextFeedStore} from '../store';
import {STRINGS} from '../strings';
import {FULL_WIDTH_ROW} from '../../../shared/rows';

export function PersonRow({
  who,
  testID = `threads-person-${who.id}`,
}: {
  who: Person;
  testID?: string;
}): React.JSX.Element {
  const nav = useTextFeedNav();
  const {state, dispatch} = useTextFeedStore();
  const isFollowing = state.following[who.id] === true;
  const avatar = <Avatar name={who.name} alt="" size="md" tooltip={false} />;
  return (
    <Item
      {...FULL_WIDTH_ROW}
      id={testID}
      label={who.name}
      description={formatMessage(STRINGS.personLine, {
        handle: who.handle,
        count: compactCount(who.followers),
      })}
      startContent={who.hasNew ? <AvatarRing>{avatar}</AvatarRing> : avatar}
      endContent={
        <Button
          label={isFollowing ? STRINGS.followingButton : STRINGS.follow}
          variant={isFollowing ? 'secondary' : 'primary'}
          size="sm"
          onClick={() => dispatch({type: 'toggleFollow', personId: who.id})}
          id={`${testID}-follow`}
        />
      }
      onClick={() => nav.openPerson(who.id)}
      {...(who.hasNew ? {stateLabel: STRINGS.newOnProfile} : null)}
    />
  );
}
