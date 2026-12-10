// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/size.ts
 * @input An owner's slot size (context) and a part's own explicit size
 * @output The size a part in a slot draws at
 * @position Slot sizing (rn-library.md section 3.2, A §2.3, slots spec S4). The owner provides
 *   `SlotSizeContext` around a slot (Button sm/md → icon `sm`, lg → `md`); SizeProvider (B04) is the public
 *   provider over this context.
 */
import React from 'react';

export type SlotSize = 'sm' | 'md' | 'lg';

export const SlotSizeContext = React.createContext<SlotSize | null>(null);
SlotSizeContext.displayName = 'AstryxSlotSizeContext';

/** The explicit prop wins, then the owner's slot size, then the component default. */
export function useSlotSize(
  explicit: SlotSize | undefined,
  fallback: SlotSize,
): SlotSize {
  const owner = React.useContext(SlotSizeContext);
  return explicit ?? owner ?? fallback;
}
