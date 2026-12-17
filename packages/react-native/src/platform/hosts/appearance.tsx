// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The theme across the bridge: the platform's `PlatformAppearanceProvider` fed from the Astryx theme (its chrome
 * appearance, theme name, accent, element radius), so every native container (buttons, text fields, date pickers,
 * menus) draws in the app's look. The colour scheme is the theme's chrome appearance (`chromeAppearance`: dark when the
 * page fill is dark), not the bare mode: a dark-page theme in light appearance (Gothic) gets dark native controls, whose
 * system text and placeholder colours then read on its dark fills, as the native bars do. `AstryxProvider` renders it;
 * a tree without the library's provider gets the platform's default (told nothing).
 */
import React from 'react';
import {PlatformAppearanceProvider} from '../../../platform/src/appearance';
import type {PlatformAppearance} from '../../../platform/src/index';
import {useAstryx} from '../../theme/useAstryx';
import {chromeAppearance} from '../../navigation/chrome/color';

export function PlatformAppearanceBridge({
  children,
}: {
  children?: React.ReactNode;
}): React.JSX.Element {
  const a = useAstryx();
  const accent = a.tokens.color.accent;
  const radius = a.tokens.radius.element;
  const colorScheme = chromeAppearance(a);
  const value = React.useMemo<PlatformAppearance>(
    () => ({colorScheme, themeName: a.themeName, accent, radius}),
    [colorScheme, a.themeName, accent, radius],
  );
  return (
    <PlatformAppearanceProvider value={value}>
      {children}
    </PlatformAppearanceProvider>
  );
}
