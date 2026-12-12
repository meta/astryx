// Copyright (c) Meta Platforms, Inc. and affiliates.

// Stack spacing (rn-library.md section 4; proposal B §2.2). The core spacing steps (0 … 10) map to the theme's
// `space.s<n>` tokens; every padding and gap the stacks draw comes from these tables. Shared by Stack, HStack and
// VStack (one layout engine, Stack/internal/StackFrame.tsx).
import type {ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import type {SpaceTokens} from '../theme/generated/Tokens';
import type {Astryx} from '../theme/useAstryx';
import type {StackCoreProps} from './Stack.contract';

export type SpaceStep = NonNullable<StackCoreProps['gap']>;
export const SPACE_STEPS: readonly SpaceStep[] = [
  0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10,
];

const SPACE_TOKEN: Readonly<Record<SpaceStep, keyof SpaceTokens>> = {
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

/** A spacing step in dp, for layout code that needs the number (a child cancelling its stack's padding). */
export function spaceValue(a: Astryx, step: SpaceStep): number {
  return a.tokens.space[SPACE_TOKEN[step]];
}

/** One style per step, keyed by `String(step)` (`'0.5'`). */
function byStep(
  a: Astryx,
  style: (dp: number) => ViewStyle,
): Record<string, ViewStyle> {
  return Object.fromEntries(
    SPACE_STEPS.map(step => [String(step), style(spaceValue(a, step))]),
  );
}

export const useStackStyles = createStyles(a => ({
  gap: byStep(a, dp => ({gap: dp})),
  // Yoga resolves an edge as start/end, then the axis, then all sides, which is core's override order.
  padding: byStep(a, dp => ({padding: dp})),
  paddingInline: byStep(a, dp => ({paddingHorizontal: dp})),
  paddingInlineStart: byStep(a, dp => ({paddingStart: dp})),
  paddingInlineEnd: byStep(a, dp => ({paddingEnd: dp})),
  paddingBlock: byStep(a, dp => ({paddingVertical: dp})),
  paddingBlockStart: byStep(a, dp => ({paddingTop: dp})),
  paddingBlockEnd: byStep(a, dp => ({paddingBottom: dp})),
  // The examples' sample tile (Stack/internal/ExampleTile.tsx), so alignment and spacing are visible.
  exampleTile: {
    backgroundColor: a.tokens.color.backgroundMuted,
    borderRadius: a.tokens.radius.inner,
    paddingHorizontal: a.tokens.space.s3,
    paddingVertical: a.tokens.space.s2,
  },
  // A taller tile, so cross-axis alignment (vAlign, Grid's align) shows against its neighbours.
  exampleTileTall: {paddingVertical: a.tokens.space.s6},
  exampleFrame: {
    borderColor: a.border(),
    borderWidth: a.tokens.size.borderWidth,
    borderRadius: a.tokens.radius.container,
  },
}));
