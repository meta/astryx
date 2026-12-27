// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SyntaxTheme — syntax-highlighting colours for code components in a subtree (core SyntaxTheme).
 * @input theme (preset from `syntaxThemes` or a custom SyntaxThemeDefinition), children; id/isHidden
 * @output SyntaxThemeContext, read through useSyntaxColors()
 * @position around CodeBlock and other code components; without one they use the theme's `color.syntax*`
 * RN/system control: none fits — a context boundary, no view.
 * Composition: React context. A `[light, dark]` pair resolves by the current mode; a diff colour the
 * definition omits (presets omit `added`/`removed`, which core mixes from the theme) reads the theme's.
 */
import React, {createContext, useContext, useMemo} from 'react';
import type {SyntaxThemeCoreProps} from './SyntaxTheme.contract';
import type {ColorTokens} from './generated/Tokens';
import type {RNBaseProps} from '../contract/base';
import {ProviderBoundary} from './internal/base';
import type {
  DiffSyntaxTokenKey,
  SyntaxColors,
  SyntaxThemeDefinition,
  SyntaxTokenKey,
  SyntaxTokenValue,
} from './syntaxTypes';
import {useAstryx} from './useAstryx';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {INSPECT_NO_HOST} from '../platform/inspect/registry';

export type SyntaxThemeProps = SyntaxThemeCoreProps & RNBaseProps;

const SyntaxThemeContext = createContext<SyntaxThemeDefinition | null>(null);
SyntaxThemeContext.displayName = 'SyntaxThemeContext';

const THEME_KEYS: Readonly<
  Record<SyntaxTokenKey | DiffSyntaxTokenKey, keyof ColorTokens>
> = {
  keyword: 'syntaxKeyword',
  string: 'syntaxString',
  comment: 'syntaxComment',
  number: 'syntaxNumber',
  function: 'syntaxFunction',
  type: 'syntaxType',
  variable: 'syntaxVariable',
  operator: 'syntaxOperator',
  constant: 'syntaxConstant',
  tag: 'syntaxTag',
  attribute: 'syntaxAttribute',
  property: 'syntaxProperty',
  punctuation: 'syntaxPunctuation',
  background: 'syntaxBackground',
  added: 'syntaxAdded',
  removed: 'syntaxRemoved',
  'diff-header': 'syntaxDiffHeader',
  'added-marker': 'syntaxAddedMarker',
  'removed-marker': 'syntaxRemovedMarker',
};

function pick(value: SyntaxTokenValue, mode: 'light' | 'dark') {
  return typeof value === 'string' ? value : value[mode === 'dark' ? 1 : 0];
}

/** The colours code components paint with: the nearest SyntaxTheme over the theme's `color.syntax*`. */
export function useSyntaxColors(): SyntaxColors {
  const definition = useContext(SyntaxThemeContext);
  const {tokens, mode} = useAstryx();
  return useMemo(() => {
    const colors = {} as Record<
      SyntaxTokenKey | DiffSyntaxTokenKey,
      ColorTokens[keyof ColorTokens]
    >;
    for (const [key, themeKey] of Object.entries(THEME_KEYS) as Array<
      [SyntaxTokenKey | DiffSyntaxTokenKey, keyof ColorTokens]
    >) {
      const own = definition?.tokens[key];
      colors[key] =
        own === undefined ? tokens.color[themeKey] : pick(own, mode);
    }
    return colors;
  }, [definition, tokens, mode]);
}

export function SyntaxTheme({
  theme,
  children,
  id,
  isHidden,
}: SyntaxThemeProps): React.JSX.Element {
  // A context provider: no view of its own to outline.
  useInspectable('SyntaxTheme', INSPECT_NO_HOST);
  return (
    <SyntaxThemeContext.Provider value={theme}>
      <ProviderBoundary
        {...(id !== undefined ? {id} : null)}
        {...(isHidden !== undefined ? {isHidden} : null)}>
        {children}
      </ProviderBoundary>
    </SyntaxThemeContext.Provider>
  );
}
