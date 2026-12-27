// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TypeaheadItem. These tests check what the view tree sets (row slots, words, styles), not what VoiceOver or TalkBack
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
import {neutralTheme} from '../theme/generated/neutralTheme';
import {TypeaheadItem} from './TypeaheadItem';
import {TYPEAHEAD_ITEM_CONTRACT} from './TypeaheadItem.contract';
import {examples} from './TypeaheadItem.examples';

const item = {id: 'ada', label: 'Ada Lovelace'};

describe('TypeaheadItem', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: item is required; icon is a content slot; isDisabled defaults to false', () => {
    expect(TYPEAHEAD_ITEM_CONTRACT.core.item?.required).toBe(true);
    expect(TYPEAHEAD_ITEM_CONTRACT.core.icon?.kind).toBe('content');
    expect(TYPEAHEAD_ITEM_CONTRACT.core.isDisabled?.default).toBe(false);
  });

  it('draws the icon, the item label and the description in core order; a static row, not an element', () => {
    const tree = renderWithTheme(
      <TypeaheadItem
        id="t"
        item={item}
        description="Analyst"
        icon={<Text>Pic</Text>}
      />,
    );
    expect(findByTestID(tree.root, 't').props.accessible).toBe(false);
    expect(findAllByRole(tree.root, 'button')).toHaveLength(0);
    const texts = tree.root
      .findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.children === 'string',
      )
      .map(node => node.props.children);
    expect(texts).toEqual(['Pic', 'Ada Lovelace', 'Analyst']);
  });

  it('description falls back to auxiliaryData.description; group has no effect (core)', () => {
    const tree = renderWithTheme(
      <TypeaheadItem
        item={{
          ...item,
          auxiliaryData: {description: 'Mathematician', group: 'People'},
        }}
        group="Ignored"
      />,
    );
    expect(findByText(tree.root, 'Mathematician')).toBeTruthy();
    expect(
      tree.root.findAll(node => node.props.children === 'Ignored'),
    ).toHaveLength(0);
  });

  it('isDisabled draws the words in the disabled colour (no opacity)', () => {
    const tree = renderWithTheme(<TypeaheadItem item={item} isDisabled />);
    const style = flattenedStyle(findByText(tree.root, 'Ada Lovelace'));
    expect(style.color).toBe(neutralTheme.light.color.textDisabled);
    expect(style.opacity).toBeUndefined();
  });

  it('base props: id → testID + nativeID; isHidden hides the row; announces nothing', () => {
    const tree = renderWithTheme(<TypeaheadItem id="t" item={item} isHidden />);
    const root = findByTestID(tree.root, 't');
    expect(root.props.nativeID).toBe('t');
    expect(flattenedStyle(root).display).toBe('none');
    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <TypeaheadItem item={item} description="Analyst" />,
      root => [findByText(root, 'Ada Lovelace'), findByText(root, 'Analyst')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<TypeaheadItem id="t" item={item} />);
    });
    expect(queryByTestID(tree!.root, 't')).toBeTruthy();
  });
});
