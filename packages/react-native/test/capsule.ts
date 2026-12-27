// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Reads a NativeCapsule (src/internal/nativeCapsule.tsx) back as the offset and length it draws, from its pieces'
 * resolved transforms (start cap, scaled middle, end cap), and checks the middle spans exactly between the caps.
 */
import {StyleSheet} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';

const BASE = 100;

type Transform = Record<string, unknown>;

function transforms(node: ReactTestInstance): Record<string, number> {
  const style = StyleSheet.flatten(node.props.style) as {
    transform?: Transform[];
  };
  const out: Record<string, number> = {};
  for (const entry of style.transform ?? []) {
    for (const [key, value] of Object.entries(entry)) {
      const read = value as {__getValue?: () => number} | number;
      out[key] = typeof read === 'number' ? read : (read.__getValue?.() ?? NaN);
    }
  }
  return out;
}

/** The capsule's logical offset and length (axis x: from the start edge, signed back under RTL; axis y: from the top). */
export function capsuleGeometry(
  capsule: ReactTestInstance,
  thickness: number,
  isRTL = false,
): {offset: number; length: number; middle: {shift: number; scale: number}} {
  const pieces = capsule.children.filter(
    (child): child is ReactTestInstance => typeof child !== 'string',
  );
  // The host Animated.View's children: its own host view holds the three pieces.
  const hosts =
    pieces.length === 3
      ? pieces
      : (pieces[0]?.children.filter(
          (child): child is ReactTestInstance => typeof child !== 'string',
        ) ?? []);
  const [middle, start, end] = hosts.map(transforms);
  const axis = start!.translateY !== undefined ? 'y' : 'x';
  const key = axis === 'x' ? 'translateX' : 'translateY';
  const sign = axis === 'x' && isRTL ? -1 : 1;
  const offset = sign * start![key]!;
  const length = sign * end![key]! + thickness - offset;
  const scale = axis === 'x' ? middle!.scaleX! : middle!.scaleY!;
  return {offset, length, middle: {shift: sign * middle![key]!, scale}};
}

/** Whether the middle bar spans exactly from the start cap's centre to the end cap's centre (within 0.5 pt). */
export function middleSpansCaps(
  geometry: ReturnType<typeof capsuleGeometry>,
  thickness: number,
): boolean {
  const {offset, length, middle} = geometry;
  if (length <= thickness) {
    return middle.scale <= 0.01;
  }
  const span = middle.scale * BASE;
  const centre = middle.shift + BASE / 2;
  return (
    Math.abs(span - (length - thickness)) < 0.5 &&
    Math.abs(centre - (offset + length / 2)) < 0.5
  );
}
