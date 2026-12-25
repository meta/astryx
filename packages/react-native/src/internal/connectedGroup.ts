// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/connectedGroup.ts
 * @input A connected group's orientation, disabled flag and how it joins its members
 * @output `ConnectedGroupContext`, `useConnectedGroup()`, `connectedCorners(position, orientation)` and
 *   `connectedMemberStyle(group, position)`: what a press control inside a group reads to disable itself and to
 *   join its neighbours
 * @position Cross-batch runtime moved here at the wave-3 merge (B06 wrote it as ButtonGroupContext in
 *   src/ButtonGroup/internal/; B07's InputGroup needed the same for Button addons). Providers: ButtonGroup
 *   (`join: 'corners'`, B06's GroupFrame), InputGroup (`join: 'flush'`, B07); ToggleButtonGroup's `spaced` frame
 *   (core: separate toggles `spacing-1` apart) joins none. Readers: B03's
 *   ButtonFrame (Button, IconButton) and B06's ToggleButton. Position comes from B01's PositionContext
 *   (`withPositions`), never from cloned props.
 *
 * Joining (core ButtonGroup / InputGroup):
 * - `corners`: members keep their own fill and border; the corners a member shares with a neighbour are square,
 *   only the group's outer corners stay rounded.
 * - `flush`: the group draws the one border, fill edge and radius (InputGroup's row clips to it); members drop their
 *   own border, radius and shadow.
 *
 * A component that renders its own inner press controls while it is a group member (TextInput's clear button,
 * NumberInput's steppers) wraps its content in `ConnectedGroupReset`, so only the group's direct members join.
 */
import React from 'react';
import type {ColorValue, ViewStyle} from 'react-native';
import type {Position} from './composition';

export interface ConnectedGroupValue {
  readonly orientation: 'horizontal' | 'vertical';
  readonly isDisabled: boolean;
  readonly join: 'corners' | 'flush';
  /**
   * Whether a member Button, IconButton or ToggleButton shrinks on its own press (usePressScale). Core gives a Button
   * no `pressable` style inside a ButtonGroup, so ButtonGroup members stay still; ToggleButtonGroup and InputGroup
   * members (core: no ButtonGroup context) shrink. SegmentedControl's segments are not buttons and never shrink.
   */
  readonly isMemberPressScaled: boolean;
  /**
   * The seam a `corners` group draws between members (ButtonGroup): core's `borderInlineStart` / `borderBlockStart` on
   * every later member, in `color.border`, or `color.onAccent` before a primary or destructive member. Each member
   * draws it as its own leading border (`connectedSeamStyle`), so a seam is as tall as the member it starts, never
   * the row: a separate divider view stretched to the tallest member and stood out past a shorter one.
   */
  readonly seam?: {
    readonly width: number;
    readonly color: ColorValue;
    readonly solidColor: ColorValue;
  };
}

export const ConnectedGroupContext =
  React.createContext<ConnectedGroupValue | null>(null);
ConnectedGroupContext.displayName = 'AstryxConnectedGroupContext';

/** The nearest connected group (ButtonGroup, ToggleButtonGroup, InputGroup), or null outside one. */
export function useConnectedGroup(): ConnectedGroupValue | null {
  return React.useContext(ConnectedGroupContext);
}

/** Ends a group's reach: press controls inside `children` are not members of the enclosing group. */
export function ConnectedGroupReset({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return React.createElement(
    ConnectedGroupContext.Provider,
    {value: null},
    children,
  );
}

export interface ConnectedCorners {
  borderTopStartRadius?: 0;
  borderTopEndRadius?: 0;
  borderBottomStartRadius?: 0;
  borderBottomEndRadius?: 0;
}

/** The corners a member shares with its neighbours are square; only the group's outer corners stay rounded. */
export function connectedCorners(
  position: Position | null,
  orientation: 'horizontal' | 'vertical',
): ConnectedCorners {
  if (position === null || position.count < 2) {
    return {};
  }
  const isFirst = position.index === 0;
  const isLast = position.index === position.count - 1;
  const out: ConnectedCorners = {};
  if (orientation === 'horizontal') {
    if (!isFirst) {
      Object.assign(out, {borderTopStartRadius: 0, borderBottomStartRadius: 0});
    }
    if (!isLast) {
      Object.assign(out, {borderTopEndRadius: 0, borderBottomEndRadius: 0});
    }
  } else {
    if (!isFirst) {
      Object.assign(out, {borderTopStartRadius: 0, borderTopEndRadius: 0});
    }
    if (!isLast) {
      Object.assign(out, {
        borderBottomStartRadius: 0,
        borderBottomEndRadius: 0,
      });
    }
  }
  return out;
}

const FLUSH: ViewStyle = {borderRadius: 0, borderWidth: 0};

/**
 * The style a member adds after its own: nothing outside a group, the shared corners squared under `corners`, no
 * border or radius of its own under `flush` (the member also leaves out its shadow: `group.join === 'flush'`).
 * Pure: no theme value (zero is not a design length).
 */
/**
 * A later member's leading seam (`group.seam`): its start border in a row, its top border in a column; the
 * `solidColor` before a primary or destructive member (`isSolid`). Nothing for the first member, outside a group, or
 * in a group that draws no seams. Pure: the values come from the group.
 */
export function connectedSeamStyle(
  group: ConnectedGroupValue | null,
  position: Position | null,
  isSolid: boolean,
): ViewStyle | null {
  if (
    group === null ||
    group.join !== 'corners' ||
    group.seam === undefined ||
    position === null ||
    position.index === 0
  ) {
    return null;
  }
  const color = isSolid ? group.seam.solidColor : group.seam.color;
  return group.orientation === 'horizontal'
    ? {borderStartWidth: group.seam.width, borderStartColor: color}
    : {borderTopWidth: group.seam.width, borderTopColor: color};
}

export function connectedMemberStyle(
  group: ConnectedGroupValue | null,
  position: Position | null,
): ViewStyle | null {
  if (group === null) {
    return null;
  }
  if (group.join === 'flush') {
    return FLUSH;
  }
  return connectedCorners(position, group.orientation);
}
