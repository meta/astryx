// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Glyph — HAND-BUILT STAND-IN for an Icon at an arbitrary colour and size (copied from Photo feed's stand-in; each app
 * owns its folder). The library's `Icon` takes only its named sizes (12–24 dp, text-scaled) and semantic colours; a
 * thumbnail needs its favourite heart and video mark in white over the art, and the select check on the accent. It
 * draws the same glyph the library's `Icon` resolves (`a.icons.resolve`): a built-in name is a vector glyph drawn by the
 * platform's vector view in the colour; an app-registered name is its image, tinted. Decorative unless `label` is given.
 */
import React from 'react';
import {Image} from 'react-native';
import type {ColorValue, ImageStyle, StyleProp} from 'react-native';
import {
  glyphScene,
  NativeVectorView,
  useAstryx,
} from '@astryxdesign/react-native';
import type {IconName} from '@astryxdesign/react-native';

export interface GlyphProps {
  icon: IconName;
  /** The side in dp (the caller decides whether it grows with text, through `a.scaled`). */
  size: number;
  color: ColorValue;
  label?: string;
  style?: StyleProp<ImageStyle>;
  testID?: string;
}

export function Glyph({
  icon,
  size,
  color,
  label,
  style,
  testID,
}: GlyphProps): React.JSX.Element | null {
  const a = useAstryx();
  const resolved = a.icons.resolve(icon);
  const scene = React.useMemo(
    () =>
      resolved?.kind === 'glyph' ? glyphScene(resolved.glyph, color) : null,
    [resolved, color],
  );
  if (!resolved) {
    return null;
  }
  const accessibility = label
    ? {
        accessible: true,
        accessibilityRole: 'image' as const,
        accessibilityLabel: label,
      }
    : {
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no' as const,
      };
  if (resolved.kind === 'glyph') {
    // A colour with no hex form draws nothing (the library's Icon keeps the frame the same way).
    if (scene === null) {
      return null;
    }
    return (
      <NativeVectorView
        testID={testID}
        scene={scene}
        fallback={null}
        pointerEvents="none"
        style={[{width: size, height: size}, style as StyleProp<never>]}
        {...accessibility}
      />
    );
  }
  return (
    <Image
      testID={testID}
      source={resolved.source}
      resizeMode="contain"
      style={[{width: size, height: size, tintColor: color}, style]}
      {...accessibility}
    />
  );
}
