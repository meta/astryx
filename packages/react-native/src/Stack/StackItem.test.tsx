// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * StackItem. These tests check what the view tree sets (flex styles, props), not what a device lays out or what
 * VoiceOver or TalkBack read.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID, findByText} from '../../test/tree';
import {Text} from '../Text/Text';
import {ContextProbe} from './__tests__/stackTestUtils';
import type {StackContextValue} from './internal/StackFrame';
import {Stack} from './Stack';
import {StackItem} from './StackItem';
import {STACK_ITEM_CONTRACT} from './StackItem.contract';
import {examples} from './StackItem.examples';

const itemStyle = (node: React.ReactElement) =>
  flattenedStyle(
    findByTestID(
      renderWithTheme(<Stack direction="horizontal">{node}</Stack>).root,
      'item',
    ),
  );

describe('StackItem', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('is a part of the Stack group', () => {
    expect((StackItem as unknown as {astryxPart: string}).astryxPart).toBe(
      'StackItem',
    );
  });

  it('contract: size defaults to static (keeps its natural size); fill grows and shrinks with the min-size reset', () => {
    expect(STACK_ITEM_CONTRACT.core.size?.default).toBe('static');
    expect(itemStyle(<StackItem id="item" />)).toMatchObject({
      flexGrow: 0,
      flexShrink: 0,
    });
    expect(itemStyle(<StackItem id="item" size="fill" />)).toMatchObject({
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
      minHeight: 0,
    });
  });

  it('contract: crossAlignSelf overrides the stack cross alignment', () => {
    expect(itemStyle(<StackItem id="item" />).alignSelf).toBeUndefined();
    const expected = {
      start: 'flex-start',
      center: 'center',
      end: 'flex-end',
      stretch: 'stretch',
    } as const;
    for (const [value, alignSelf] of Object.entries(expected)) {
      expect(
        itemStyle(
          <StackItem
            id="item"
            crossAlignSelf={value as keyof typeof expected}
          />,
        ).alignSelf,
      ).toBe(alignSelf);
    }
  });

  it('contract: isScrollable makes the item a vertical scroll region', () => {
    const host = findByTestID(
      renderWithTheme(
        <StackItem id="item" size="fill" isScrollable>
          <Text>Row</Text>
        </StackItem>,
      ).root,
      'item',
    );
    expect(host.type).toBe('RCTScrollView');
    expect(flattenedStyle(host)).toMatchObject({flexGrow: 1, minHeight: 0});
  });

  it('its content sees no parent stack', () => {
    let seen: StackContextValue | null | undefined;
    renderWithTheme(
      <Stack direction="horizontal">
        <StackItem>
          <ContextProbe onValue={value => (seen = value)} />
        </StackItem>
      </Stack>,
    );
    expect(seen).toBeNull();
  });

  it('base props: id → testID + nativeID on the item; isHidden hides it without unmounting', () => {
    expect(
      findByTestID(renderWithTheme(<StackItem id="item" />).root, 'item').props
        .nativeID,
    ).toBe('item');
    const tree = renderWithTheme(
      <StackItem id="item" isHidden>
        <Text>Kept</Text>
      </StackItem>,
    );
    const hidden = findByTestID(tree.root, 'item');
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
    expect(findByText(tree.root, 'Kept')).toBeTruthy();
  });

  it('accessibility: a layout box, not an element', () => {
    const tree = renderWithTheme(
      <StackItem id="item">
        <Text>One</Text>
      </StackItem>,
    );
    expect(findByTestID(tree.root, 'item').props.accessible).toBeUndefined();
    expect(focusableNodes(tree.root)).toHaveLength(0);
  });

  it('announces nothing; renders with no provider', () => {
    const tree = renderWithTheme(<StackItem />);
    act(() => tree.update(themedElement(<StackItem size="fill" />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    let bare: renderer.ReactTestRenderer | undefined;
    act(() => {
      bare = renderer.create(<StackItem id="item" />);
    });
    expect(findByTestID(bare!.root, 'item')).toBeTruthy();
  });

  // Two themes: StackItem reads no token (flex rules only); its stack and content carry the theme (Stack.test.tsx).
});
