// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The theme across the bridge: the platform's `PlatformAppearanceProvider` fed from the Astryx theme (mode, theme
 * name, accent, element radius), so every native container (buttons, text fields, date pickers, menus) draws in the
 * app's look. `AstryxProvider` renders it; a tree without the library's provider gets the platform's default (told
 * nothing).
 */
import React from 'react';
import {PlatformAppearanceProvider} from '../../../platform/src/appearance';
import type {PlatformAppearance} from '../../../platform/src/index';
import {useAstryx} from '../../theme/useAstryx';
import type {Astryx} from '../../theme/useAstryx';
import {chromeAppearance} from '../../navigation/chrome/color';
import {isIOS} from '../constants';

/**
 * The colour scheme a native text field, search field or date picker is told on iOS: the theme's chrome appearance
 * (`chromeAppearance`: dark when the page fill is dark), as the native bars take it, so a dark-page theme in light
 * appearance gets the dark trait and UIKit's text and placeholder colours read on its dark fills. Elsewhere the mode.
 */
export function nativeFieldColorScheme(a: Astryx): 'light' | 'dark' {
  return isIOS() ? chromeAppearance(a) : a.mode;
}

export function PlatformAppearanceBridge({
  children,
}: {
  children?: React.ReactNode;
}): React.JSX.Element {
  const a = useAstryx();
  const accent = a.tokens.color.accent;
  const radius = a.tokens.radius.element;
  const value = React.useMemo<PlatformAppearance>(
    () => ({colorScheme: a.mode, themeName: a.themeName, accent, radius}),
    [a.mode, a.themeName, accent, radius],
  );
  return (
    <PlatformAppearanceProvider value={value}>
      {children}
    </PlatformAppearanceProvider>
  );
}
