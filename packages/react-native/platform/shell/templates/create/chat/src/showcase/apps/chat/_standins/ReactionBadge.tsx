// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Showcase stand-in for a tapback badge on a bubble's corner (gap G11: `ChatMessage reactions` and the lab
 * ChatReactionBar are web-only); not an Astryx component.
 * ReactionBadge: the chosen reactions pinned to the bubble's top corner (on the side away from the sender), a small
 * pill on the popover surface ringed in the body colour. Decorative: the bubble's own name lists the reactions.
 * The reaction picker itself is not a stand-in: it is an inline group of the library ContextMenu's rows (so the
 * menu describes as data and iOS shows the system context menu with the lifted bubble); see thread/MessageRow.tsx.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {textStyle} from '@astryxdesign/react-native/theme';
import type {Reaction} from '../data';

const useStyles = createStyles(a => {
  const {space, radius, color, size} = a.tokens;
  return {
    badge: {
      position: 'absolute',
      top: -space.s3,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s0_5,
      paddingHorizontal: space.s1_5,
      paddingVertical: space.s0_5,
      borderRadius: radius.full,
      backgroundColor: color.backgroundPopover,
      borderWidth: size.borderWidth * 2,
      borderColor: color.backgroundBody,
    },
    badgeMine: {start: -space.s3},
    badgeTheirs: {end: -space.s3},
    badgeSelected: {backgroundColor: color.accentMuted},
    badgeEmoji: {...textStyle(a, 'supporting')},
    badgeCount: {...textStyle(a, 'supporting'), color: color.textSecondary},
  };
});

export function ReactionBadge({
  reactions,
  isMine,
  mineReacted,
}: {
  reactions: readonly Reaction[];
  isMine: boolean;
  mineReacted: boolean;
}): React.JSX.Element | null {
  const s = useStyles();
  if (reactions.length === 0) {
    return null;
  }
  const unique = Array.from(new Set(reactions.map(reaction => reaction.emoji)));
  return (
    <View
      testID="messages-reaction-badge"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        s.badge,
        isMine ? s.badgeMine : s.badgeTheirs,
        mineReacted && s.badgeSelected,
      ]}>
      {unique.map(emoji => (
        <RNText key={emoji} style={s.badgeEmoji}>
          {emoji}
        </RNText>
      ))}
      {reactions.length > 1 ? (
        <RNText style={s.badgeCount}>{String(reactions.length)}</RNText>
      ) : null}
    </View>
  );
}
