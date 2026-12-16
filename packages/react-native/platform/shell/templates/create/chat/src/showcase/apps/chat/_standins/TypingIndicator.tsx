// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Showcase stand-in for the lab ChatTypingIndicator, which is web-only (gap G12: graduate + RN port); not an Astryx
 * component.
 * Three dots pulsing in turn inside the library's incoming bubble (`ChatMessageBubble hasTail`), at the bottom of the thread. In a group the
 * typists' avatars stack in the gutter and a short line reads "2 typing". Under Reduce Motion the dots hold still.
 * Accessibility: the bubble is one element named like the lab's grammar-aware label ("Sam is typing", "Ana and Ben are
 * typing", "3 people are typing"), announced politely once per change (the library's `useAnnounceOnChange`).
 */
import React from 'react';
import {Animated, Text as RNText, View} from 'react-native';
import {
  ChatMessageBubble,
  useAnnounceOnChange,
  useAstryx,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {useMotion} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {textStyle} from '@astryxdesign/react-native/theme';
import type {Person} from '../data';
import {STRINGS} from '../strings';
import {GroupAvatar, ToneAvatar} from './ToneAvatar';

const DOTS = [0, 1, 2];
/** The resting dot opacity between pulses (no Astryx emphasis/opacity token exists; gap ledger). */
const DOT_REST = 0.35;

const useStyles = createStyles(a => {
  const {space, radius, color} = a.tokens;
  const dot = space.s2;
  return {
    row: {flexDirection: 'row', alignItems: 'flex-end', gap: space.s1_5},
    column: {gap: space.s1, alignItems: 'flex-start'},
    dots: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      height: textStyle(a, 'large').lineHeight,
    },
    dot: {
      width: dot,
      height: dot,
      borderRadius: radius.full,
      backgroundColor: color.textSecondary,
    },
    words: {
      ...textStyle(a, 'supporting'),
      color: color.textSecondary,
      paddingStart: space.s3,
    },
  };
});

/** The lab's grammar for who is typing. */
export function typingLabel(people: readonly Person[]): string {
  if (people.length === 1) {
    return formatMessage(STRINGS.typingOne, {name: people[0]!.name});
  }
  if (people.length === 2) {
    return formatMessage(STRINGS.typingTwo, {
      first: people[0]!.name,
      second: people[1]!.name,
    });
  }
  return formatMessage(STRINGS.typingMany, {count: String(people.length)});
}

export function TypingIndicator({
  people,
  isGroup,
}: {
  people: readonly Person[];
  isGroup: boolean;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useStyles();
  const motion = useMotion();
  const [values] = React.useState(() =>
    DOTS.map(() => new Animated.Value(DOT_REST)),
  );
  React.useEffect(() => {
    if (motion.reduced) {
      values.forEach(value => value.setValue(1));
      return undefined;
    }
    const step = motion.duration / 2;
    const loop = Animated.loop(
      Animated.stagger(
        step / 1.5,
        values.map(value =>
          Animated.sequence([
            Animated.timing(value, {
              toValue: 1,
              duration: step,
              easing: motion.easing,
              useNativeDriver: true,
              isInteraction: false,
            }),
            Animated.timing(value, {
              toValue: DOT_REST,
              duration: step,
              easing: motion.easing,
              useNativeDriver: true,
              isInteraction: false,
            }),
          ]),
        ),
      ),
    );
    loop.start();
    return () => loop.stop();
  }, [values, motion.reduced, motion.duration, motion.easing]);
  const label = typingLabel(people);
  useAnnounceOnChange(label);
  const avatar = isGroup ? (
    people.length > 1 ? (
      <GroupAvatar people={people} size="sm" />
    ) : people[0] ? (
      <ToneAvatar person={people[0]} size="sm" />
    ) : null
  ) : null;
  return (
    <View style={s.column} testID="messages-typing">
      <View style={s.row}>
        {avatar}
        <View accessible accessibilityLabel={label} accessibilityRole="text">
          <ChatMessageBubble tone="sender" hasTail>
            <View style={s.dots}>
              {values.map((value, index) => (
                <Animated.View
                  key={index}
                  style={[
                    s.dot,
                    {
                      opacity: value,
                      transform: [
                        {
                          scale: value.interpolate({
                            inputRange: [DOT_REST, 1],
                            outputRange: [0.85, 1],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              ))}
            </View>
          </ChatMessageBubble>
        </View>
      </View>
      {isGroup && people.length > 1 ? (
        <RNText
          style={[
            s.words,
            {
              paddingStart:
                a.tokens.size.elementSm +
                a.tokens.space.s1_5 +
                a.tokens.space.s3,
            },
          ]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          {formatMessage(STRINGS.typingShort, {count: String(people.length)})}
        </RNText>
      ) : null}
    </View>
  );
}
