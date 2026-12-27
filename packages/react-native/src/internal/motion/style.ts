// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Binds motion values to style slots the native driver can move (React Native 0.88's native-animated allowlist:
 * transforms, opacity, corner radii, shadow opacity and radius, and colours). A layout slot (width, height, flex,
 * margins, position) is a type error, never a value that silently stops moving: the 0.88 native driver cannot animate
 * layout (LayoutAnimation stays the tool for that). Static values for other slots go in a style beside this one:
 * `style={[styles.card, motionStyle({opacity})]}` on an Animated view.
 */
import type {
  Animated,
  ColorValue,
  ImageStyle,
  TextStyle,
  ViewStyle,
} from 'react-native';
import {animatedNodeOf, isMotionValue} from './motionValue';
import type {MotionAngle, MotionValue} from './motionValue';

/** The number slots a motion value may move. */
export const MOTION_NUMBER_SLOTS = [
  'opacity',
  'borderRadius',
  'borderTopLeftRadius',
  'borderTopRightRadius',
  'borderBottomLeftRadius',
  'borderBottomRightRadius',
  'borderTopStartRadius',
  'borderTopEndRadius',
  'borderBottomStartRadius',
  'borderBottomEndRadius',
  'borderStartStartRadius',
  'borderStartEndRadius',
  'borderEndStartRadius',
  'borderEndEndRadius',
  'shadowOpacity',
  'shadowRadius',
] as const;

/** The colour slots a motion value may move. */
export const MOTION_COLOR_SLOTS = [
  'backgroundColor',
  'borderColor',
  'borderTopColor',
  'borderBottomColor',
  'borderLeftColor',
  'borderRightColor',
  'borderStartColor',
  'borderEndColor',
  'color',
  'tintColor',
] as const;

/** The transforms a motion number may move. */
export const MOTION_NUMBER_TRANSFORMS = [
  'translateX',
  'translateY',
  'scale',
  'scaleX',
  'scaleY',
  'perspective',
] as const;

/** The transforms a motion angle may move. */
export const MOTION_ANGLE_TRANSFORMS = [
  'rotate',
  'rotateX',
  'rotateY',
  'rotateZ',
  'skewX',
  'skewY',
] as const;

type NumberSlot = (typeof MOTION_NUMBER_SLOTS)[number];
type ColorSlot = (typeof MOTION_COLOR_SLOTS)[number];
type NumberTransform = (typeof MOTION_NUMBER_TRANSFORMS)[number];
type AngleTransform = (typeof MOTION_ANGLE_TRANSFORMS)[number];

type MotionNumberInput = MotionValue<'number'> | number;
type MotionAngleInput = MotionValue<'angle'> | MotionAngle;
type MotionColorInput = MotionValue<'color'> | ColorValue;

type TransformKey = NumberTransform | AngleTransform;
type TransformInput<P extends TransformKey> = P extends NumberTransform
  ? MotionNumberInput
  : MotionAngleInput;

/** One transform entry, one key each: a number transform takes a motion number, rotate and skew a motion angle. */
export type MotionTransform = {
  [P in TransformKey]: {readonly [Q in P]: TransformInput<P>} & {
    readonly [Q in Exclude<TransformKey, P>]?: never;
  };
}[TransformKey];

type StyleKey = keyof ViewStyle | keyof TextStyle | keyof ImageStyle;

/**
 * The slots `motionStyle` takes. Every other style key is `never`, so a motion value (or anything) in a layout slot
 * fails to compile.
 */
export type MotionStyle = {readonly [K in NumberSlot]?: MotionNumberInput} & {
  readonly [K in ColorSlot]?: MotionColorInput;
} & {
  readonly transform?: readonly MotionTransform[];
} & {
  readonly [
    K in Exclude<StyleKey, NumberSlot | ColorSlot | 'transform'>
  ]?: never;
};

/** What `motionStyle` returns: a style for an Animated view, text or image. */
export type MotionBoundStyle = Animated.WithAnimatedValue<
  ViewStyle & {readonly color?: ColorValue; readonly tintColor?: ColorValue}
>;

const NUMBER_SLOTS: ReadonlySet<string> = new Set(MOTION_NUMBER_SLOTS);
const COLOR_SLOTS: ReadonlySet<string> = new Set(MOTION_COLOR_SLOTS);
const NUMBER_TRANSFORMS: ReadonlySet<string> = new Set(
  MOTION_NUMBER_TRANSFORMS,
);
const ANGLE_TRANSFORMS: ReadonlySet<string> = new Set(MOTION_ANGLE_TRANSFORMS);

function unanimatable(slot: string): never {
  throw new Error(
    `Astryx: a motion value in the style slot "${slot}", which the native driver cannot move (motion styles take transforms, opacity, corner radii, shadow opacity/radius and colours).`,
  );
}

function bound(slot: string, value: unknown, allowed: boolean): unknown {
  if (!isMotionValue(value)) {
    return value;
  }
  if (!allowed) {
    unanimatable(slot);
  }
  return animatedNodeOf(value);
}

/**
 * [style] with each motion value replaced by its native node, for an Animated component's `style`. Throws for a motion
 * value in a slot the native driver cannot move (reachable only past the types).
 */
export function motionStyle(style: MotionStyle): MotionBoundStyle {
  const out: Record<string, unknown> = {};
  for (const [slot, value] of Object.entries(style)) {
    if (value === undefined) {
      continue;
    }
    if (slot === 'transform') {
      out.transform = (value as readonly Record<string, unknown>[]).map(
        entry => {
          const mapped: Record<string, unknown> = {};
          for (const [name, part] of Object.entries(entry)) {
            mapped[name] = bound(
              `transform.${name}`,
              part,
              NUMBER_TRANSFORMS.has(name) || ANGLE_TRANSFORMS.has(name),
            );
          }
          return mapped;
        },
      );
      continue;
    }
    out[slot] = bound(
      slot,
      value,
      NUMBER_SLOTS.has(slot) || COLOR_SLOTS.has(slot),
    );
  }
  return out as MotionBoundStyle;
}
