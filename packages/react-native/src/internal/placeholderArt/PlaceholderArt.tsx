// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PlaceholderArt — deterministic, token-coloured stand-in artwork seeded by a string, for offline demo imagery. Not media and not a photo.
 * @input seed, ratio, recipe, tone, radius, label, alt; id/isHidden
 * @output a clipped frame filled with a gradient in the tone's colours and two or more seeded shapes (split, stripes,
 *   orbs, grid or horizon) from two tones' palettes; an optional caption on a scrim at the bottom edge
 * @position Image fallbacks and sources in demos, album and post tiles, pager pages
 * RN/system control: none fits — React Native has no gradient view; plain Views with React Native 0.88's
 *   `backgroundImage` linear-gradient style (no dependency), each over a solid start colour.
 * Composition: decorative by default (hidden from screen readers); with `alt` the frame is one image element named by
 *   it. Colours come from the theme on every render, so the same seed changes with the theme and the mode.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {baseTargetProps} from '../base';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {composeArt} from './compose';
import type {PlaceholderArtCoreProps} from './props';
import {
  artPalettes,
  gradientFill,
  shapeStyle,
  usePlaceholderArtStyles,
} from './PlaceholderArt.styles';
import {screenReaderElementProps} from '../screenReaderElement';

export type PlaceholderArtProps = PlaceholderArtCoreProps & RNBaseProps;

export function PlaceholderArt({
  seed,
  ratio,
  recipe,
  tone,
  radius = 'none',
  label,
  alt = '',
  ...base
}: PlaceholderArtProps): React.JSX.Element {
  const s = usePlaceholderArtStyles();
  const a = useAstryx();
  const art = React.useMemo(
    () => composeArt(seed, recipe, tone),
    [seed, recipe, tone],
  );
  const palettes = React.useMemo(() => artPalettes(a), [a]);
  const primary = palettes[art.tone];
  const accent = palettes[art.accentTone];
  const isDecorative = alt.trim() === '';
  const a11y = isDecorative
    ? {
        accessible: false,
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants' as const,
      }
    : {
        ...screenReaderElementProps(),
        accessibilityRole: 'image' as const,
        accessibilityLabel: alt,
      };
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...a11y}
      {...baseProps}
      style={[
        s.root,
        ratio !== undefined ? {aspectRatio: ratio} : s.fillParent,
        s.radius[radius],
        gradientFill(primary[0], primary[2], art.angle),
        baseProps.style,
      ]}>
      {art.shapes.map((shape, index) => (
        <View
          key={index}
          testID={
            baseProps.testID ? `${baseProps.testID}-shape-${index}` : undefined
          }
          style={shapeStyle(shape, primary, accent, a)}
        />
      ))}
      {label ? (
        <View style={s.caption}>
          <RNText
            style={s.captionWords}
            numberOfLines={1}
            {...textRamp('label')}>
            {label}
          </RNText>
        </View>
      ) : null}
    </View>
  );
}
