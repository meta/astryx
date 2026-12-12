// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Layout/internal/context.ts
 * @input A Layout's resolved region padding and divider default; the slot a part is placed in
 * @output LayoutContext (read by LayoutHeader, LayoutContent, LayoutFooter, LayoutPanel) and LayoutSlotContext
 * @position Core composes Layout regions through context, not cloning: a region reads its padding and divider
 *   default from the nearest Layout, and a LayoutPanel learns from its slot which edge faces the content.
 */
import React from 'react';
import type {SpaceStep} from '../../Stack/Stack.styles';
import {useContainerInset} from '../../internal/containerInset';
import {LAYOUT_DEFAULT_INSET} from '../Layout.styles';

export interface LayoutContextValue {
  /** The padding step every region of this Layout uses unless it sets its own. */
  readonly padding: SpaceStep;
  /** `defaultHasDividers` of this Layout, or the one it inherited; undefined when no Layout sets it. */
  readonly defaultHasDividers: boolean | undefined;
}

export const LayoutContext = React.createContext<LayoutContextValue | null>(
  null,
);
LayoutContext.displayName = 'AstryxLayoutContext';

export type LayoutSlot = 'start' | 'end';
export const LayoutSlotContext = React.createContext<LayoutSlot | null>(null);
LayoutSlotContext.displayName = 'AstryxLayoutSlotContext';

export function useLayoutContext(): LayoutContextValue | null {
  return React.useContext(LayoutContext);
}

/** A region's padding step: its own, else its Layout's, else an enclosing container's, else core's default inset. */
export function useRegionPadding(own: SpaceStep | undefined): SpaceStep {
  const layout = useLayoutContext();
  const container = useContainerInset();
  return own ?? layout?.padding ?? container ?? LAYOUT_DEFAULT_INSET;
}

/** A header's or footer's divider: its own `hasDivider`, else the Layout default, else none. */
export function useRegionDivider(own: boolean | undefined): boolean {
  const layout = useLayoutContext();
  return own ?? layout?.defaultHasDividers ?? false;
}
