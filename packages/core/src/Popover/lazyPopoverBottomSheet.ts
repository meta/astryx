// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file lazyPopoverBottomSheet.ts
 * @input Uses lazySurface and LazySurfaceBoundary, useIsHydrating and
 *   BottomSheet
 * @output Exports `PopoverBottomSheet`, a BottomSheet that loads on its first
 *   render, and `preloadPopoverBottomSheet`, which loads it without rendering
 * @position Internal to Popover: the surface of its bottom-sheet presentation
 *
 * A Popover only renders a BottomSheet when its presentation asks for one, so
 * the sheet (and its gestures) loads on demand and stays out of pages whose
 * popovers stay anchored, as DropdownMenu's sheet does
 * (DropdownMenu/lazyMenuBottomSheet.ts). It renders nothing until the module
 * loads, and nothing on the server or in the render that hydrates server HTML
 * (spec:AST-013 FR9); the closed sheet has no visible markup. A failed import
 * keeps the page and closes an open sheet; the next open imports it again.
 */

import {createElement, type ComponentProps, type ReactElement} from 'react';
import type {BottomSheet as EagerBottomSheet} from '../BottomSheet/BottomSheet';
import {useIsHydrating} from '../hooks/useIsHydrating';
import {lazySurface, LazySurfaceBoundary} from '../utils/lazySurface';

const loadBottomSheet = async () => import('../BottomSheet/BottomSheet');

const LazyBottomSheet = lazySurface(async () =>
  loadBottomSheet().then(module => ({
    default: module.BottomSheet,
  })),
);

/**
 * Loads the sheet's module with nothing rendered, so a Popover whose sheet
 * can be the surface opens it at once.
 */
export function preloadPopoverBottomSheet(): void {
  // A failed preload is silent: the open asks for the sheet again.
  loadBottomSheet().catch(() => {});
}

export function PopoverBottomSheet(
  props: ComponentProps<typeof EagerBottomSheet>,
): ReactElement | null {
  if (useIsHydrating()) {
    return null;
  }
  return createElement(
    LazySurfaceBoundary,
    {
      resetKey: props.isOpen,
      onLoadFailure: () => {
        if (props.isOpen) {
          props.onOpenChange?.(false);
        }
      },
    },
    createElement(LazyBottomSheet, props),
  );
}
