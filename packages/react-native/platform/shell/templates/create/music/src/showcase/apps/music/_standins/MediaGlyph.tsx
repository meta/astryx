// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * HAND-BUILT STAND-IN — the media glyphs the library still lacks. Showcase wave 2 moved play, pause, next, previous,
 * shuffle and repeat to the library's built-in icons (`IconButton`, `ToggleButton icon`); the built-in set (and each
 * theme's icon masks) still has no queue, lyrics, audio-output or speaker glyph (nor repeat-one), and
 * `Icon`/`IconButton` take only a registered `IconName`, so these are drawn from plain Views in the colour the caller
 * passes (a token). Always decorative: the control that holds one carries the name.
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {ColorValue, ViewStyle} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';

export type MediaGlyphName =
  'queue' | 'lyrics' | 'output' | 'speakerLow' | 'speakerHigh';

/** A border colour that paints nothing (the triangle and arc tricks). No token carries "no colour". */
const NONE: ColorValue = 'transparent';

function triangle(
  width: number,
  height: number,
  color: ColorValue,
  pointing: 'right' | 'left',
): ViewStyle {
  return {
    width: 0,
    height: 0,
    borderTopWidth: height / 2,
    borderBottomWidth: height / 2,
    borderTopColor: NONE,
    borderBottomColor: NONE,
    ...(pointing === 'right'
      ? {borderLeftWidth: width, borderLeftColor: color}
      : {borderRightWidth: width, borderRightColor: color}),
  };
}

export function MediaGlyph({
  name,
  size,
  color,
}: {
  name: MediaGlyphName;
  size: number;
  color: ColorValue;
}): React.JSX.Element {
  const a = useAstryx();
  const stroke = Math.max(a.tokens.size.borderWidth * 1.5, size * 0.09);
  const round = a.tokens.radius.full;
  const box: ViewStyle = {
    width: size,
    height: size,
    alignItems: 'center',
    justifyContent: 'center',
    direction: 'ltr',
  };
  let body: React.ReactNode;
  switch (name) {
    case 'queue':
      body = (
        <View style={{gap: size * 0.14}}>
          {[0, 1, 2].map(row => (
            <View key={row} style={[styles.rowCenter, {gap: size * 0.1}]}>
              <View
                style={{
                  width: stroke * 1.4,
                  height: stroke * 1.4,
                  borderRadius: round,
                  backgroundColor: color,
                }}
              />
              <View
                style={{
                  width: size * 0.62,
                  height: stroke,
                  borderRadius: round,
                  backgroundColor: color,
                }}
              />
            </View>
          ))}
        </View>
      );
      break;
    case 'lyrics':
      body = (
        <View
          style={{
            width: size * 0.9,
            height: size * 0.72,
            marginBottom: size * 0.12,
          }}>
          <View
            style={[
              styles.bubble,
              {
                borderWidth: stroke,
                borderColor: color,
                borderRadius: size * 0.2,
                paddingHorizontal: size * 0.16,
                gap: size * 0.1,
              },
            ]}>
            <View
              style={{
                height: stroke,
                borderRadius: round,
                backgroundColor: color,
              }}
            />
            <View
              style={[
                styles.shortLine,
                {height: stroke, borderRadius: round, backgroundColor: color},
              ]}
            />
          </View>
          <View
            style={[
              styles.layer,
              {left: size * 0.16, bottom: -size * 0.14},
              triangle(size * 0.2, size * 0.3, color, 'right'),
            ]}
          />
        </View>
      );
      break;
    case 'output':
      body = (
        <View
          style={[
            styles.cabinet,
            {
              width: size * 0.62,
              height: size * 0.9,
              borderWidth: stroke,
              borderColor: color,
              borderRadius: size * 0.14,
            },
          ]}>
          <View
            style={{
              width: stroke * 1.6,
              height: stroke * 1.6,
              borderRadius: round,
              backgroundColor: color,
            }}
          />
          <View
            style={{
              width: size * 0.32,
              height: size * 0.32,
              borderRadius: round,
              borderWidth: stroke,
              borderColor: color,
            }}
          />
        </View>
      );
      break;
    case 'speakerLow':
    case 'speakerHigh': {
      const waves = name === 'speakerHigh' ? [0.42, 0.72] : [];
      body = (
        <View style={[styles.rowCenter, {width: size, height: size}]}>
          <View
            style={{
              width: size * 0.18,
              height: size * 0.32,
              borderRadius: stroke / 2,
              backgroundColor: color,
            }}
          />
          <View style={triangle(size * 0.26, size * 0.66, color, 'left')} />
          {waves.map(d => (
            <View
              key={d}
              style={[
                styles.layer,
                {
                  left: size * 0.44 - (size * d) / 2,
                  width: size * d,
                  height: size * d,
                  borderRadius: round,
                  borderWidth: stroke,
                  borderColor: NONE,
                  borderRightColor: color,
                },
              ]}
            />
          ))}
        </View>
      );
      break;
    }
  }
  return (
    <View
      style={box}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  rowCenter: {flexDirection: 'row', alignItems: 'center'},
  bubble: {flex: 1, justifyContent: 'center'},
  shortLine: {width: '60%'},
  layer: {position: 'absolute'},
  cabinet: {alignItems: 'center', justifyContent: 'space-evenly'},
});
