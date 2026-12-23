// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Theme-aware rendering for library tests (rn-library.md section 3.9). Wraps a node in AstryxProvider with a
 * fixture theme, an explicit mode and a forced text scale (1 by default, so React Native's Jest window mock
 * does not decide it), and in InternationalizationProvider when strings are given.
 */
import React from 'react';
import {StyleSheet} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {InternationalizationProvider} from '../src/i18n/InternationalizationProvider';
import type {Strings} from '../src/i18n/strings';
import {AstryxProvider} from '../src/theme/AstryxProvider';
import {defaultTheme as coreDefaults} from '../src/theme/generated/defaultTheme';
import {
  ASTRYX_THEMES,
  type AstryxThemeName,
} from '../src/theme/generated/themes';
import type {ThemeDefinition} from '../src/theme/generated/Tokens';
import {installPlainVectorViewForTesting} from '../platform/src/testing/index';

// The built-in icons draw through the platform's vector view: the plain testing view stands in here as well as in the Jest
// setup, so an isolated module registry (`jest.isolateModules`, which re-requires this helper and the platform afresh)
// has the view too — else every Icon in it draws nothing and warns.
installPlainVectorViewForTesting();

/**
 * Every published theme (src/theme/generated/themes.ts) by name, plus `coreDefaults`: core's token defaults with no
 * theme applied (the internal base layer, not a theme choice), kept for tests that guard the base layer.
 */
export type FixtureThemeName = AstryxThemeName | 'coreDefaults';
/** Every fixture name: the published themes in theme-list order (Neutral first), then `coreDefaults`. */
export const ALL_FIXTURE_THEMES: readonly FixtureThemeName[] = [
  ...ASTRYX_THEMES.map(entry => entry.name),
  'coreDefaults',
];

export interface RenderWithThemeOptions {
  theme?: FixtureThemeName;
  mode?: 'light' | 'dark';
  textScale?: number;
  strings?: Partial<Strings>;
}

const THEMES = {
  ...Object.fromEntries(ASTRYX_THEMES.map(entry => [entry.name, entry.theme])),
  coreDefaults,
} as Record<FixtureThemeName, ThemeDefinition>;

export function themedElement(
  node: React.ReactElement,
  {
    theme = 'neutral',
    mode = 'light',
    textScale = 1,
    strings,
  }: RenderWithThemeOptions = {},
): React.ReactElement {
  let content: React.ReactElement = node;
  if (strings) {
    const {locale = 'en-US', ...messages} = strings;
    content = (
      <InternationalizationProvider
        locale={locale}
        overrides={{[locale]: messages}}>
        {content}
      </InternationalizationProvider>
    );
  }
  return (
    <AstryxProvider
      theme={THEMES[theme]}
      mode={mode}
      textScaleOverride={textScale}>
      {content}
    </AstryxProvider>
  );
}

export function renderWithTheme(
  node: React.ReactElement,
  options: RenderWithThemeOptions = {},
): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(themedElement(node, options));
  });
  return tree as ReactTestRenderer;
}

/** The node's `style` prop flattened to one object (empty when unset). */
export function flattenedStyle(
  instance: ReactTestInstance,
): Record<string, unknown> {
  return (StyleSheet.flatten(instance.props.style) ?? {}) as Record<
    string,
    unknown
  >;
}
