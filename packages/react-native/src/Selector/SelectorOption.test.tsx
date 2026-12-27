// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SelectorOption. These tests check what the view tree sets (row slots, words, styles), not what VoiceOver or TalkBack
 * read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  queryByTestID,
} from '../../test/tree';
import {Text} from '../Text/Text';
import {SelectorOption} from './SelectorOption';
import {SELECTOR_OPTION_CONTRACT} from './SelectorOption.contract';
import {examples} from './SelectorOption.examples';

describe('SelectorOption', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: layout defaults to stacked; label/description are text slots, icon an icon slot', () => {
    expect(SELECTOR_OPTION_CONTRACT.core.layout?.default).toBe('stacked');
    expect(SELECTOR_OPTION_CONTRACT.core.label).toMatchObject({
      kind: 'string',
      required: true,
    });
    expect(SELECTOR_OPTION_CONTRACT.core.icon?.kind).toBe('icon');
    expect(SELECTOR_OPTION_CONTRACT.core.endContent?.kind).toBe('content');
  });

  it('draws icon, label, description and end content in core order; a static row, not an element', () => {
    const tree = renderWithTheme(
      <SelectorOption
        id="o"
        label="Apple"
        description="Crisp"
        icon="check"
        endContent={<Text>End</Text>}
      />,
    );
    const root = findByTestID(tree.root, 'o');
    expect(root.props.accessible).toBe(false);
    expect(findAllByRole(tree.root, 'button')).toHaveLength(0);
    const texts = tree.root
      .findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.children === 'string',
      )
      .map(node => node.props.children);
    expect(texts.indexOf('Apple')).toBeLessThan(texts.indexOf('Crisp'));
    expect(texts.indexOf('Crisp')).toBeLessThan(texts.indexOf('End'));
  });

  it('layout inline keeps label and description on one line each', () => {
    const tree = renderWithTheme(
      <SelectorOption label="Apple" description="Crisp" layout="inline" />,
    );
    expect(findByText(tree.root, 'Apple').props.numberOfLines).toBe(1);
    expect(findByText(tree.root, 'Crisp').props.numberOfLines).toBe(1);
  });

  it('base props: id → testID + nativeID; isHidden hides the row', () => {
    const tree = renderWithTheme(
      <SelectorOption id="o" label="Apple" isHidden />,
    );
    const root = findByTestID(tree.root, 'o');
    expect(root.props.nativeID).toBe('o');
    expect(flattenedStyle(root).display).toBe('none');
    expect(root.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    renderWithTheme(<SelectorOption label="Apple" />);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <SelectorOption label="Apple" description="Crisp" />,
      root => [findByText(root, 'Apple'), findByText(root, 'Crisp')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<SelectorOption id="o" label="Apple" />);
    });
    expect(queryByTestID(tree!.root, 'o')).toBeTruthy();
  });
});
