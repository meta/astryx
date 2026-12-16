// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/neighbourGap.ts
 * @input A container's children, its flow and the gap between them (Stack, HStack, VStack, a connected ButtonGroup)
 * @output NeighbourGapContext, `useNeighbourGap` (the gap to each adjacent tap target, per side) and
 *   `withNeighbourGaps`, which gives each tap-target child its own value and resets the context for every other child
 * @position Read by Button and IconButton (marked with `markTapNeighbour`) so their touch padding (platform/hitTarget.ts)
 *   stops at half the gap to an adjacent tap target and never reaches into it. A container publishes only to its direct
 *   children, so nothing reaches a nested subtree.
 */
import React from 'react';

/** The gap to the adjacent tap target on each side, in dp. A side without a value has no adjacent tap target. */
export interface NeighbourGap {
  readonly top?: number | undefined;
  readonly bottom?: number | undefined;
  readonly left?: number | undefined;
  readonly right?: number | undefined;
}

export const NeighbourGapContext = React.createContext<NeighbourGap | null>(
  null,
);
NeighbourGapContext.displayName = 'AstryxNeighbourGapContext';

/** The gap to the control's adjacent tap targets; undefined when the control has none. */
export function useNeighbourGap(): NeighbourGap | undefined {
  return React.useContext(NeighbourGapContext) ?? undefined;
}

const tapComponents = new WeakSet<object>();

/** A component drawn as one tap target that pads to the touch floor (Button, IconButton). */
export function markTapNeighbour(component: object): void {
  tapComponents.add(component);
}

function isTapNeighbour(node: React.ReactNode): boolean {
  return (
    React.isValidElement(node) &&
    typeof node.type !== 'string' &&
    tapComponents.has(node.type as object)
  );
}

/** One child of a container, with Fragments opened: two Buttons in one Fragment are two neighbours. */
interface FlatChild {
  readonly node: React.ReactNode;
  readonly key: string;
}

function flatten(children: React.ReactNode, prefix: string): FlatChild[] {
  return React.Children.toArray(children).flatMap((node, index) => {
    const key = `${prefix}${React.isValidElement(node) ? String(node.key) : index}`;
    if (React.isValidElement(node) && node.type === React.Fragment) {
      return flatten(
        (node.props as {children?: React.ReactNode}).children,
        `${key}/`,
      );
    }
    return [{node, key}];
  });
}

export interface NeighbourLayout {
  readonly flow: 'row' | 'column';
  /** The gap between adjacent children on the main axis, in dp. */
  readonly gap: number;
  /** Whether rows (or columns) also sit `gap` apart on the cross axis. */
  readonly wraps: boolean;
  /** A row runs from the right under a right-to-left layout. */
  readonly isRTL: boolean;
}

function sidesFor(
  {flow, gap, wraps, isRTL}: NeighbourLayout,
  before: boolean,
  after: boolean,
): NeighbourGap {
  const cross = wraps ? gap : undefined;
  if (flow === 'column') {
    return {
      top: before ? gap : undefined,
      bottom: after ? gap : undefined,
      left: cross,
      right: cross,
    };
  }
  const start = before ? gap : undefined;
  const end = after ? gap : undefined;
  return {
    top: cross,
    bottom: cross,
    left: isRTL ? end : start,
    right: isRTL ? start : end,
  };
}

/**
 * The children as given when no two tap targets are adjacent. Otherwise each child gets its own NeighbourGapContext: a
 * tap target the gap on every side that faces another tap target, any other child no value, so a control nested
 * inside it pads to the floor. `everyChild` treats every child as a tap target (a connected group's members).
 */
export function withNeighbourGaps(
  children: React.ReactNode,
  layout: NeighbourLayout,
  everyChild = false,
): React.ReactNode {
  const items = flatten(children, '');
  const taps = items.map(item => everyChild || isTapNeighbour(item.node));
  const hasAdjacentPair = taps.some((tap, index) => tap && taps[index + 1]);
  if (!hasAdjacentPair) {
    return children;
  }
  return items.map((item, index) => (
    <NeighbourGapContext.Provider
      key={item.key}
      value={
        taps[index]
          ? sidesFor(layout, taps[index - 1] === true, taps[index + 1] === true)
          : null
      }>
      {item.node}
    </NeighbourGapContext.Provider>
  ));
}
