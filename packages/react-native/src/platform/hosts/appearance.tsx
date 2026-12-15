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
