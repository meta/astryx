// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Demo-board library gaps, lists/fields (branch demo-lib-lists-menus): Item/ListItem label weight,
 * content descriptions, full-swipe switch and swipe-entry menus; NumberInput steppers, null value and width; Popover
 * trigger width and the sheet form's title + Done. View-tree facts, not what a device draws.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {act} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {Item} from '../Item/Item';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {NumberInput} from '../NumberInput/NumberInput';
import {Popover} from '../Popover/Popover';
import {Text} from '../Text/Text';

const swipeAction = (
  tree: ReturnType<typeof renderWithTheme>,
  name: string,
) => {
  const row = tree.root.findAll(
    node =>
      typeof node.type === 'string' &&
      Array.isArray(node.props.accessibilityActions) &&
      node.props.accessibilityActions.some(
        (a: {name: string}) => a.name === name,
      ),
  )[0]!;
  act(() => row.props.onAccessibilityAction({nativeEvent: {actionName: name}}));
};

describe('demo-board gaps: lists and fields', () => {
  it('Item labelWeight sets the label weight; a content description draws in place and its words join the name', () => {
    const tree = renderWithTheme(
      <>
        <Item id="a" label="Jordan" labelWeight="semibold" />
        <Item id="b" label="Shoes" description={<Text>Size 10 · Blue</Text>} />
      </>,
    );
    const label = tree.root
      .findAllByType(RNText)
      .find(node => node.props.children === 'Jordan')!;
    expect(
      String(
        flattenedStyle(label).fontWeight ?? flattenedStyle(label).fontFamily,
      ),
    ).toMatch(/600|SemiBold|semibold/i);
    expect(
      tree.root
        .findAllByType(RNText)
        .some(node => node.props.children === 'Size 10 · Blue'),
    ).toBe(true);
  });

  it('a swipe entry with a menu opens an action sheet titled by the entry; choosing a row runs it', () => {
    const chosen: string[] = [];
    const tree = renderWithTheme(
      <Item
        id="row"
        label="Order 1042"
        swipeActions={{
          trailing: [
            {
              label: 'More',
              icon: 'moreVertical',
              onActivate: () => void chosen.push('more'),
              menu: [
                {
                  label: 'Mark shipped',
                  onActivate: () => void chosen.push('shipped'),
                },
                {
                  label: 'Cancel order',
                  variant: 'destructive',
                  onActivate: () => void chosen.push('cancel'),
                },
              ],
            },
          ],
        }}
      />,
    );
    swipeAction(tree, 'swipe-trailing-0');
    expect(chosen).toEqual([]);
    expect(
      tree.root
        .findAllByType(RNText)
        .some(node => node.props.children === 'Mark shipped'),
    ).toBe(true);
    press(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityLabel === 'Mark shipped' &&
          typeof node.props.onPress === 'function',
      )[0] ??
        tree.root
          .findAllByType(RNText)
          .find(node => node.props.children === 'Mark shipped')!,
    );
    expect(chosen).toEqual(['shipped']);
  });

  it('ListItem passes labelWeight, isFullSwipeAllowed and a content description to its Item', () => {
    const tree = renderWithTheme(
      <List>
        <ListItem
          label="Unread"
          labelWeight="bold"
          isFullSwipeAllowed={false}
          description={<Text>2 new</Text>}
        />
      </List>,
    );
    const item = tree.root.findAllByType(Item)[0]!;
    expect(item.props).toMatchObject({
      labelWeight: 'bold',
      isFullSwipeAllowed: false,
    });
    expect(
      tree.root
        .findAllByType(RNText)
        .some(node => node.props.children === '2 new'),
    ).toBe(true);
  });

  it('NumberInput: steppers step within min/max and turn off at the limits; null draws an empty field; width sizes the field', () => {
    const values: number[] = [];
    const tree = renderWithTheme(
      <NumberInput
        id="qty"
        label="Quantity"
        value={1}
        min={1}
        max={3}
        onChange={next => values.push(next)}
        hasNumberSteppers
        width={120}
      />,
    );
    const minus = findByTestID(tree.root, 'qty-decrement');
    const plus = findByTestID(tree.root, 'qty-increment');
    expect(
      minus.props.disabled ?? minus.props.accessibilityState?.disabled,
    ).toBe(true);
    press(plus);
    expect(values).toEqual([2]);
    const empty = renderWithTheme(
      <NumberInput
        id="any"
        label="Minimum"
        value={null}
        placeholder="Any"
        onChange={() => undefined}
      />,
    );
    const input = empty.root.findAll(
      node =>
        node.props.testID === 'any' &&
        typeof node.props.onChangeText === 'function',
    )[0]!;
    expect(input.props.value).toBe('');
    const widths = tree.root.findAll(
      node =>
        typeof node.type === 'string' && flattenedStyle(node)?.width === 120,
    );
    expect(widths.length).toBeGreaterThan(0);
  });

  it("Popover: triggerWidth 'fill' stretches the anchor; sheetTitle draws a title and a Done button that closes the sheet", () => {
    const changes: boolean[] = [];
    const tree = renderWithTheme(
      <>
        <Popover id="row" triggerWidth="fill" content={<Text>Details</Text>}>
          <View />
        </Popover>
        <Popover
          id="filter"
          presentation="bottom-sheet"
          sheetTitle="Filter"
          isOpen
          onOpenChange={next => changes.push(next)}
          content={<Text>Options</Text>}>
          <View />
        </Popover>
      </>,
    );
    const anchor = tree.root.findAll(
      node => node.props.testID === 'row' && typeof node.type === 'string',
    )[0]!;
    expect(flattenedStyle(anchor).alignSelf).toBe('stretch');
    expect(
      tree.root
        .findAllByType(RNText)
        .some(node => node.props.children === 'Filter'),
    ).toBe(true);
    const done =
      queryByTestID(tree.root, 'filter-surface-done') ??
      tree.root.findAll(
        node =>
          typeof node.props.testID === 'string' &&
          node.props.testID.endsWith('-done') &&
          typeof node.type === 'string',
      )[0]!;
    press(done);
    expect(changes).toEqual([false]);
  });
});
