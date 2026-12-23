// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Stack — items in a row or a column with token spacing (core Stack).
 * @input direction, gap, padding (+ inline/block/start/end), hAlign, vAlign, justify, align, wrap, isScrollable,
 *   children; id/isHidden
 * @output a flex View (a ScrollView when isScrollable) laying out its children
 * @position any layout; HStack and VStack are the fixed-direction forms of the same engine
 * RN/system control: React Native `View` flexbox (Yoga) — the platform layout; `ScrollView` for isScrollable.
 * `flexDirection: 'row'` follows the layout direction, so a horizontal stack runs right to left under RTL.
 * Composition: children render as given (no cloning); StackContext tells StackItem, Divider and Button the flow.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {StackFrame} from './internal/StackFrame';
import type {StackCoreProps} from './Stack.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {markGroupContent} from '../internal/slots/wordContent';

export type StackProps = StackCoreProps & RNBaseProps;

export function Stack({
  direction = 'vertical',
  gap,
  padding,
  paddingInline,
  paddingInlineStart,
  paddingInlineEnd,
  paddingBlock,
  paddingBlockStart,
  paddingBlockEnd,
  isScrollable = false,
  hAlign,
  vAlign,
  justify,
  align,
  wrap = 'nowrap',
  children,
  ...base
}: StackProps): React.JSX.Element {
  useInspectable('Stack', base);
  const horizontal = direction === 'horizontal';
  // hAlign/vAlign name the screen axes; justify/align name the flex axes and yield to them.
  const main = (horizontal ? hAlign : vAlign) ?? justify;
  const cross = (horizontal ? vAlign : hAlign) ?? align;
  return (
    <StackFrame
      flow={horizontal ? 'row' : 'column'}
      main={main}
      cross={cross}
      wrap={wrap}
      isScrollable={isScrollable}
      base={base}
      gap={gap}
      padding={padding}
      paddingInline={paddingInline}
      paddingInlineStart={paddingInlineStart}
      paddingInlineEnd={paddingInlineEnd}
      paddingBlock={paddingBlock}
      paddingBlockStart={paddingBlockStart}
      paddingBlockEnd={paddingBlockEnd}>
      {children}
    </StackFrame>
  );
}
// A layout of its children: words when everything in it is (Item's end slot).
markGroupContent(Stack);
