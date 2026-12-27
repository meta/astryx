// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Layout/internal/fullWidth.ts
 * @input The nearest enclosing stack (B03's StackContext), if any
 * @output The Layout family's width floor (`minWidth: '100%'`, Layout.styles `fullWidth`) or null in a row
 * @position Shared by the Layout root, LayoutHeader, LayoutContent, LayoutFooter and the examples' SampleFrame
 *   (round-7 library fix). In a column parent the floor makes a parent that is only as wide as its content grow to the
 *   width it is offered, so the region is as wide as a bounded tile; a percentage never resolves against an unbounded
 *   width, so it cannot overflow a shrink-wrapped parent. In a row (an HStack, a Toolbar) a 100 % floor would push
 *   siblings out, so it is left off there and the round-5 behaviour (`alignSelf: 'stretch'`, `flexGrow`) applies.
 *   Only stacks publish their direction: a plain row View the library cannot see is the caller's to size.
 */
import type {ViewStyle} from 'react-native';
import {useParentStack} from '../../Stack/internal/StackFrame';
import {useLayoutStyles} from '../Layout.styles';

export function useFullWidth(): ViewStyle | null {
  const s = useLayoutStyles();
  const stack = useParentStack();
  return stack?.flow === 'row' ? null : s.fullWidth;
}
