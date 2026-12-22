// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Theme — the catalog name for re-theming a subtree.
 * @input theme (generated ThemeDefinition), mode ('system' default), children; id/isHidden
 * @output AstryxContext for the subtree: the theme's tokens in the chosen mode, adaptation layers applied
 * @position anywhere; nests inside AstryxProvider, another Theme or a MediaTheme (it resets the media side)
 * RN/system control: none fits — a context boundary, no view (React Native has no theming primitive).
 * Composition: React context through AstryxProvider's shared provider value; inherits the parent's fonts,
 * icons, text scale and system settings.
 */
import React from 'react';
import {useProviderValue} from './AstryxProvider';
import type {ThemeCoreProps} from './Theme.contract';
import type {RNBaseProps} from '../contract/base';
import {ProviderBoundary} from './internal/base';
import {AstryxContext} from './internal/state';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {INSPECT_NO_HOST} from '../platform/inspect/registry';

export type ThemeProps = ThemeCoreProps & RNBaseProps;

export function Theme({
  theme,
  mode = 'system',
  children,
  id,
  isHidden,
}: ThemeProps): React.JSX.Element {
  // A context provider: no view of its own to outline.
  useInspectable('Theme', INSPECT_NO_HOST);
  const value = useProviderValue({theme, mode, media: null});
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
