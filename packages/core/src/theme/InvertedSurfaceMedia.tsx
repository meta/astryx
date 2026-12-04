// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file theme/InvertedSurfaceMedia.tsx
 * @input The element on an inverted surface, the surface's color token, and
 *   children
 * @output The children in the MediaTheme side that reads on that surface,
 *   from the theme's tokens before the surface is measured and from its
 *   painted color after
 * @position Internal; Toast and Tooltip render their content in it. Not
 *   exported from the theme barrel.
 */

import {use, useMemo, type ReactNode, type RefObject} from 'react';
import * as stylex from '@stylexjs/stylex';
import {colorVars} from './tokens.stylex';
import {ThemeContext, useTheme, useThemeDefinition} from './useTheme';
import {resolveThemeTokens} from './tokens';
import {invertedSideIn} from './invertedSurfaceSide';
import {MediaDarkPage} from './MediaDarkPage';
import {MediaTheme} from './MediaTheme';
import {useIsHydrating} from '../hooks/useIsHydrating';
import {useSurfaceMediaMode} from '../hooks/useAutoMediaMode';
import {pickInvertedSide} from '../hooks/mediaSide';

// Restate the token as well as the color, so a caller's text follows the side
// too.
const styles = stylex.create({
  sideText: {
    display: 'contents',
  },
  sideTextOnDark: {
    '--color-text-primary': colorVars['--color-on-dark'],
    color: colorVars['--color-on-dark'],
  },
  sideTextOnLight: {
    '--color-text-primary': colorVars['--color-on-light'],
    color: colorVars['--color-on-light'],
  },
  oneTextColorOnDark: {
    '--color-text-secondary': colorVars['--color-on-dark'],
    '--color-text-accent': colorVars['--color-on-dark'],
    '--color-icon-primary': colorVars['--color-on-dark'],
    '--color-icon-secondary': colorVars['--color-on-dark'],
    '--color-icon-accent': colorVars['--color-on-dark'],
  },
  oneTextColorOnLight: {
    '--color-text-secondary': colorVars['--color-on-light'],
    '--color-text-accent': colorVars['--color-on-light'],
    '--color-icon-primary': colorVars['--color-on-light'],
    '--color-icon-secondary': colorVars['--color-on-light'],
    '--color-icon-accent': colorVars['--color-on-light'],
  },
});

export type InvertedSurfaceToken =
  '--color-background-inverted' | '--color-background-error-inverted';

export interface InvertedSurfaceMediaProps {
  /** An element on the surface; its painted backdrop is measured. */
  surfaceRef: RefObject<HTMLElement | null>;
  surfaceToken: InvertedSurfaceToken;
  /**
   * Takes the dark side when neither the tokens nor the paint decide.
   * Otherwise the side is the one opposite the page's mode.
   */
  isDarkWhenUnknown?: boolean;
  /**
   * Gives secondary and accent text and icons the side's one text color, as
   * primary text has.
   */
  hasOneTextColor?: boolean;
  children: ReactNode;
}

/**
 * Renders children in the MediaTheme side that reads on an inverted surface.
 * Before the measurement, the side comes from the theme's resolved surface by
 * the measurement's rule. If the surface is translucent, or an on-color cannot
 * be read, the page's mode decides.
 */
export function InvertedSurfaceMedia({
  surfaceRef,
  surfaceToken,
  isDarkWhenUnknown = false,
  hasOneTextColor = false,
  children,
}: InvertedSurfaceMediaProps): ReactNode {
  const {mode, tokens} = useTheme();
  const fromTokens = invertedSideIn(tokens, surfaceToken);
  // A system-mode page's scheme is the reader's, which the server does not
  // know. The surface takes its light-page side, and the side it takes on a
  // dark page rides beside it; the theme writes that side's rules for a dark
  // page, so the first paint is right in both.
  const theme = useThemeDefinition();
  // While a system-mode page renders on the server (or hydrates the server's
  // markup), its scheme is the reader's and unknown; later renders know it.
  const isHydrating = useIsHydrating();
  const themeMode = use(ThemeContext)?.mode ?? 'system';
  const isSchemeUnknown = themeMode === 'system' && isHydrating;
  const sides = useMemo(
    () =>
      theme == null
        ? null
        : {
            light: invertedSideIn(
              resolveThemeTokens(theme, {mode: 'light'}),
              surfaceToken,
            ),
            dark: invertedSideIn(
              resolveThemeTokens(theme, {mode: 'dark'}),
              surfaceToken,
            ),
          },
    [theme, surfaceToken],
  );
  const pageSide = isSchemeUnknown ? sides?.light : fromTokens;
  const fallbackMediaMode =
    pageSide ?? (isDarkWhenUnknown || mode === 'light' ? 'dark' : 'light');
  const darkPageSide =
    isSchemeUnknown && sides?.dark != null && sides.dark !== fallbackMediaMode
      ? sides.dark
      : null;
  // Once painted, the text takes the side that reads best on the surface.
  const measuredMediaMode = useSurfaceMediaMode(
    surfaceRef,
    true,
    pickInvertedSide,
  );
  const mediaMode = measuredMediaMode ?? fallbackMediaMode;
  // On a system-mode page the server does not know the reader's scheme.
  // If the surface's two sides differ, keep the ambient text until the client
  // knows it. With no theme, Core's defaults give the two sides.
  const textSides = useMemo(
    () =>
      sides ??
      (isSchemeUnknown
        ? {
            light: invertedSideIn(
              resolveThemeTokens(null, {mode: 'light'}),
              surfaceToken,
            ),
            dark: invertedSideIn(
              resolveThemeTokens(null, {mode: 'dark'}),
              surfaceToken,
            ),
          }
        : null),
    [sides, isSchemeUnknown, surfaceToken],
  );
  const isSideUnknown =
    measuredMediaMode == null &&
    isSchemeUnknown &&
    textSides != null &&
    textSides.light !== textSides.dark;
  const textSide = isSideUnknown ? 'off' : mediaMode;

  return (
    <MediaDarkPage side={measuredMediaMode == null ? darkPageSide : null}>
      <MediaTheme mode={mediaMode}>
        <div
          {...stylex.props(
            styles.sideText,
            textSide === 'dark' && styles.sideTextOnDark,
            textSide === 'light' && styles.sideTextOnLight,
            hasOneTextColor && textSide === 'dark' && styles.oneTextColorOnDark,
            hasOneTextColor &&
              textSide === 'light' &&
              styles.oneTextColorOnLight,
          )}>
          {children}
        </div>
      </MediaTheme>
    </MediaDarkPage>
  );
}
