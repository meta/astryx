// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TurnGlyph — a small HAND-BUILT STAND-IN for turn arrows (gap ledger: Maps · map glyphs; turn arrows). The library's
 * everyday icons now carry `directions`, `location`, `layers`, `phone`, `bookmark` and `share` (the app uses those
 * directly), but no turn-left / turn-right glyphs: this rotates the library `arrowUp` icon for left / right / straight
 * and uses `check` for arrive. Swap for built-in `turnLeft` / `turnRight` icons when added.
 * Decorative: always hidden from screen readers; the row or banner around it carries the words.
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Icon} from '@astryxdesign/react-native';
import type {Turn} from '../geo';

const TURN_STYLES = StyleSheet.create({
  start: {},
  straight: {},
  arrive: {},
  left: {transform: [{rotate: '-90deg'}]},
  right: {transform: [{rotate: '90deg'}]},
});

export function TurnGlyph({
  turn,
  color = 'primary',
  size = 'md',
}: {
  turn: Turn;
  color?: 'primary' | 'secondary' | 'inherit';
  size?: 'sm' | 'md' | 'lg';
}): React.JSX.Element {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={TURN_STYLES[turn]}>
      <Icon
        icon={turn === 'arrive' ? 'check' : 'arrowUp'}
        color={color}
        size={size}
      />
    </View>
  );
}
