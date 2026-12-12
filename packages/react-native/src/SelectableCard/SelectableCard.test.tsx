// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SelectableCard. These tests check what the view tree sets (surface, ring, press semantics, accessibility
 * properties), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, press} from '../../test/tree';
import {
  expectBaseProps,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {CheckIndicator} from '../Indicator/CheckIndicator';
import {targetAuditRegistry} from '../internal/a11y';
import {SelectableCard} from './SelectableCard';
import {SELECTABLE_CARD_CONTRACT} from './SelectableCard.contract';
import {examples} from './SelectableCard.examples';

const noop = () => undefined;

describe('SelectableCard', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: controlled pair required; defaults from the doc; size props web-only', () => {
    const core = SELECTABLE_CARD_CONTRACT.core;
    expect([
      core.isSelected?.required,
      core.onChange?.required,
      core.isDisabled?.default,
      core.padding?.default,
      core.variant?.default,
      core.elevation?.default,
    ]).toEqual([true, true, false, 4, 'default', 'none']);
    expect(SELECTABLE_CARD_CONTRACT.webOnly).toEqual([
      'width',
      'height',
      'maxWidth',
      'xstyle',
    ]);
  });

  it('press reports the next state and never changes it on its own; disabled reports nothing', () => {
    const onChange = jest.fn();
    const {host, tree} = render(
      <SelectableCard
        id="x"
        label="Pro"
        isSelected={false}
        onChange={onChange}
      />,
    );
    press(host());
    press(host());
    expect(onChange.mock.calls).toEqual([[true], [true]]);
    expect(tree.root.findByType(CheckIndicator).props.state).toBe('unchecked');
    press(
      render(
        <SelectableCard id="x" label="Pro" isSelected onChange={onChange} />,
      ).host(),
    );
    expect(onChange).toHaveBeenLastCalledWith(false);
    onChange.mockClear();
    press(
      render(
        <SelectableCard
          id="x"
          label="Pro"
          isSelected
          onChange={onChange}
          isDisabled
        />,
      ).host(),
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it('selected: accent ring composed over the elevation shadow, and the check in the corner', () => {
    const {style, a, tree} = render(
      <SelectableCard
        id="x"
        label="Pro"
        isSelected
        onChange={noop}
        elevation="low"
      />,
    );
    const shadow = style().boxShadow as ReadonlyArray<Record<string, unknown>>;
    expect(shadow.slice(0, a.tokens.shadow.low.length)).toEqual(
      a.tokens.shadow.low,
    );
    expect(shadow[shadow.length - 1]).toEqual({
      offsetX: 0,
      offsetY: 0,
      blurRadius: 0,
      spreadDistance: a.tokens.size.borderWidth * 2,
      color: a.tokens.color.accent,
      inset: true,
    });
    expect(tree.root.findByType(CheckIndicator).props).toMatchObject({
      state: 'checked',
      isDisabled: false,
    });
    const unselected = render(
      <SelectableCard
        id="x"
        label="Pro"
        isSelected={false}
        onChange={noop}
        elevation="low"
      />,
    );
    expect(unselected.style().boxShadow).toEqual(a.tokens.shadow.low);
  });

  it('a named variant rings in its own border token', () => {
    const {style, a} = render(
      <SelectableCard
        id="x"
        label="Pro"
        isSelected
        onChange={noop}
        variant="orange"
      />,
    );
    expect(style().backgroundColor).toBe(a.tokens.color.backgroundOrange);
    expect(
      (style().boxShadow as ReadonlyArray<{color: string}>)[0]!.color,
    ).toBe(a.tokens.color.borderOrange);
  });

  it('accessibility: one checkbox element named by label with checked and disabled state; the check is decorative', () => {
    const {tree, host} = render(
      <SelectableCard id="x" label="Pro plan" isSelected onChange={noop} />,
    );
    expectAccessible(host(), {
      role: 'checkbox',
      label: 'Pro plan',
      state: {checked: true, disabled: false},
      accessible: true,
    });
    expectSingleFocusable(tree.root);
    expectAccessible(
      render(
        <SelectableCard
          id="x"
          label="Pro plan"
          isSelected={false}
          onChange={noop}
          isDisabled
        />,
      ).host(),
      {state: {checked: false, disabled: true}},
    );
  });

  it('hit floor and audit: registers one press target', () => {
    const before = targetAuditRegistry.size();
    const {tree} = render(
      <SelectableCard id="x" label="Pro" isSelected onChange={noop} />,
    );
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
  });

  it('base props: id → testID + nativeID on the press target; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => (
      <SelectableCard label="Pro" isSelected onChange={noop} {...base}>
        {child}
      </SelectableCard>
    ));
  });

  it('announces nothing when the state changes (the checked state is on the element)', () => {
    expectNoAnnouncement(
      <SelectableCard label="Pro" isSelected={false} onChange={noop} />,
      <SelectableCard label="Pro" isSelected onChange={noop} />,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <SelectableCard id="x" label="Pro" isSelected onChange={noop} />,
      root => [findByTestID(root, 'x')],
    );
    expectRendersWithoutProvider(
      <SelectableCard id="x" label="Pro" isSelected onChange={noop} />,
    );
  });
});
