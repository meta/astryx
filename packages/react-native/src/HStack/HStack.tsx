// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * HStack — a row of items with token spacing (core HStack).
 * @input gap, padding (+ inline/block/start/end), hAlign, vAlign, justify, align, wrap, isScrollable, children; id/isHidden
 * @output a flex View (a ScrollView when isScrollable) with `flexDirection: 'row'`
 * @position any layout; the fixed-direction form of Stack (same engine)
 * RN/system control: React Native `View` flexbox (Yoga); `ScrollView` for isScrollable. A row follows the layout direction (right to left under RTL).
 * Composition: children render as given (no cloning); StackContext tells StackItem, Divider and Button the flow.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {StackFrame} from '../Stack/internal/StackFrame';
import type {HStackCoreProps} from './HStack.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {markGroupContent} from '../internal/slots/wordContent';

export type HStackProps = HStackCoreProps & RNBaseProps;

export function HStack({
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
}: HStackProps): React.JSX.Element {
  useInspectable('HStack', base);
  // hAlign is the main axis and wins over its alias justify; vAlign (default 'stretch') wins over align.
  return (
    <StackFrame
      flow="row"
      main={hAlign ?? justify}
      cross={vAlign ?? align ?? 'stretch'}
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
markGroupContent(HStack);
