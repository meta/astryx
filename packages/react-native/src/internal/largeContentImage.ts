// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/largeContentImage.ts
 * @input Whether the library Icons inside are a control's Large Content Viewer image
 * @output `LargeContentImageContext` (false outside) and `useLargeContentImage()`, read by Icon
 * @position Split from largeContent.tsx so Icon can read it without importing the component that renders an Icon. An
 *   Icon drawn by the platform's vector view under `true` sends the view's `isLargeContentImage` (iOS, view revision 2):
 *   its glyph becomes the template image of the nearest control showing the viewer. Set it through `LargeContentGlyph`.
 */
import React from 'react';

/** True under a `LargeContentGlyph`: the library Icons inside are their control's Large Content Viewer image (iOS). */
export const LargeContentImageContext = React.createContext(false);

/** Whether this Icon is its control's Large Content Viewer image. */
export function useLargeContentImage(): boolean {
  return React.useContext(LargeContentImageContext);
}
