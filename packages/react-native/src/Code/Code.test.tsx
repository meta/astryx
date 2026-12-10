// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Code. These tests check what the view tree sets (type, fill, colours), not what VoiceOver or TalkBack read or
 * what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID} from '../../test/tree';
import {SurroundingText} from '../internal/surroundingText';
import {textStyle} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Code} from './Code';
import {CODE_CONTRACT} from './Code.contract';
import {examples} from './Code.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderCode(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 'c'), a: a as Astryx};
}

describe('Code', () => {
  it('web parity: core Code base block padding (space.s0)', () => {
    const {root, a} = renderCode(<Code id="c">x</Code>);
    expect(flattenedStyle(root).paddingVertical).toBe(a.tokens.space.s0);
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: primary by default; the code type on a muted fill', () => {
    expect(CODE_CONTRACT.core.color?.default).toBe('primary');
    const {root, a} = renderCode(<Code id="c">x</Code>);
    const code = textStyle(a, 'code');
    expect(flattenedStyle(root)).toMatchObject({
      fontSize: code.fontSize,
      lineHeight: code.lineHeight,
      color: a.tokens.color.textPrimary,
      backgroundColor: a.tokens.color.backgroundMuted,
      borderRadius: a.tokens.radius.inner,
      paddingHorizontal: a.tokens.space.s1,
    });
    expect(
      flattenedStyle(
        renderCode(
          <Code id="c" color="secondary">
            x
          </Code>,
        ).root,
      ).color,
    ).toBe(a.tokens.color.textSecondary);
  });

  it("inherit: the owner's colour, size and line height; the primary colour and code size with no owner", () => {
    const owner = {
      color: '#123456ff',
      textStyle: {fontSize: 21, lineHeight: 30},
    } as const;
    const {root, a} = renderCode(
      <SurroundingText color={owner.color} textStyle={owner.textStyle}>
        <Code id="c" color="inherit" size="inherit">
          x
        </Code>
      </SurroundingText>,
    );
    expect(flattenedStyle(root)).toMatchObject({
      color: owner.color,
      fontSize: 21,
      lineHeight: 30,
      fontFamily: textStyle(a, 'code').fontFamily,
    });
    const alone = renderCode(
      <Code id="c" color="inherit" size="inherit">
        x
      </Code>,
    );
    expect(flattenedStyle(alone.root)).toMatchObject({
      color: alone.a.tokens.color.textPrimary,
      fontSize: textStyle(alone.a, 'code').fontSize,
    });
  });

  it('accessibility: plain words, no role, no extra label', () => {
    const {root} = renderCode(<Code id="c">useAstryx()</Code>);
    expect(root.props.accessibilityRole).toBeUndefined();
    expect(root.props.accessibilityLabel).toBeUndefined();
    expect(root.props.children).toBe('useAstryx()');
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(renderCode(<Code id="c">x</Code>).root.props.nativeID).toBe('c');
    const hidden = renderCode(
      <Code id="c" isHidden>
        x
      </Code>,
    ).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<Code>a</Code>);
    act(() => tree.update(themedElement(<Code>b</Code>)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Code id="c">x</Code>, root => [findByTestID(root, 'c')]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Code id="c">x</Code>);
    });
    expect(findByTestID(tree!.root, 'c')).toBeTruthy();
  });
});
