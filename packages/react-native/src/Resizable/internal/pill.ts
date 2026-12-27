// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Resizable/internal/pill.ts
 * @position Private to ResizeHandle (B11): which side of the divider the grip pill sits on (core resolveEffectiveSide).
 */
import type {ResizeHandleCoreProps} from '../ResizeHandle.contract';

/** Where the pill sits: auto follows the panel side (start unless reversed) and flips while the panel is collapsed. */
export function pillSide(
  placement: NonNullable<ResizeHandleCoreProps['pillPlacement']>,
  isReversed: boolean,
  isCollapsed: boolean,
): 'start' | 'end' | 'center' {
  if (placement !== 'auto') {
    return placement;
  }
  const panel = isReversed ? 'end' : 'start';
  return isCollapsed ? (panel === 'start' ? 'end' : 'start') : panel;
}
