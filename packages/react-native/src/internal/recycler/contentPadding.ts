// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/recycler/contentPadding.ts
 * @input a scroll view's `contentContainerStyle`
 * @output the style split in two: its numeric padding (top, bottom, and the side edges as given: left / right /
 *   start / end) and every other key, which stays on the content container
 * @position The recycling engine (Recycler) sets its content container's height and places its slots absolutely, so a
 *   padding left on the container would move the in-flow header but not the slots (and not the height). The engine
 *   applies the padding itself instead: the top before the header and the rows, the bottom after the last row, the
 *   sides as each slot's (and the header's) insets. The longhands win over the shorthands, as in React Native's layout
 *   (`paddingTop` over `paddingVertical` over `padding`; the logical `paddingStart` / `paddingEnd` and the physical
 *   `paddingLeft` / `paddingRight` are kept apart, so the layout resolves them in the text direction as it would the
 *   container's own padding). Only numbers are taken: a percentage padding has no base here (the content height is the
 *   engine's), so it is dropped; pad a row's own view for a relative inset.
 *   Imports only React Native, as the engine.
 */
import {StyleSheet} from 'react-native';
import type {StyleProp, ViewStyle} from 'react-native';

/** The side edges, as the slot's absolute insets take them. */
export interface SideInsets {
  readonly left?: number;
  readonly right?: number;
  readonly start?: number;
  readonly end?: number;
}

export interface ContentPadding {
  readonly top: number;
  readonly bottom: number;
  /** The side edges as given (empty when none). */
  readonly side: SideInsets;
  /** The container style with every padding key removed. */
  readonly rest: ViewStyle | undefined;
}

const PADDING_KEYS = [
  'padding',
  'paddingVertical',
  'paddingHorizontal',
  'paddingTop',
  'paddingBottom',
  'paddingLeft',
  'paddingRight',
  'paddingStart',
  'paddingEnd',
  'paddingBlock',
  'paddingBlockStart',
  'paddingBlockEnd',
  'paddingInline',
  'paddingInlineStart',
  'paddingInlineEnd',
] as const;

type PaddingKey = (typeof PADDING_KEYS)[number];

const NO_PADDING: ContentPadding = {
  top: 0,
  bottom: 0,
  side: {},
  rest: undefined,
};

/** The first number among `keys` in `style` (the longhand first), or undefined. */
function first(
  style: Partial<Record<PaddingKey, unknown>>,
  keys: readonly PaddingKey[],
): number | undefined {
  for (const key of keys) {
    const value = style[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
  }
  return undefined;
}

/** Splits a content container style into its numeric padding and the rest (see the file header). */
export function splitContentPadding(
  style: StyleProp<ViewStyle>,
): ContentPadding {
  if (style == null) {
    return NO_PADDING;
  }
  const flat = (StyleSheet.flatten(style) ?? {}) as ViewStyle &
    Partial<Record<PaddingKey, unknown>>;
  if (!PADDING_KEYS.some(key => flat[key] !== undefined)) {
    return {...NO_PADDING, rest: flat};
  }
  const rest: Record<string, unknown> = {...flat};
  for (const key of PADDING_KEYS) {
    delete rest[key];
  }
  const top =
    first(flat, [
      'paddingTop',
      'paddingBlockStart',
      'paddingVertical',
      'paddingBlock',
      'padding',
    ]) ?? 0;
  const bottom =
    first(flat, [
      'paddingBottom',
      'paddingBlockEnd',
      'paddingVertical',
      'paddingBlock',
      'padding',
    ]) ?? 0;
  const start = first(flat, [
    'paddingStart',
    'paddingInlineStart',
    'paddingHorizontal',
    'paddingInline',
    'padding',
  ]);
  const end = first(flat, [
    'paddingEnd',
    'paddingInlineEnd',
    'paddingHorizontal',
    'paddingInline',
    'padding',
  ]);
  const left = first(flat, ['paddingLeft']);
  const right = first(flat, ['paddingRight']);
  const side: SideInsets = {
    ...(start !== undefined && start !== 0 ? {start} : null),
    ...(end !== undefined && end !== 0 ? {end} : null),
    ...(left !== undefined && left !== 0 ? {left} : null),
    ...(right !== undefined && right !== 0 ? {right} : null),
  };
  return {
    top: Math.max(0, top),
    bottom: Math.max(0, bottom),
    side,
    rest: rest as ViewStyle,
  };
}

/** The same side insets as padding (the header's wrapper), or null when there are none. */
export function sidePadding(side: SideInsets): ViewStyle | null {
  const style: ViewStyle = {
    ...(side.start !== undefined ? {paddingStart: side.start} : null),
    ...(side.end !== undefined ? {paddingEnd: side.end} : null),
    ...(side.left !== undefined ? {paddingLeft: side.left} : null),
    ...(side.right !== undefined ? {paddingRight: side.right} : null),
  };
  return Object.keys(style).length > 0 ? style : null;
}
