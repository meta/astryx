// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MediaTheme — token context for content on an inverted surface (core MediaTheme).
 * @input mode ('dark' | 'light' | 'auto' | 'off'), fallback ('dark' default), children; id/isHidden
 * @output AstryxContext with the current theme's tokens for that side plus its onDark/onLight overrides
 *         (core defaults: text, icon and accent become the on-colour)
 * @position inside a parent that paints the surface; does not add a background (as core)
 * RN/system control: none fits — a context boundary, no view. `auto` cannot measure the painted surface in
 * React Native (no computed style to read), so it always uses `fallback`.
 * Composition: React context; `off` passes the ambient context through the same element, so switching never
 * remounts children. Theme component overrides for media surfaces are not applied (D16).
 */
import React from 'react';
import {useProviderValue} from './AstryxProvider';
import type {MediaThemeCoreProps} from './MediaTheme.contract';
import type {RNBaseProps} from '../contract/base';
import {ProviderBoundary} from './internal/base';
import {AstryxContext, type MediaSide} from './internal/state';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {INSPECT_NO_HOST} from '../platform/inspect/registry';

export type MediaThemeProps = MediaThemeCoreProps & RNBaseProps;

/** The side a mode resolves to; null for `off`. `auto` resolves to `fallback` (no surface measurement). */
export function resolveMediaSide(
  mode: MediaThemeProps['mode'],
  fallback: 'dark' | 'light' = 'dark',
): MediaSide | null {
  if (mode === 'off') {
    return null;
  }
  return mode === 'auto' ? fallback : mode;
}

export function MediaTheme({
  mode,
  fallback = 'dark',
  children,
  id,
  isHidden,
}: MediaThemeProps): React.JSX.Element {
  // A context provider: no view of its own to outline.
  useInspectable('MediaTheme', INSPECT_NO_HOST);
  const side = resolveMediaSide(mode, fallback);
  // `off` keeps the ambient side (undefined = inherit); a side replaces it.
  const value = useProviderValue({media: side ?? undefined});
  return (
    <AstryxContext.Provider value={value}>
      <ProviderBoundary
        {...(id !== undefined ? {id} : null)}
        {...(isHidden !== undefined ? {isHidden} : null)}>
        {children}
      </ProviderBoundary>
    </AstryxContext.Provider>
  );
}
