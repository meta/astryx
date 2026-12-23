// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Collapsible. These tests check what the view tree sets (trigger semantics, content visibility, chevron, layout
 * animation requests), not what VoiceOver or TalkBack read or what a device animates.
 */
import React from 'react';
import {LayoutAnimation, Text as RNText} from 'react-native';
import {act} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByTestID, findByText, press} from '../../test/tree';
import {
  expectBaseProps,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {Icon} from '../Icon/Icon';
import {targetAuditRegistry} from '../internal/a11y';
import {resetControlledWarnings} from '../internal/controlled';
import {useSurroundingText} from '../internal/surroundingText';
import {Collapsible} from './Collapsible';
import {COLLAPSIBLE_CONTRACT} from './Collapsible.contract';
import {examples} from './Collapsible.examples';

const content = (tree: ReturnType<typeof render>['tree']) =>
  findByTestID(tree.root, 'body');
const body = <RNText testID="body">Answer</RNText>;
const contentBox = (tree: ReturnType<typeof render>['tree']) => {
  let node = content(tree).parent;
  while (node && typeof node.type !== 'string') {
    node = node.parent;
  }
  return node!;
};
const trigger = (tree: ReturnType<typeof render>['tree']) =>
  findAllByRole(tree.root, 'button')[0]!;

describe('Collapsible', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; animatedLayout and web props absent', () => {
    const core = COLLAPSIBLE_CONTRACT.core;
    expect([
      core.defaultIsOpen?.default,
      core.isDisabled?.default,
      core.chevronPosition?.default,
    ]).toEqual([true, false, 'end']);
    expect(COLLAPSIBLE_CONTRACT.webOnly).toEqual([
      'animatedLayout',
      'ref',
      'xstyle',
      'className',
      'style',
      'data-testid',
    ]);
  });

  it('uncontrolled: open by default; a press collapses it, hides the content from layout and screen readers, keeps it mounted', () => {
    const onOpenChange = jest.fn();
    const {tree} = render(
      <Collapsible id="x" trigger="Shipping" onOpenChange={onOpenChange}>
        {body}
      </Collapsible>,
    );
    expect(flattenedStyle(contentBox(tree)).display).toBeUndefined();
    press(trigger(tree));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(flattenedStyle(contentBox(tree)).display).toBe('none');
    expect(contentBox(tree).props.accessibilityElementsHidden).toBe(true);
    expect(contentBox(tree).props.importantForAccessibility).toBe(
      'no-hide-descendants',
    );
    expect(content(tree)).toBeTruthy();
    press(trigger(tree));
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(flattenedStyle(contentBox(tree)).display).toBeUndefined();
    const closed = render(
      <Collapsible trigger="Shipping" defaultIsOpen={false}>
        {body}
      </Collapsible>,
    );
    expect(flattenedStyle(contentBox(closed.tree)).display).toBe('none');
  });

  it('controlled: isOpen decides; a press only reports the next state', () => {
    const onOpenChange = jest.fn();
    const {tree} = render(
      <Collapsible
        trigger="Shipping"
        isOpen={false}
        onOpenChange={onOpenChange}>
        {body}
      </Collapsible>,
    );
    press(trigger(tree));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(flattenedStyle(contentBox(tree)).display).toBe('none');
  });

  it('warns once in development when isOpen comes without onOpenChange', () => {
    resetControlledWarnings();
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    render(<Collapsible trigger="x" isOpen />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toContain('isOpen');
    warn.mockRestore();
  });

  it('disabled: no toggle, state disabled, words and chevron in the disabled colours; an open item stays open', () => {
    const onOpenChange = jest.fn();
    const {tree, a} = render(
      <Collapsible trigger="Shipping" isDisabled onOpenChange={onOpenChange}>
        {body}
      </Collapsible>,
    );
    press(trigger(tree));
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(flattenedStyle(contentBox(tree)).display).toBeUndefined();
    expectAccessible(trigger(tree), {state: {disabled: true, expanded: true}});
    expect(flattenedStyle(findByText(tree.root, 'Shipping')).color).toBe(
      a.tokens.color.textDisabled,
    );
    expect(tree.root.findByType(Icon).props.color).toBe('disabled');
  });

  it('layout animation: each toggle configures the next layout pass with the motion duration; none under Reduce Motion', () => {
    const spy = jest.spyOn(LayoutAnimation, 'configureNext');
    const {tree, a} = render(
      <Collapsible trigger="Shipping">{body}</Collapsible>,
    );
    press(trigger(tree));
    expect(spy).toHaveBeenCalledTimes(1);
    expect((spy.mock.calls[0]![0] as {duration: number}).duration).toBe(
      a.tokens.motion.medium,
    );
    spy.mockClear();
    const reduced = render(
      <Collapsible trigger="Shipping">{body}</Collapsible>,
    );
    act(() => fakeAccessibilityInfo.set('reduceMotion', true));
    press(trigger(reduced.tree));
    expect(spy).not.toHaveBeenCalled();
    act(() => fakeAccessibilityInfo.set('reduceMotion', false));
    spy.mockRestore();
  });

  it('chevron: end (default) follows the words and points down; start precedes them and points inward', () => {
    const end = render(<Collapsible trigger="Shipping">{body}</Collapsible>);
    const endIcon = end.tree.root.findByType(Icon);
    expect(endIcon.props).toMatchObject({
      icon: 'chevronDown',
      size: 'sm',
      color: 'secondary',
    });
    const row = trigger(end.tree);
    const order = row.findAll(
      node =>
        node.type === Icon ||
        (typeof node.type === 'string' && node.props.children === 'Shipping'),
    );
    expect(order[0]!.props.children).toBe('Shipping');
    const start = render(
      <Collapsible trigger="Shipping" chevronPosition="start">
        {body}
      </Collapsible>,
    );
    const startOrder = trigger(start.tree).findAll(
      node =>
        node.type === Icon ||
        (typeof node.type === 'string' && node.props.children === 'Shipping'),
    );
    expect(startOrder[0]!.type).toBe(Icon);
    expect(startOrder[0]!.props.icon).toBe('chevronRight');
  });

  it('a node trigger reads the trigger ink through SurroundingText and names the element by its own words', () => {
    function Ink() {
      return <RNText>{String(useSurroundingText().color)}</RNText>;
    }
    const {tree, a} = render(
      <Collapsible trigger={<Ink />}>{body}</Collapsible>,
    );
    expect(findByText(tree.root, a.tokens.color.textPrimary)).toBeTruthy();
    expect(trigger(tree).props.accessibilityLabel).toBeUndefined();
  });

  it('accessibility: the trigger is one button with expanded state named by the words; the content reads on its own', () => {
    const {tree} = render(<Collapsible trigger="Shipping">{body}</Collapsible>);
    expectAccessible(trigger(tree), {
      role: 'button',
      label: 'Shipping',
      state: {expanded: true, disabled: false},
      accessible: true,
    });
    expectSingleFocusable(tree.root);
    press(trigger(tree));
    expectAccessible(trigger(tree), {state: {expanded: false}});
  });

  it('hit floor and audit: the trigger registers one press target', () => {
    const before = targetAuditRegistry.size();
    const {tree} = render(<Collapsible trigger="Shipping" />);
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => (
      <Collapsible trigger="x" {...base}>
        {child}
      </Collapsible>
    ));
  });

  it('announces nothing when it opens or closes (the expanded state is on the trigger)', () => {
    expectNoAnnouncement(
      <Collapsible trigger="x" isOpen onOpenChange={jest.fn()} />,
      <Collapsible trigger="x" isOpen={false} onOpenChange={jest.fn()} />,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    // Both themes' `large` step has the same leading (the phone type ramp), so lineHeight may agree.
    expectTwoThemes(
      <Collapsible id="x" trigger="Shipping" />,
      root => [findByText(root, 'Shipping')],
      {allowEqual: ['lineHeight']},
    );
  });

  it('web parity: the trigger is large semibold words; content starts space.s1 under it', () => {
    const {tree, a} = render(
      <Collapsible id="x" trigger="Shipping" isOpen onOpenChange={jest.fn()}>
        body
      </Collapsible>,
    );
    expect(flattenedStyle(findByText(tree.root, 'Shipping'))).toMatchObject({
      fontSize: a.tokens.font.large.size,
      fontWeight: a.fonts.resolve(
        a.tokens.font.family.body,
        a.tokens.font.weight.semibold,
      ).fontWeight,
    });
    const region = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).paddingTop === a.tokens.space.s1,
    );
    expect(region.length).toBeGreaterThan(0);
    expectRendersWithoutProvider(<Collapsible id="x" trigger="Shipping" />);
  });
});
