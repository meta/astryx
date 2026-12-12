// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SyntaxTheme. These tests check the colours code components receive and the view tree, not what VoiceOver
 * or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID} from '../../test/tree';
import {neutralTheme} from './generated/neutralTheme';
import {syntaxThemes} from './generated/syntaxPresets';
import {CodeSample} from './internal/CodeSample';
import {SyntaxTheme, useSyntaxColors} from './SyntaxTheme';
import {SYNTAX_THEME_CONTRACT} from './SyntaxTheme.contract';
import {examples} from './SyntaxTheme.examples';
import {EXAMPLE_CUSTOM_SYNTAX_THEME} from './SyntaxTheme.styles';
import type {SyntaxColors} from './syntaxTypes';

function colorsUnder(
  node: (probe: React.ReactElement) => React.ReactElement,
  options: Parameters<typeof renderWithTheme>[1] = {},
): SyntaxColors {
  let value: SyntaxColors | undefined;
  function Probe() {
    value = useSyntaxColors();
    return null;
  }
  renderWithTheme(node(<Probe />), options);
  return value as SyntaxColors;
}

describe('SyntaxTheme', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: theme and children are required core props', () => {
    expect(SYNTAX_THEME_CONTRACT.core.theme?.required).toBe(true);
    expect(SYNTAX_THEME_CONTRACT.core.children?.kind).toBe('content');
  });

  it('without a SyntaxTheme, code reads the theme’s syntax colours', () => {
    const colors = colorsUnder(p => p, {mode: 'dark'});
    expect(colors.keyword).toBe(neutralTheme.dark.color.syntaxKeyword);
    expect(colors.added).toBe(neutralTheme.dark.color.syntaxAdded);
  });

  it('a preset replaces its colours; omitted diff colours read the theme', () => {
    const colors = colorsUnder(p => (
      <SyntaxTheme theme={syntaxThemes.githubLight}>{p}</SyntaxTheme>
    ));
    expect(colors.keyword).toBe('#cf222eff');
    expect(colors['added-marker']).toBe(colors.punctuation);
    expect(colors.added).toBe(neutralTheme.light.color.syntaxAdded);
    expect(Object.keys(syntaxThemes)).toHaveLength(12);
  });

  it('[light, dark] pairs follow the mode', () => {
    const keyword = EXAMPLE_CUSTOM_SYNTAX_THEME.tokens.keyword as readonly [
      string,
      string,
    ];
    expect(
      colorsUnder(
        p => <SyntaxTheme theme={EXAMPLE_CUSTOM_SYNTAX_THEME}>{p}</SyntaxTheme>,
        {mode: 'light'},
      ).keyword,
    ).toBe(keyword[0]);
    expect(
      colorsUnder(
        p => <SyntaxTheme theme={EXAMPLE_CUSTOM_SYNTAX_THEME}>{p}</SyntaxTheme>,
        {mode: 'dark'},
      ).keyword,
    ).toBe(keyword[1]);
  });

  it('id → testID + nativeID; isHidden hides it from layout and accessibility', () => {
    const tree = renderWithTheme(
      <SyntaxTheme theme={syntaxThemes.nord} id="s" isHidden>
        <Text>a</Text>
      </SyntaxTheme>,
    );
    const base = findByTestID(tree.root, 's');
    expect(base.props.nativeID).toBe('s');
    expect(flattenedStyle(base).display).toBe('none');
    expect(base.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('accessibility: adds no focusable element and announces nothing', () => {
    const tree = renderWithTheme(
      <SyntaxTheme theme={syntaxThemes.nord}>
        <Text accessible>a</Text>
      </SyntaxTheme>,
    );
    expect(focusableNodes(tree.root)).toHaveLength(1);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('two themes: code without a preset follows the theme; renders with no provider', () => {
    expectTwoThemes(
      <CodeSample
        parts={[
          ['keyword', 'const '],
          ['string', "'x'"],
        ]}
      />,
      root =>
        root.findAll(
          node =>
            (node.type as unknown) === 'Text' ||
            (node.type as unknown) === 'View',
        ),
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <SyntaxTheme theme={syntaxThemes.dracula}>
          <CodeSample parts={[['keyword', 'let']]} />
        </SyntaxTheme>,
      );
    });
    expect(tree!.toJSON()).not.toBeNull();
  });
});
