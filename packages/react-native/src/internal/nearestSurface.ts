// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/nearestSurface.ts
 * @input The surface content sits on, when a library surface paints one over the page: a sheet (InlineSheet,
 *   BottomSheet), a presented Dialog or a Popover, with the colour it paints (its elevated level in iOS dark mode,
 *   theme/elevated; under the platform's glass the colour it paints when opaque, the closest readable stand-in)
 * @output `NearestSurfaceContext`: null on the page; controls that tint themselves against what is under them (SearchField's
 *   fill) read it instead of assuming the page's body colour
 * @position Library-internal (not exported from the root). Provided by InlineSheet for its panel and by SurfaceContent's
 *   `surface` for the presented surfaces that pass it.
 */
import React from 'react';
import type {ColorValue} from 'react-native';

export interface NearestSurface {
  /** The colour the surface paints. */
  readonly color: ColorValue;
  /** True for presented content over the page (a sheet, dialog or popover: iOS's elevated level). */
  readonly isElevated: boolean;
}

export const NearestSurfaceContext = React.createContext<NearestSurface | null>(
  null,
);
NearestSurfaceContext.displayName = 'AstryxNearestSurfaceContext';

export function useNearestSurface(): NearestSurface | null {
  return React.useContext(NearestSurfaceContext);
}

/** The elevated surface value for `color`, memoised by colour so consumers re-render only when the paint changes. */
export function useElevatedSurfaceValue(color: ColorValue): NearestSurface {
  return React.useMemo(() => ({color, isElevated: true}), [color]);
}

/** Provides the surface a component rests on to the content inside it (what the library's sheets give their content). */
export const NearestSurfaceProvider = NearestSurfaceContext.Provider;
