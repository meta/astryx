// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/isRenderable.ts
 * @input A node: an indicator's `children`, a menu's `header` or `footer`
 * @output Whether it renders (the children replace the state mark; the header or footer draws a region)
 * @position core's shallow `isRenderable` rule (Indicator.doc.mjs `children`, DropdownMenu FR15): null, undefined,
 *   booleans and the empty string do not; any element or other value does, even when its descendants render nothing.
 *   Hosts write `children={isBusy && <Spinner />}`, so a nullish check would delete the mark whenever that is `false`.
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
