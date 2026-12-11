// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The React Native root tag of the surface a component renders in (`RootTagContext`), or undefined outside one (Jest,
 * a detached tree). Native modules that present from the calling surface (the action sheet, the Android picker
 * dialogs, the file picker, export sheets) take it as `rootTag` so a second host (Astryx Preview) presents over its
 * own window. Plumbing (`./host`): the library has its own `useSurfaceRootTag`; apps never handle root tags (FR7).
 */
import React from 'react';
import {RootTagContext} from 'react-native';

export function useRootTag(): number | undefined {
  const tag = Number(React.useContext(RootTagContext));
  return Number.isFinite(tag) && tag > 0 ? tag : undefined;
}

/**
 * @deprecated Plumbing, not app API (apps never handle root tags): the platform's own views and the library read it from
 * `./host`, where it stays. Removed in 0.8.0.
 */
export const useRootTagDeprecated = useRootTag;
