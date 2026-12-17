// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Indicator/internal/isRenderable.ts
 * @input An indicator's `children`
 * @output Whether the children replace the state mark
 * @position core's shallow `isRenderable` rule (Indicator.doc.mjs `children`): null, undefined, booleans and the
 *   empty string do not; any element or other value does, even when its descendants render nothing. Hosts write
 *   `children={isBusy && <Spinner />}`, so a nullish check would delete the mark whenever that is `false`.
 */
import type React from 'react';

export function isRenderable(children: React.ReactNode): boolean {
  return (
    children !== null &&
    children !== undefined &&
    typeof children !== 'boolean' &&
    children !== ''
  );
}
