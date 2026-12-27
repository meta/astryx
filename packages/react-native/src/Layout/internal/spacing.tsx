// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Layout/internal/spacing.tsxx
 * @input A component's spacing steps (padding, paddingInline/Block and their start/end edges)
 * @output The logical padding styles (B03's `space.s<n>` tables) and the resolved dp per edge
 * @position Shared by the B05 layout family (Center, Section, ScrollableArea, Layout regions, AppShell) so every
 *   container resolves padding the way core and B03's stacks do: an edge wins over its axis, which wins over all
 *   sides. Logical edges only (`paddingStart`/`paddingEnd`), so RTL mirrors without a branch.
 */
import React from 'react';
import type {ViewStyle} from 'react-native';
import {
  StackContext,
  type StackContextValue,
} from '../../Stack/internal/StackFrame';
import {
  spaceValue,
  useStackStyles,
  type SpaceStep,
} from '../../Stack/Stack.styles';
import {useAstryx} from '../../theme/useAstryx';

export type {SpaceStep};

export interface LogicalPadding {
  padding?: SpaceStep | undefined;
  paddingInline?: SpaceStep | undefined;
  paddingInlineStart?: SpaceStep | undefined;
  paddingInlineEnd?: SpaceStep | undefined;
  paddingBlock?: SpaceStep | undefined;
  paddingBlockStart?: SpaceStep | undefined;
  paddingBlockEnd?: SpaceStep | undefined;
}

export interface PaddingEdges {
  readonly start: number;
  readonly end: number;
  readonly top: number;
  readonly bottom: number;
}

function atStep(
  table: Readonly<Record<string, ViewStyle>>,
  step: SpaceStep | undefined,
): ViewStyle | undefined {
  return step === undefined ? undefined : table[String(step)];
}

/** Styles for the steps that are set (theme tokens) and the dp each logical edge resolves to. */
export function useLogicalPadding(p: LogicalPadding): {
  style: ReadonlyArray<ViewStyle | undefined>;
  edges: PaddingEdges;
} {
  const s = useStackStyles();
  const a = useAstryx();
  const edge = (...steps: Array<SpaceStep | undefined>): number => {
    const first = steps.find(value => value !== undefined);
    return first === undefined ? 0 : spaceValue(a, first);
  };
  const style = [
    atStep(s.padding, p.padding),
    atStep(s.paddingInline, p.paddingInline),
    atStep(s.paddingInlineStart, p.paddingInlineStart),
    atStep(s.paddingInlineEnd, p.paddingInlineEnd),
    atStep(s.paddingBlock, p.paddingBlock),
    atStep(s.paddingBlockStart, p.paddingBlockStart),
    atStep(s.paddingBlockEnd, p.paddingBlockEnd),
  ];
  const edges = {
    start: edge(p.paddingInlineStart, p.paddingInline, p.padding),
    end: edge(p.paddingInlineEnd, p.paddingInline, p.padding),
    top: edge(p.paddingBlockStart, p.paddingBlock, p.padding),
    bottom: edge(p.paddingBlockEnd, p.paddingBlock, p.padding),
  };
  return {style, edges};
}

/**
 * Publishes a block container (a column that stretches its children) to B03's StackContext, so a Divider with
 * `isFullBleed`, a ScrollableArea with `isFullBleed` or a Button `width` inside it follow it as they follow a VStack.
 */
export function ColumnContainer({
  edges,
  children,
}: {
  edges: PaddingEdges;
  children?: React.ReactNode;
}): React.JSX.Element {
  const {start, end, top, bottom} = edges;
  const value = React.useMemo<StackContextValue>(
    () => ({
      flow: 'column',
      alignItems: 'stretch',
      padding: {start, end, top, bottom},
    }),
    [start, end, top, bottom],
  );
  return (
    <StackContext.Provider value={value}>{children}</StackContext.Provider>
  );
}
