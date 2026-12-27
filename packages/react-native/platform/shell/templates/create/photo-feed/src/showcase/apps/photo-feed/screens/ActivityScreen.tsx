// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Activity: what happened to your posts and profile — likes, comments, mentions and new followers — grouped Today,
 * This week and Earlier, as library Items (avatar leading; the post's art or a Follow button trailing). Opening the
 * tab clears its badge.
 */
import React, {useEffect, useMemo} from 'react';
import {ScrollView, View} from 'react-native';
import {
  Avatar,
  Button,
  Item,
  Text,
  useAstryx,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {ACTIVITY, person} from '../data';
import type {Activity} from '../data';
import {usePhotoNav} from '../routes';
import {usePhotoStore} from '../store';
import {STRINGS} from '../strings';
import {useScreenStyles} from './styles';
import {useIsFocused, useScreenScrollProps} from '../../../../nav';
import {FULL_WIDTH_ROW} from '../../../shared/rows';

const DAY = 24 * 60;

export function activityGroups(
  items: readonly Activity[],
): {label: string; items: Activity[]}[] {
  const groups = [
    {
      label: STRINGS.activityToday,
      items: items.filter(item => item.minutesAgo < DAY),
    },
    {
      label: STRINGS.activityWeek,
      items: items.filter(
        item => item.minutesAgo >= DAY && item.minutesAgo < 7 * DAY,
      ),
    },
    {
      label: STRINGS.activityEarlier,
      items: items.filter(item => item.minutesAgo >= 7 * DAY),
    },
  ];
  return groups.filter(group => group.items.length > 0);
}

export function activityText(item: Activity): string {
  switch (item.kind) {
    case 'liked':
      return STRINGS.activityLiked;
    case 'commented':
      return formatMessage(STRINGS.activityCommented, {text: item.text ?? ''});
    case 'followed':
      return STRINGS.activityFollowed;
    case 'mentioned':
      return formatMessage(STRINGS.activityMentioned, {text: item.text ?? ''});
  }
}

function ActivityRow({item}: {item: Activity}): React.JSX.Element {
  const a = useAstryx();
  const nav = usePhotoNav();
  const {state, dispatch} = usePhotoStore();
  const who = person(item.personId);
  const isFollowing = state.following[who.id] === true;
  const end =
    item.kind === 'followed' ? (
      <Button
        label={isFollowing ? STRINGS.following : STRINGS.followBack}
        variant={isFollowing ? 'secondary' : 'primary'}
        size="sm"
        onClick={() => dispatch({type: 'toggleFollow', personId: who.id})}
        id={`photo-activity-follow-${item.id}`}
      />
    ) : item.art ? (
      <View style={{width: a.tokens.size.elementLg}}>
        <PlaceholderArt seed={String(item.art.seed)} ratio={1} />
      </View>
    ) : undefined;
  return (
    <Item
      {...FULL_WIDTH_ROW}
      label={`${who.handle} ${activityText(item)}`}
      labelLines={3}
      startContent={<Avatar name={who.name} alt="" size="md" tooltip={false} />}
      endContent={end}
      isHighlighted={item.isNew && state.activityUnread > 0}
      onClick={() => nav.openPerson(who.id)}
      id={`photo-activity-${item.id}`}
    />
  );
}

export function ActivityScreen(): React.JSX.Element {
  const s = useScreenStyles();
  const scroll = useScreenScrollProps();
  const isFocused = useIsFocused();
  const {dispatch} = usePhotoStore();
  // Read once the person has seen the tab: leaving it clears the badge and the highlight.
  useEffect(() => {
    if (!isFocused) {
      return;
    }
    return () => dispatch({type: 'readActivity'});
  }, [isFocused, dispatch]);
  const groups = useMemo(() => activityGroups(ACTIVITY), []);
  return (
    <View style={s.screen} testID="photo-activity" collapsable={false}>
      <ScrollView {...scroll}>
        {groups.map(group => (
          <View key={group.label}>
            <View style={s.section}>
              <Text type="label" weight="semibold">
                {group.label}
              </Text>
            </View>
            {group.items.map(item => (
              <ActivityRow key={item.id} item={item} />
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
