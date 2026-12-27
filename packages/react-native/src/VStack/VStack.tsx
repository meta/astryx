// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * VStack — a column of items with token spacing (core VStack).
 * @input gap, padding (+ inline/block/start/end), hAlign, vAlign, justify, align, wrap, isScrollable, children; id/isHidden
 * @output a flex View (a ScrollView when isScrollable) with `flexDirection: 'column'`
 * @position any layout; the fixed-direction form of Stack (same engine)
 * RN/system control: React Native `View` flexbox (Yoga); `ScrollView` for isScrollable.
 * Composition: children render as given (no cloning); StackContext tells StackItem, Divider and Button the flow.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {StackFrame} from '../Stack/internal/StackFrame';
import type {VStackCoreProps} from './VStack.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {markGroupContent} from '../internal/slots/wordContent';

export type VStackProps = VStackCoreProps & RNBaseProps;

export function VStack({
  gap,
  padding,
  paddingInline,
  paddingInlineStart,
  paddingInlineEnd,
  paddingBlock,
  paddingBlockStart,
  paddingBlockEnd,
  isScrollable = false,
  vAlign,
  hAlign,
  justify,
  align,
  wrap = 'nowrap',
  children,
  ...base
}: VStackProps): React.JSX.Element {
  useInspectable('VStack', base);
  // vAlign is the main axis and wins over its alias justify; hAlign (default 'stretch') wins over align.
  return (
    <StackFrame
      flow="column"
      main={vAlign ?? justify}
      cross={hAlign ?? align ?? 'stretch'}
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
markGroupContent(VStack);
