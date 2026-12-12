// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * An adaptation rule's `components`: typed like a theme's `components`, accepted by the provider, not applied yet.
 * A holding rule that carries component overrides warns once in development; its tokens still apply.
 */
import React from 'react';
import {Text} from 'react-native';
import {act} from 'react-test-renderer';
import renderer from 'react-test-renderer';
import type {ThemeDefinition, TokenAdaptation} from '../index';
import {AstryxProvider} from './AstryxProvider';
import {neutralTheme} from './generated/neutralTheme';
import {tokensFor} from './internal/state';

// Type fixture: an app-written rule with `components` compiles (a platform rule and a width rule).
const platformRule: TokenAdaptation = {
  when: {platform: 'ios'},
  light: {},
  dark: {},
  components: {
    Button: [
      {when: {variant: 'primary'}, root: {backgroundColor: '$color.accent'}},
    ],
  },
};

function themeWith(rule: TokenAdaptation): ThemeDefinition {
  return {...neutralTheme, name: 'fixture', adaptations: [rule]};
}

const narrowRule: TokenAdaptation = {
  when: {widthBelow: 600},
  light: {font: {body: {size: 21}}},
  dark: {font: {body: {size: 21}}},
  components: {Badge: [{when: {}, text: {color: '$color.textPrimary'}}]},
};

describe('adaptation rule components', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  it('types a rule with components', () => {
    expect(platformRule.components?.Button).toHaveLength(1);
  });

  it('warns once for a holding rule with components and still applies its tokens', () => {
    const theme = themeWith(narrowRule);
    const tokens = tokensFor(theme, 'light', null, 390);
    expect(tokens.font.body.size).toBe(21);
    tokensFor(theme, 'dark', null, 390);
    tokensFor(theme, 'light', 'dark', 390);
    expect(warn).toHaveBeenCalledTimes(1);
    const message = String(warn.mock.calls[0]?.[0]);
    expect(message).toContain('theme "fixture"');
    expect(message).toContain('adaptation rule 0');
    expect(message).toContain('{"widthBelow":600}');
    expect(message).toContain('Badge');
    expect(message).toContain('does not apply');
  });

  it('leaves the tokens as they are without the components', () => {
    const tokensOnly: TokenAdaptation = {
      when: narrowRule.when,
      light: narrowRule.light,
      dark: narrowRule.dark,
    };
    const plain = tokensFor(themeWith(tokensOnly), 'light', null, 390);
    const withComponents = tokensFor(themeWith(narrowRule), 'light', null, 390);
    expect(withComponents).toEqual(plain);
  });

  it('does not warn while the rule does not hold', () => {
    tokensFor(themeWith(narrowRule), 'light', null, 900);
    expect(warn).not.toHaveBeenCalled();
  });

  it('does not warn for a holding rule with empty components', () => {
    tokensFor(themeWith({...narrowRule, components: {}}), 'light', null, 390);
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns once through the provider and renders', () => {
    const theme = themeWith({...narrowRule, when: {}});
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <AstryxProvider theme={theme}>
          <Text>content</Text>
        </AstryxProvider>,
      );
    });
    act(() => {
      tree?.update(
        <AstryxProvider theme={theme}>
          <Text>content again</Text>
        </AstryxProvider>,
      );
    });
    expect(tree?.root.findByType(Text).props.children).toBe('content again');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('does not warn in production', () => {
    const scope = globalThis as unknown as {__DEV__: boolean};
    const dev = scope.__DEV__;
    scope.__DEV__ = false;
    try {
      const tokens = tokensFor(themeWith(narrowRule), 'light', null, 390);
      expect(tokens.font.body.size).toBe(21);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      scope.__DEV__ = dev;
    }
  });
});
