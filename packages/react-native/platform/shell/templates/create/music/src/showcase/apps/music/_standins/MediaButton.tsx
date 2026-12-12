// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * HAND-BUILT STAND-IN — a borderless button for the Now Playing tool row (Lyrics, audio output, Queue), the controls
 * whose glyphs the library still lacks. The transport (previous, play/pause, next) uses the library's `IconButton` with
 * the built-in media icons since showcase wave 2; `IconButton` draws only a registered `IconName` and has no selected
 * state, so it cannot hold these hand-drawn glyphs or the Lyrics toggle. Same idea as IconButton: a circular,
 * at-least-minimum-touch-target button with the library's platform press feedback (`usePressFeedback`: the iOS overlay,
 * the Android ripple), a name, and an optional selected state (a toggle such as Lyrics). It fires on release inside it.
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {ColorValue} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import {
  MIN_TOUCH_TARGET,
  Pressable,
  usePressFeedback,
} from '@astryxdesign/react-native';
import {MediaGlyph} from './MediaGlyph';
import type {MediaGlyphName} from './MediaGlyph';

export type MediaButtonSize = 'sm' | 'md';

/** Glyph side per size, from the element size tokens. */
export function mediaGlyphSide(
  a: ReturnType<typeof useAstryx>,
  size: MediaButtonSize,
): number {
  const {elementSm, elementMd} = a.tokens.size;
  return size === 'sm' ? elementSm * 0.6 : elementMd * 0.6;
}

export interface MediaButtonProps {
  glyph: MediaGlyphName;
  label: string;
  onPress: () => void;
  size?: MediaButtonSize;
  /** The glyph colour (a token); default the primary icon colour. */
  color?: ColorValue;
  /** A toggle's state: drawn as a filled disc, read as selected. */
  isSelected?: boolean;
  isDisabled?: boolean;
  hint?: string;
  testID?: string;
}

export function MediaButton({
  glyph,
  label,
  onPress,
  size = 'md',
  color,
  isSelected,
  isDisabled,
  hint,
  testID,
}: MediaButtonProps): React.JSX.Element {
  const a = useAstryx();
  const c = a.tokens.color;
  const side = mediaGlyphSide(a, size);
  const frame = Math.max(MIN_TOUCH_TARGET, side + a.tokens.space.s4);
  const feedback = usePressFeedback(frame / 2);
  const glyphColor = isDisabled
    ? c.iconDisabled
    : isSelected
      ? c.onAccent
      : (color ?? c.iconPrimary);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{
        disabled: isDisabled === true,
        ...(isSelected !== undefined ? {selected: isSelected} : null),
      }}
      disabled={isDisabled}
      onPress={onPress}
      android_ripple={
        feedback.androidRipple
          ? {...feedback.androidRipple, borderless: true, radius: frame / 2}
          : undefined
      }
      hitSlop={a.tokens.space.s1}
      style={[
        styles.center,
        {width: frame, height: frame, borderRadius: frame / 2},
      ]}>
      {state => (
        <>
          {isSelected ? (
            <View
              style={[
                styles.disc,
                {
                  width: frame - a.tokens.space.s2,
                  height: frame - a.tokens.space.s2,
                  borderRadius: frame,
                  backgroundColor: c.accent,
                },
              ]}
            />
          ) : null}
          <MediaGlyph name={glyph} size={side} color={glyphColor} />
          {feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: {alignItems: 'center', justifyContent: 'center'},
  disc: {position: 'absolute'},
});
