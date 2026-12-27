// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/nativeCapsule.tsx
 * @input A capsule's offset and length along an axis (Animated nodes the native driver moves), its thickness and colour
 * @output `NativeCapsule`: a bar with fully rounded ends that moves and resizes on the native animation driver (no
 *   JavaScript per frame): two round caps that translate, and a middle bar that translates and scales, so the ends stay
 *   round at every length (a scaled single bar would stretch its rounding)
 * @position Shared runtime for the library's sliding indicators (TabList's indicator, PageDots, Outline's indicator,
 *   SearchField's capsule). Native-driver props only (transforms), so `offset` and `length` may be driven with
 *   `useNativeDriver: true`. Horizontal capsules sit at the parent's logical start edge and follow the reading direction
 *   (under right-to-left the offset runs from the right); vertical ones sit at the top. Decorative: hidden from screen
 *   readers.
 *
 * The pieces overlap (the middle covers the inner half of each cap; at the shortest length the caps coincide), so a
 * translucent colour is never painted on them: they get its opaque RGB and the capsule's box takes its alpha as
 * `opacity`, composited once (iOS group opacity; Android `needsOffscreenAlphaCompositing`). A colour this file cannot
 * read (a platform colour) is painted as given.
 */
import React from 'react';
import {Animated, StyleSheet} from 'react-native';
import type {ColorValue, StyleProp, ViewStyle} from 'react-native';

/** The middle bar's laid-out length before scaling (pt). */
const BASE = 100;
/** The smallest scale (a zero scale makes a singular transform). */
const MIN_SCALE = 0.001;

type AnimatedNumber =
  | Animated.Value
  | Animated.AnimatedInterpolation<number>
  | Animated.AnimatedAddition;

export interface NativeCapsuleProps {
  /** `x`: horizontal (a TabList indicator, a dot); `y`: vertical (Outline's indicator). */
  readonly axis: 'x' | 'y';
  /** Distance from the parent's logical start edge (x) or top (y) to the capsule's start (pt). */
  readonly offset: AnimatedNumber;
  /** The capsule's length along the axis, its round ends included (pt); below `thickness` it draws one circle. */
  readonly length: AnimatedNumber;
  /** Its thickness across the axis (pt); the ends are half circles of this diameter. */
  readonly thickness: number;
  readonly color: ColorValue;
  /** Right-to-left (x only): the offset runs from the parent's right edge. */
  readonly isRTL?: boolean;
  /** Placement across the axis (`bottom: 0` for an indicator under a row; `start` for a vertical rule). A background colour here is ignored: `color` paints the capsule. */
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
}

/** `node + value` as an Animated node (native-driver ready). */
const plus = (node: AnimatedNumber, value: number) => Animated.add(node, value);
const times = (node: AnimatedNumber, value: number) =>
  Animated.multiply(node, value);
/** max(node, floor) on the native driver. */
const atLeast = (node: AnimatedNumber, floor: number) =>
  (node as Animated.Value).interpolate({
    inputRange: [floor, floor + 1],
    outputRange: [floor, floor + 1],
    extrapolateLeft: 'clamp',
    extrapolateRight: 'extend',
  });

/** The pieces' transforms for an offset and length (pure; the parts the tests read). */
export function capsuleTransforms(
  axis: 'x' | 'y',
  offset: AnimatedNumber,
  length: AnimatedNumber,
  thickness: number,
  isRTL = false,
) {
  const sign = axis === 'x' && isRTL ? -1 : 1;
  const move = (node: AnimatedNumber) =>
    axis === 'x'
      ? {translateX: sign === 1 ? node : times(node, -1)}
      : {translateY: node};
  // Never shorter than one circle: below `thickness` the end cap stays on the start cap (no 2t blob).
  const drawn = atLeast(length, thickness);
  // The middle bar spans [offset + t/2, offset + length - t/2]; laid out BASE long at the start and scaled about its
  // centre, it moves by offset + length/2 - BASE/2.
  const middleShift = plus(Animated.add(offset, times(drawn, 0.5)), -BASE / 2);
  const middleScale = (drawn as Animated.Value).interpolate({
    inputRange: [thickness, thickness + BASE],
    outputRange: [MIN_SCALE, 1],
    extrapolateLeft: 'clamp',
    extrapolateRight: 'extend',
  });
  return {
    start: [move(offset)],
    middle: [
      move(middleShift),
      axis === 'x' ? {scaleX: middleScale} : {scaleY: middleScale},
    ],
    end: [move(plus(Animated.add(offset, drawn), -thickness))],
  };
}

/**
 * A colour's opaque RGB and its alpha (0–1), for `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()` and `rgba()`; null
 * for anything else (a named or platform colour), which is painted as given.
 */
export function splitAlpha(
  color: ColorValue,
): {opaque: string; alpha: number} | null {
  if (typeof color !== 'string') {
    return null;
  }
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(color.trim());
  if (hex) {
    let digits = hex[1]!;
    if (digits.length <= 4) {
      digits = digits
        .split('')
        .map(d => d + d)
        .join('');
    }
    const alpha =
      digits.length === 8 ? parseInt(digits.slice(6, 8), 16) / 255 : 1;
    return {opaque: `#${digits.slice(0, 6)}`, alpha};
  }
  const rgb =
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+%?)\s*)?\)$/i.exec(
      color.trim(),
    );
  if (rgb) {
    const a =
      rgb[4] === undefined
        ? 1
        : rgb[4].endsWith('%')
          ? parseFloat(rgb[4]) / 100
          : parseFloat(rgb[4]);
    const channel = (value: string) =>
      Math.max(0, Math.min(255, Math.round(parseFloat(value))))
        .toString(16)
        .padStart(2, '0');
    return {
      opaque: `#${channel(rgb[1]!)}${channel(rgb[2]!)}${channel(rgb[3]!)}`,
      alpha: Math.max(0, Math.min(1, a)),
    };
  }
  return null;
}

export function NativeCapsule({
  axis,
  offset,
  length,
  thickness,
  color,
  isRTL = false,
  style,
  testID,
}: NativeCapsuleProps): React.JSX.Element {
  const t = React.useMemo(
    () => capsuleTransforms(axis, offset, length, thickness, isRTL),
    [axis, offset, length, thickness, isRTL],
  );
  const split = splitAlpha(color);
  // Opaque colours are painted as given; a translucent one paints its RGB, the alpha going on the box.
  const alpha = split !== null && split.alpha < 1 ? split.alpha : null;
  const paint = alpha !== null ? split!.opaque : color;
  // The box spans the parent along the axis (so the pieces' start edge is the parent's) and is `thickness` across.
  const across =
    axis === 'x'
      ? {start: 0, end: 0, height: thickness}
      : {top: 0, bottom: 0, width: thickness};
  const piece = (along: number, round: boolean): ViewStyle => ({
    position: 'absolute',
    ...(axis === 'x'
      ? {start: 0, top: 0, width: along, height: thickness}
      : {top: 0, start: 0, height: along, width: thickness}),
    backgroundColor: paint,
    ...(round ? {borderRadius: thickness / 2} : null),
  });
  return (
    <Animated.View
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      // A translucent colour: the alpha once, on the box (the pieces overlap).
      {...(alpha !== null ? {needsOffscreenAlphaCompositing: true} : null)}
      style={[
        styles.box,
        across,
        style,
        styles.noFill,
        alpha !== null ? {opacity: alpha} : null,
      ]}
      {...(testID !== undefined ? {testID} : null)}>
      <Animated.View style={[piece(BASE, false), {transform: t.middle}]} />
      <Animated.View style={[piece(thickness, true), {transform: t.start}]} />
      <Animated.View style={[piece(thickness, true), {transform: t.end}]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: {position: 'absolute', overflow: 'visible'},
  // The box itself is never painted (it spans the whole parent along the axis).
  noFill: {backgroundColor: 'transparent'},
});
