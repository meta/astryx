// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Showcase stand-in for an Avatar tone (gap: Avatar `tone` / colour); not an Astryx component.
 * The library Avatar draws initials on the gray fallback pairing only; the brief asks for initials on token colours, so
 * this draws a circle in `background<Tone>` with the initials in `text<Tone>`, an optional online dot, and a two-up
 * stack for groups. Swap for `Avatar tone=` when the library offers it.
 * Accessibility: decorative unless `label` is given (rows and bubbles already name the person).
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {textStyle} from '@astryxdesign/react-native/theme';
import type {Person} from '../data';
import {avatarSide, toneOf} from '../styles';

type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const useStyles = createStyles(a => {
  const {radius, size, color} = a.tokens;
  return {
    circle: {
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    dot: {
      position: 'absolute',
      bottom: 0,
      end: 0,
      borderRadius: radius.full,
      backgroundColor: color.success,
      borderWidth: size.borderWidth * 2,
      borderColor: color.backgroundBody,
    },
    stack: {position: 'relative'},
    first: {position: 'absolute', top: 0, start: 0},
    second: {position: 'absolute', bottom: 0, end: 0},
    ring: {
      borderWidth: size.borderWidth * 2,
      borderColor: color.backgroundBody,
    },
    label: {
      ...textStyle(a, 'label'),
      ...a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.semibold,
      ),
    },
  };
});

const HIDDEN = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

export function ToneAvatar({
  person,
  size = 'md',
  isStatusShown = false,
  label,
  side: ownSide,
}: {
  person: Person;
  size?: Size;
  isStatusShown?: boolean;
  label?: string;
  side?: number;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useStyles();
  const side = ownSide ?? avatarSide(a, size);
  const tone = toneOf(a, person.tone);
  const dot = Math.max(a.tokens.space.s2, Math.round(side / 4));
  return (
    <View
      style={{width: side, height: side}}
      {...(label
        ? {
            accessible: true,
            accessibilityRole: 'image' as const,
            accessibilityLabel: label,
          }
        : HIDDEN)}>
      <View
        style={[
          s.circle,
          {width: side, height: side, backgroundColor: tone.fill},
        ]}>
        <RNText
          allowFontScaling={false}
          style={[
            s.label,
            {
              color: tone.mark,
              fontSize: Math.round(side * 0.4),
              lineHeight: Math.round(side * 0.5),
            },
          ]}>
          {person.initials}
        </RNText>
      </View>
      {isStatusShown && person.isOnline ? (
        <View style={[s.dot, {width: dot, height: dot}]} />
      ) : null}
    </View>
  );
}

/**
 * The share of a group avatar's side each member's circle takes. Two circles at the next size down overlapped by most of
 * their width, so the front one (and its ring) covered the back one's initials (visual audit VA-39); at this share
 * they cross only at the corners, the way the system Messages pair reads.
 */
const GROUP_MEMBER_SHARE = 0.64;

/** A group's avatar: the first two members, the second overlapping the first's lower trailing corner. */
export function GroupAvatar({
  people,
  size = 'lg',
  label,
}: {
  people: readonly Person[];
  size?: Size;
  label?: string;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useStyles();
  const side = avatarSide(a, size);
  const [first, second] = people;
  if (!first) {
    return <View style={{width: side, height: side}} />;
  }
  if (!second) {
    return (
      <ToneAvatar person={first} size={size} {...(label ? {label} : null)} />
    );
  }
  const inner = Math.round(side * GROUP_MEMBER_SHARE);
  const ring = a.tokens.size.borderWidth * 2;
  return (
    <View
      style={[s.stack, {width: side, height: side}]}
      {...(label
        ? {
            accessible: true,
            accessibilityRole: 'image' as const,
            accessibilityLabel: label,
          }
        : HIDDEN)}>
      <View style={s.first}>
        <ToneAvatar person={first} side={inner} />
      </View>
      {/* The ring is drawn outside the circle, inside the group's square. */}
      <View style={[s.second, s.ring, {borderRadius: inner + ring}]}>
        <ToneAvatar person={second} side={inner} />
      </View>
    </View>
  );
}
