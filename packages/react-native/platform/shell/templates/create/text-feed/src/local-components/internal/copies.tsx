// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Small pieces of @astryxdesign/react-native that the app-local components need and that no package entry publishes:
 * constants, pure functions and an examples frame, copied here so the app copies import only the public API (the
 * create templates generated from the showcases may import nothing else). Each block names its source in the library;
 * keep them in step by hand if the library changes them.
 */
import React from 'react';
import {
  Platform,
  View,
  type HostInstance,
  type Insets,
  type TextStyle,
} from 'react-native';
import {
  MIN_TOUCH_TARGET,
  useAstryx,
  type Astryx,
  type StackCoreProps,
  type TextCoreProps,
} from '@astryxdesign/react-native';

// ——— BottomSheet/BottomSheet.styles: the sheet's numbers (InlineSheet uses BottomSheet's).
export const SHEET_HEIGHT_FRACTION = {
  hug: 0.92,
  capped: 0.62,
  tall: 0.92,
} as const;
export const SHEET_SWIPE = {
  dismissFraction: 0.25,
  dismissVelocity: 0.5,
  claim: 6,
} as const;
export const SHEET_DETENTS = {
  dedup: 48,
  peekMaxRatio: 0.25,
  peekScrim: 0.3,
  dismissOvershoot: 0.4,
  projectionFactor: 0.998 / (1 - 0.998),
  projectionMinTravel: 48,
} as const;
/** UIKit-style springs (response in seconds, damping ratio) and the rubber band. */
export const SHEET_MOTION = {
  /** Settle and present: the theme's `smooth` spring (0.5 s, no bounce: UIKit's sheet). */
  spring: 'smooth',
  rubberBand: 0.55,
  rest: {restDisplacementThreshold: 0.5, restSpeedThreshold: 0.5},
} as const;

// ——— platform/constants.
export function isIOS(): boolean {
  return Platform.OS === 'ios';
}

export function isAndroid(): boolean {
  return Platform.OS === 'android';
}

// ——— platform/gestures/dragSnap: the drawn (JavaScript) drag is allowed only under test; a build without the native
// drag-and-snap view rests at its stop and warns once.
export function isDrawnDragAllowed(): boolean {
  const host = globalThis as {process?: {env?: {NODE_ENV?: string}}};
  return host.process?.env?.NODE_ENV === 'test';
}

let warnedNoNativeDrag = false;

export function warnNoNativeDrag(component: string): void {
  if (warnedNoNativeDrag) {
    return;
  }
  warnedNoNativeDrag = true;
  console.warn(
    `Astryx: ${component} found no native drag-and-snap view, so it rests at its stop and does not drag (nor does any other sheet or toast in this app). The view is part of the "controls" capability, which this build does not link: add "controls" to package.json astryx.capabilities (or the plugin's capabilities in app.json), regenerate the native projects and rebuild. \`astryx-react-native doctor\` lists every component that needs it.`,
  );
}

// ——— Stack/Stack.styles: a spacing step in dp.
export type SpaceStep = NonNullable<StackCoreProps['gap']>;
const SPACE_TOKEN: Readonly<
  Record<SpaceStep, keyof Astryx['tokens']['space']>
> = {
  0: 's0',
  0.5: 's0_5',
  1: 's1',
  1.5: 's1_5',
  2: 's2',
  3: 's3',
  4: 's4',
  5: 's5',
  6: 's6',
  8: 's8',
  10: 's10',
};

export function spaceValue(a: Astryx, step: SpaceStep): number {
  return a.tokens.space[SPACE_TOKEN[step]];
}

// ——— Text/Text.styles: weight overrides per family, through the provider's font registry.
type TextWeightName = NonNullable<TextCoreProps['weight']>;
type FontFamilyRole = keyof Astryx['tokens']['font']['family'];

export function fontWeights(
  a: Astryx,
): Record<FontFamilyRole, Record<TextWeightName, TextStyle>> {
  const {family, weight} = a.tokens.font;
  const faces = (stack: readonly string[]) => ({
    normal: {...a.fonts.resolve(stack, weight.normal)},
    medium: {...a.fonts.resolve(stack, weight.medium)},
    semibold: {...a.fonts.resolve(stack, weight.semibold)},
    bold: {...a.fonts.resolve(stack, weight.bold)},
  });
  return {
    body: faces(family.body),
    heading: faces(family.heading),
    code: faces(family.code),
  };
}

// ——— Layout/internal/samples: the examples' preview frame (a bordered box as wide as its parent).
export function SampleFrame({
  height,
  children,
}: {
  height?: 'short' | 'tall';
  children: React.ReactNode;
}): React.JSX.Element {
  const a = useAstryx();
  return (
    <View
      style={[
        {
          alignSelf: 'stretch',
          borderColor: a.border(),
          borderWidth: a.tokens.size.borderWidth,
          borderRadius: a.tokens.radius.container,
          overflow: 'hidden',
        },
        height !== undefined && {
          height: a.tokens.space.s12 * (height === 'short' ? 4 : 8),
        },
      ]}>
      {children}
    </View>
  );
}

// ——— internal/nativeDriver and platform/gestures/dragSnap constants.
export const USE_NATIVE_DRIVER = true;
/** A drag-and-snap bound that never binds (the library's DRAG_SNAP_UNBOUNDED). */
export const DRAG_SNAP_UNBOUNDED = 1e9;

// ——— platform/hitTarget: the padding that brings a measured press target up to the platform's touch floor.
const half = (deficit: number) => Math.ceil(Math.max(0, deficit) / 2);

function hitSlopFor(
  width: number,
  height: number,
  floor: number = MIN_TOUCH_TARGET,
): Insets | undefined {
  const horizontal = half(floor - width);
  const vertical = half(floor - height);
  if (horizontal === 0 && vertical === 0) {
    return undefined;
  }
  return {top: vertical, bottom: vertical, left: horizontal, right: horizontal};
}

const sameInsets = (a: Insets | undefined, b: Insets | undefined) =>
  a === b ||
  (a !== undefined &&
    b !== undefined &&
    a.top === b.top &&
    a.bottom === b.bottom &&
    a.left === b.left &&
    a.right === b.right);

/** Measures `ref` once it is laid out and returns the padding it needs (undefined until measured or when none). */
export function useHitSlop(
  ref: React.RefObject<HostInstance | null>,
): Insets | undefined {
  const [slop, setSlop] = React.useState<Insets | undefined>(undefined);
  React.useLayoutEffect(() => {
    const node = ref.current;
    // The test renderer's host mocks may not implement measure.
    if (node === null || typeof node.measure !== 'function') {
      return;
    }
    node.measure((_x, _y, width, height) => {
      if (width > 0 || height > 0) {
        const next = hitSlopFor(width, height);
        setSlop(current => (sameInsets(current, next) ? current : next));
      }
    });
  });
  return slop;
}
