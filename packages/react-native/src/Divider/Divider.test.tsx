// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Divider. These tests check what the view tree sets (styles, accessibility properties), not what VoiceOver or
 * TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {Stack} from '../Stack/Stack';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Divider} from './Divider';
import {DIVIDER_CONTRACT} from './Divider.contract';
import {examples} from './Divider.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderDivider(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  const root = findByTestID(tree.root, 'd');
  const lines = root.findAll(
    child => (child.type as unknown) === 'View' && child !== root,
    {deep: true},
  );
  return {tree, root, lines, a: a as Astryx};
}

const style = (node: ReactTestInstance) => flattenedStyle(node);

describe('Divider', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: horizontal subtle by default — one line in the border colour and width', () => {
    expect(DIVIDER_CONTRACT.core.orientation?.default).toBe('horizontal');
    expect(DIVIDER_CONTRACT.core.variant?.default).toBe('subtle');
    const {root, lines, a} = renderDivider(<Divider id="d" />);
    expect(style(root)).toMatchObject({
      flexDirection: 'row',
      alignSelf: 'stretch',
    });
    expect(lines).toHaveLength(1);
    expect(style(lines[0]!)).toMatchObject({
      height: a.tokens.size.borderWidth,
      backgroundColor: a.tokens.color.border,
      flexGrow: 1,
    });
  });

  it('contract: strong uses the emphasized border; vertical draws a vertical line', () => {
    const strong = renderDivider(<Divider id="d" variant="strong" />);
    expect(style(strong.lines[0]!).backgroundColor).toBe(
      strong.a.tokens.color.borderEmphasized,
    );
    const vertical = renderDivider(<Divider id="d" orientation="vertical" />);
    expect(style(vertical.root).flexDirection).toBe('column');
    expect(style(vertical.lines[0]!)).toMatchObject({
      width: vertical.a.tokens.size.borderWidth,
    });
  });

  it('contract: a label sits between two lines; an empty label renders none', () => {
    const {tree, lines, a} = renderDivider(<Divider id="d" label="or" />);
    expect(lines).toHaveLength(2);
    expect(style(findByText(tree.root, 'or'))).toMatchObject({
      color: a.tokens.color.textSecondary,
    });
    // Core `labelStyles.label`: the label's own space.s3 inline padding, no gap on the row (parity fix; was a space.s2 gap).
    expect(style(findByText(tree.root, 'or'))).toMatchObject({
      paddingHorizontal: a.tokens.space.s3,
    });
    expect(style(findByTestID(tree.root, 'd')).gap).toBeUndefined();
    const vertical = renderDivider(
      <Divider id="d" orientation="vertical" label="or" />,
    );
    expect(style(findByText(vertical.tree.root, 'or'))).toMatchObject({
      paddingHorizontal: 0,
      paddingVertical: vertical.a.tokens.space.s3,
    });
    expect(renderDivider(<Divider id="d" label="" />).lines).toHaveLength(1);
    expect(renderDivider(<Divider id="d" label="0" />).lines).toHaveLength(2);
  });

  it('contract: isFullBleed cancels the padding of the stack it sits in, along its axis', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <Stack padding={4} paddingInlineEnd={2}>
        <Divider id="d" isFullBleed />
        <Probe onValue={value => (a = value)} />
      </Stack>,
    );
    expect(style(findByTestID(tree.root, 'd'))).toMatchObject({
      marginStart: -a!.tokens.space.s4,
      marginEnd: -a!.tokens.space.s2,
    });
    const vertical = renderWithTheme(
      <Stack direction="horizontal" paddingBlock={3}>
        <Divider id="d" orientation="vertical" isFullBleed />
      </Stack>,
    );
    expect(style(findByTestID(vertical.root, 'd'))).toMatchObject({
      marginTop: -a!.tokens.space.s3,
      marginBottom: -a!.tokens.space.s3,
    });
    expect(
      style(
        findByTestID(
          renderWithTheme(
            <Stack padding={4}>
              <Divider id="d" />
            </Stack>,
          ).root,
          'd',
        ),
      ).marginStart,
    ).toBeUndefined();
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      findByTestID(renderWithTheme(<Divider id="d" />).root, 'd').props
        .nativeID,
    ).toBe('d');
    const hidden = findByTestID(
      renderWithTheme(<Divider id="d" isHidden label="or" />).root,
      'd',
    );
    expect(style(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: unlabelled is decorative; labelled exposes only its label text', () => {
    const plain = renderDivider(<Divider id="d" />);
    expect(plain.root.props.accessibilityElementsHidden).toBe(true);
    expect(plain.root.props.importantForAccessibility).toBe(
      'no-hide-descendants',
    );
    const labelled = renderDivider(<Divider id="d" label="or" />);
    expect(labelled.root.props.accessibilityElementsHidden).toBeUndefined();
    for (const line of labelled.lines) {
      expect(line.props.importantForAccessibility).toBe('no-hide-descendants');
    }
    expect(
      findByText(labelled.tree.root, 'or').props.accessibilityElementsHidden,
    ).toBeUndefined();
    expect(focusableNodes(labelled.tree.root)).toHaveLength(0);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<Divider />);
    act(() => tree.update(themedElement(<Divider label="or" />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Divider id="d" label="or" />, root => {
      const host = findByTestID(root, 'd');
      return [
        host,
        ...host.findAll(
          child => typeof child.type === 'string' && child !== host,
          {deep: true},
        ),
      ];
    });
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Divider id="d" />);
    });
    expect(findByTestID(tree!.root, 'd')).toBeTruthy();
  });
});
