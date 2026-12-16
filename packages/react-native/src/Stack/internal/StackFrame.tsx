// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Stack/internal/StackFrame.tsx
 * @input A stack's flow (row/column), spacing steps, main/cross alignment, wrap, scrollability and base props
 * @output The stack's View (or ScrollView) plus StackContext for the parts inside it
 * @position The one layout engine behind Stack, HStack and VStack. Each public component maps its own props
 *   (hAlign/vAlign/justify/align) onto main/cross here, so the three stay consistent. StackContext lets a child
 *   follow its stack the way CSS lets it: StackItem, Divider (`isFullBleed`) and Button (`width`) read it. The stack
 *   also publishes its gap (NeighbourGapContext), so a Button's touch padding stays within half the gap to its siblings.
 */
import React from 'react';
import {View} from 'react-native';
import {OwnedScrollView} from '../../internal/OwnedScrollView';
import type {ViewStyle} from 'react-native';

type FlexAlignType = NonNullable<ViewStyle['alignItems']>;
import type {RNBaseProps} from '../../contract/base';
import {baseTargetProps} from '../../internal/base';
import {
  NeighbourGapContext,
  type PublishedNeighbourGap,
} from '../../internal/neighbourGap';
import {useAstryx} from '../../theme/useAstryx';
import {spaceValue, useStackStyles, type SpaceStep} from '../Stack.styles';

export type StackFlow = 'row' | 'column';
/** `baseline` (library addition on HStack's vAlign/align): children line up on their first text baseline. */
export type StackAlign =
  | 'start'
  | 'center'
  | 'end'
  | 'between'
  | 'around'
  | 'evenly'
  | 'stretch'
  | 'baseline';
export type StackWrap = 'nowrap' | 'wrap' | 'wrap-reverse';

export interface StackSpacing {
  gap?: SpaceStep | undefined;
  padding?: SpaceStep | undefined;
  paddingInline?: SpaceStep | undefined;
  paddingInlineStart?: SpaceStep | undefined;
  paddingInlineEnd?: SpaceStep | undefined;
  paddingBlock?: SpaceStep | undefined;
  paddingBlockStart?: SpaceStep | undefined;
  paddingBlockEnd?: SpaceStep | undefined;
}

export interface StackContextValue {
  readonly flow: StackFlow;
  /** The cross-axis alignment the stack gives its children (`alignItems`). */
  readonly alignItems: FlexAlignType;
  /** The stack's resolved padding in dp, per logical edge. */
  readonly padding: {
    readonly start: number;
    readonly end: number;
    readonly top: number;
    readonly bottom: number;
  };
}

export const StackContext = React.createContext<StackContextValue | null>(null);
StackContext.displayName = 'AstryxStackContext';

/** The nearest stack around a part, or null outside one (then the parent is a plain View: a column that stretches). */
export function useParentStack(): StackContextValue | null {
  return React.useContext(StackContext);
}

// CSS justify-content: `stretch` acts as flex-start on a flex container.
const MAIN: Readonly<
  Record<StackAlign, NonNullable<ViewStyle['justifyContent']>>
> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  between: 'space-between',
  around: 'space-around',
  evenly: 'space-evenly',
  stretch: 'flex-start',
  baseline: 'flex-start',
};
// CSS align-items has no distributed values; those fall back to the initial `normal`, which is stretch.
const CROSS: Readonly<Record<StackAlign, FlexAlignType>> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
  between: 'stretch',
  around: 'stretch',
  evenly: 'stretch',
  baseline: 'baseline',
};

export interface StackFrameProps extends StackSpacing {
  flow: StackFlow;
  main?: StackAlign | undefined;
  cross?: StackAlign | undefined;
  wrap: StackWrap;
  isScrollable: boolean;
  base: RNBaseProps;
  children?: React.ReactNode;
}

/** The style a spacing table holds for a step, or nothing when the step is unset. */
function atStep<T>(
  table: Readonly<Record<string, T>>,
  step: SpaceStep | undefined,
): T | undefined {
  return step === undefined ? undefined : table[String(step)];
}

export function StackFrame({
  flow,
  main,
  cross,
  wrap,
  isScrollable,
  base,
  children,
  ...spacing
}: StackFrameProps): React.JSX.Element {
  const s = useStackStyles();
  const a = useAstryx();
  const {
    gap,
    padding,
    paddingInline,
    paddingInlineStart,
    paddingInlineEnd,
    paddingBlock,
    paddingBlockStart,
    paddingBlockEnd,
  } = spacing;
  const alignItems = CROSS[cross ?? 'stretch'];
  // The first step set wins per edge, as the styles below resolve it: edge, then axis, then all sides.
  const edge = (...steps: Array<SpaceStep | undefined>) => {
    const first = steps.find(value => value !== undefined);
    return first === undefined ? 0 : spaceValue(a, first);
  };
  const start = edge(paddingInlineStart, paddingInline, padding);
  const end = edge(paddingInlineEnd, paddingInline, padding);
  const top = edge(paddingBlockStart, paddingBlock, padding);
  const bottom = edge(paddingBlockEnd, paddingBlock, padding);
  const context = React.useMemo<StackContextValue>(
    () => ({flow, alignItems, padding: {start, end, top, bottom}}),
    [flow, alignItems, start, end, top, bottom],
  );
  // Siblings sit `gap` apart on the main axis, and on the cross axis too when the stack wraps. A lone child has no
  // sibling, so its axes stay open.
  const between = gap === undefined ? 0 : spaceValue(a, gap);
  const hasSiblings = React.Children.toArray(children).length > 1;
  const mainGap = hasSiblings ? between : undefined;
  const crossGap = hasSiblings && wrap !== 'nowrap' ? between : undefined;
  const horizontalGap = flow === 'row' ? mainGap : crossGap;
  const verticalGap = flow === 'row' ? crossGap : mainGap;
  const neighbourGap = React.useMemo<PublishedNeighbourGap>(
    () => ({horizontal: horizontalGap, vertical: verticalGap}),
    [horizontalGap, verticalGap],
  );
  const layout: Array<ViewStyle | undefined | false> = [
    {flexDirection: flow, flexWrap: wrap, alignItems},
    main !== undefined && {justifyContent: MAIN[main]},
    atStep(s.gap, gap),
    atStep(s.padding, padding),
    atStep(s.paddingInline, paddingInline),
    atStep(s.paddingInlineStart, paddingInlineStart),
    atStep(s.paddingInlineEnd, paddingInlineEnd),
    atStep(s.paddingBlock, paddingBlock),
    atStep(s.paddingBlockStart, paddingBlockStart),
    atStep(s.paddingBlockEnd, paddingBlockEnd),
  ];
  const baseProps = baseTargetProps(base);
  const content = (
    <StackContext.Provider value={context}>
      <NeighbourGapContext.Provider value={neighbourGap}>
        {children}
      </NeighbourGapContext.Provider>
    </StackContext.Provider>
  );
  if (isScrollable) {
    return (
      <OwnedScrollView
        {...baseProps}
        horizontal={flow === 'row'}
        style={baseProps.style}
        contentContainerStyle={layout}>
        {content}
      </OwnedScrollView>
    );
  }
  return (
    <View {...baseProps} style={[...layout, baseProps.style]}>
      {content}
    </View>
  );
}
