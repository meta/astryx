// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/iconFrame.ts
 * @input An owner's fixed icon frame: the side, in dp, every Icon in its slot draws at
 * @output IconFrameContext and useIconFrame
 * @position Round-2 library fix (doc-site review, library item 2). An owner whose platform counterpart keeps its glyphs
 *   one size at every text size — a phone tab bar: a TabList `layout="fill"` tab drawn in the stacked tab-bar
 *   arrangement — provides the side around its icon slot; Icon (B03) reads it instead of its text-scaled slot size.
 *   It sizes icons only: labels and every other text keep growing with the text size, uncapped. Lives here because
 *   Icon and TabList belong to different batches. Never exported from the package root.
 */
import React from 'react';

export const IconFrameContext = React.createContext<number | null>(null);
IconFrameContext.displayName = 'AstryxIconFrameContext';

/** The fixed side (dp) the nearest owner gives its icons, or null when the icon sizes itself. */
export function useIconFrame(): number | null {
  return React.useContext(IconFrameContext);
}
