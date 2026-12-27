// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CollapsibleGroup. These tests check what the view tree sets (open values, dividers, density, item options), not what
 * VoiceOver or TalkBack read or what a device animates.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {flattenedStyle} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByTestID, press} from '../../test/tree';
import {
  expectBaseProps,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {Icon} from '../Icon/Icon';
import {Collapsible} from './Collapsible';
import {CollapsibleGroup} from './CollapsibleGroup';
import {COLLAPSIBLE_GROUP_CONTRACT} from './CollapsibleGroup.contract';
import {examples} from './CollapsibleGroup.examples';
import {nextOpenValues} from './internal/group';

const items = ['a', 'b', 'c'].map(value => (
  <Collapsible
    key={value}
    id={`item-${value}`}
    value={value}
    trigger={`Item ${value}`}>
    <RNText testID={`body-${value}`}>{value}</RNText>
  </Collapsible>
));

function openItems(root: ReactTestInstance): string[] {
  return findAllByRole(root, 'button')
    .filter(node => node.props.accessibilityState?.expanded === true)
    .map(node => String(node.props.accessibilityLabel).replace('Item ', ''));
}

describe('CollapsibleGroup', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; value/onChange are lists (type overrides)', () => {
    const core = COLLAPSIBLE_GROUP_CONTRACT.core;
    expect([
      core.type?.default,
      core.hasDividers?.default,
      core.chevronPosition?.default,
    ]).toEqual(['single', false, 'end']);
    expect(COLLAPSIBLE_GROUP_CONTRACT.typeOverrides).toEqual([
      'defaultValue',
      'value',
      'onChange',
    ]);
  });

  it('nextOpenValues: single keeps at most one open item; multiple adds and removes', () => {
    expect(nextOpenValues([], 'a', 'single')).toEqual(['a']);
    expect(nextOpenValues(['a'], 'b', 'single')).toEqual(['b']);
    expect(nextOpenValues(['a'], 'a', 'single')).toEqual([]);
    expect(nextOpenValues(['a'], 'b', 'multiple')).toEqual(['a', 'b']);
    expect(nextOpenValues(['a', 'b'], 'a', 'multiple')).toEqual(['b']);
  });

  it('single, uncontrolled: defaultValue opens one; pressing another moves the open item and reports the list', () => {
    const onChange = jest.fn();
    const {tree} = render(
      <CollapsibleGroup defaultValue={['a']} onChange={onChange}>
        {items}
      </CollapsibleGroup>,
    );
    expect(openItems(tree.root)).toEqual(['a']);
    press(findAllByRole(tree.root, 'button')[1]!);
    expect(onChange).toHaveBeenCalledWith(['b']);
    expect(openItems(tree.root)).toEqual(['b']);
    expect(
      flattenedStyle(findByTestID(tree.root, 'body-a').parent!.parent!).display,
    ).toBe('none');
  });

  it('multiple, controlled: value decides; presses only report the next list', () => {
    const onChange = jest.fn();
    const {tree} = render(
      <CollapsibleGroup type="multiple" value={['a', 'c']} onChange={onChange}>
        {items}
      </CollapsibleGroup>,
    );
    expect(openItems(tree.root)).toEqual(['a', 'c']);
    press(findAllByRole(tree.root, 'button')[1]!);
    expect(onChange).toHaveBeenCalledWith(['a', 'c', 'b']);
    expect(openItems(tree.root)).toEqual(['a', 'c']);
  });

  it('item options: the group owns grouped items (their isOpen is ignored); chevronPosition reaches items unless they override', () => {
    const {tree} = render(
      <CollapsibleGroup value={[]} onChange={jest.fn()} chevronPosition="start">
        <Collapsible
          value="a"
          trigger="Item a"
          isOpen
          onOpenChange={jest.fn()}
        />
        <Collapsible value="b" trigger="Item b" chevronPosition="end" />
      </CollapsibleGroup>,
    );
    expect(openItems(tree.root)).toEqual([]);
    expect(tree.root.findAllByType(Icon).map(icon => icon.props.icon)).toEqual([
      'chevronRight',
      'chevronDown',
    ]);
  });

  it('dividers: a hairline above every item but the first, and balanced density by default', () => {
    const {tree, a} = render(
      <CollapsibleGroup hasDividers>{items}</CollapsibleGroup>,
    );
    expect(
      flattenedStyle(findByTestID(tree.root, 'item-a')).borderTopWidth,
    ).toBeUndefined();
    expect(flattenedStyle(findByTestID(tree.root, 'item-b'))).toMatchObject({
      borderTopWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
    });
    expect(
      flattenedStyle(findAllByRole(tree.root, 'button')[0]!).paddingVertical,
    ).toBe(a.tokens.space.s2);
    const plain = render(<CollapsibleGroup>{items}</CollapsibleGroup>);
    expect(
      flattenedStyle(findAllByRole(plain.tree.root, 'button')[0]!)
        .paddingVertical,
    ).toBeUndefined();
    const compact = render(
      <CollapsibleGroup density="spacious">{items}</CollapsibleGroup>,
    );
    expect(
      flattenedStyle(findAllByRole(compact.tree.root, 'button')[0]!)
        .paddingVertical,
    ).toBe(a.tokens.space.s3);
  });

  it('accessibility: the group is not an element; each trigger is', () => {
    const {tree, host} = render(
      <CollapsibleGroup id="x">{items}</CollapsibleGroup>,
    );
    expect(host().props.accessible).not.toBe(true);
    expect(host().props.accessibilityLabel).toBeUndefined();
    expect(focusableNodes(tree.root)).toHaveLength(3);
  });

  it('base props: id → testID + nativeID on the group column; isHidden hides it without unmounting', () => {
    expectBaseProps(base => (
      <CollapsibleGroup {...base}>
        <Collapsible trigger="Kept" />
      </CollapsibleGroup>
    ));
  });

  it('announces nothing when the open item changes', () => {
    expectNoAnnouncement(
      <CollapsibleGroup value={['a']} onChange={jest.fn()}>
        {items}
      </CollapsibleGroup>,
      <CollapsibleGroup value={['b']} onChange={jest.fn()}>
        {items}
      </CollapsibleGroup>,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <CollapsibleGroup hasDividers>{items}</CollapsibleGroup>,
      root => [findByTestID(root, 'item-b')],
    );
    expectRendersWithoutProvider(
      <CollapsibleGroup id="x">{items}</CollapsibleGroup>,
    );
  });
});
