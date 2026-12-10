// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Chip. These tests check what the view tree sets (variant shapes and token colours, roles and checked states, press,
 * remove and link wiring), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {View as RNView} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByTestID, findByText, press} from '../../test/tree';
import {targetAuditRegistry} from '../internal/a11y';
import {LinkContext} from '../internal/link';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Chip} from './Chip';
import {CHIP_CONTRACT} from './Chip.contract';
import {examples} from './Chip.examples';
import {selectionFill} from '../internal/selection';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderChip(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 'c'), a: a as Astryx};
}

const SCRIPT_URL = ['javascript', 'alert(1)'].join(':');
const roleNode = (root: ReactTestInstance, role: string) =>
  findAllByRole(root, role)[0] as ReactTestInstance;

describe('Chip', () => {
  it('example audit A1: endContent sits on the label’s centre line, even a part that pins itself to the top (Badge)', () => {
    const tree = renderWithTheme(
      <Chip
        label="Sort"
        endContent={
          <RNView
            testID="end"
            style={{alignSelf: 'flex-start', width: 8, height: 8}}
          />
        }
      />,
    );
    const wrappers = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).alignSelf === 'center' &&
        node.findAll(inner => inner.props.testID === 'end').length > 0,
    );
    expect(wrappers.length).toBeGreaterThan(0);
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: Token’s defaults (md, enabled); assist by default outside a selecting group', () => {
    expect(CHIP_CONTRACT.core.size?.default).toBe('md');
    expect(CHIP_CONTRACT.core.isDisabled?.default).toBe(false);
    const {root, a} = renderChip(
      <Chip id="c" label="Directions" onClick={() => undefined} />,
    );
    expect(flattenedStyle(root)).toMatchObject({
      borderRadius: a.tokens.radius.element,
      borderColor: a.border(),
      minHeight: a.scaled(a.tokens.space.s7),
    });
    expectAccessible(roleNode(root, 'button'), {
      role: 'button',
      label: 'Directions',
    });
  });

  it('filter: a checkbox; pressing reports the new state; selected draws the accent fill and a check', () => {
    const onSelectedChange = jest.fn();
    const {root, a} = renderChip(
      <Chip
        id="c"
        label="Open now"
        variant="filter"
        onSelectedChange={onSelectedChange}
      />,
    );
    const box = roleNode(root, 'checkbox');
    expectAccessible(box, {
      role: 'checkbox',
      label: 'Open now',
      state: {checked: false},
    });
    press(box);
    expect(onSelectedChange).toHaveBeenLastCalledWith(true);
    const on = renderChip(
      <Chip
        id="c"
        label="Open now"
        variant="filter"
        isSelected
        onSelectedChange={onSelectedChange}
      />,
    );
    expect(flattenedStyle(on.root)).toMatchObject({
      backgroundColor: selectionFill(a),
      borderColor: a.tokens.color.accent,
    });
    expectAccessible(roleNode(on.root, 'checkbox'), {state: {checked: true}});
    expect(
      on.root.findAll(node => node.props.icon === 'check').length,
    ).toBeGreaterThan(0);
    press(roleNode(on.root, 'checkbox'));
    expect(onSelectedChange).toHaveBeenLastCalledWith(false);
  });

  it('suggestion and input are tonal (backgroundMuted); input with no onClick is text plus a remove button', () => {
    const onRemove = jest.fn();
    const {root, a} = renderChip(
      <Chip id="c" label="Ada" variant="input" onRemove={onRemove} />,
    );
    expect(flattenedStyle(root).backgroundColor).toBe(
      a.tokens.color.backgroundMuted,
    );
    const buttons = findAllByRole(root, 'button');
    expect(buttons).toHaveLength(1);
    expectAccessible(buttons[0] as ReactTestInstance, {
      role: 'button',
      label: 'Remove, Ada',
    });
    press(buttons[0] as ReactTestInstance);
    expect(onRemove).toHaveBeenCalledWith();
    expect(
      flattenedStyle(
        renderChip(
          <Chip
            id="c"
            label="Hi"
            variant="suggestion"
            onClick={() => undefined}
          />,
        ).root,
      ).backgroundColor,
    ).toBe(a.tokens.color.backgroundMuted);
  });

  it('href: a link opened after onClick; a rejected href is inert', () => {
    const order: string[] = [];
    const openURL = jest.fn((href: string) => {
      order.push(`open ${href}`);
    });
    const {root} = renderChip(
      <LinkContext.Provider value={{openURL}}>
        <Chip
          id="c"
          label="Website"
          href="https://example.com"
          onClick={() => order.push('click')}
        />
      </LinkContext.Provider>,
    );
    press(roleNode(root, 'link'));
    expect(order).toEqual(['click', 'open https://example.com']);
    const bad = renderChip(<Chip id="c" label="Bad" href={SCRIPT_URL} />);
    expect(findAllByRole(bad.root, 'link')).toHaveLength(0);
  });

  it('disabled: textDisabled words, no opacity, no presses', () => {
    const onSelectedChange = jest.fn();
    const onRemove = jest.fn();
    const {root, a} = renderChip(
      <Chip
        id="c"
        label="x"
        variant="filter"
        isDisabled
        onSelectedChange={onSelectedChange}
        onRemove={onRemove}
      />,
    );
    expect(flattenedStyle(findByText(root, 'x')).color).toBe(
      a.tokens.color.textDisabled,
    );
    expect(flattenedStyle(root).opacity).toBeUndefined();
    press(roleNode(root, 'checkbox'));
    for (const button of findAllByRole(root, 'button')) press(button);
    expect(onSelectedChange).not.toHaveBeenCalled();
    expect(onRemove).not.toHaveBeenCalled();
  });

  it('sizes from tokens; description is the hint; press targets registered', () => {
    const before = targetAuditRegistry.size();
    const {root, a} = renderChip(
      <Chip
        id="c"
        label="x"
        size="lg"
        description="Opens sort"
        onClick={() => undefined}
        onRemove={() => undefined}
      />,
    );
    expect(flattenedStyle(root).minHeight).toBe(a.scaled(a.tokens.space.s8));
    expect(
      flattenedStyle(renderChip(<Chip id="c" label="x" size="sm" />).root)
        .minHeight,
    ).toBe(a.scaled(a.tokens.space.s6));
    expectAccessible(findAllByRole(root, 'button')[0] as ReactTestInstance, {
      hint: 'Opens sort',
    });
    expect(targetAuditRegistry.size()).toBeGreaterThanOrEqual(before + 2);
  });

  it('base props: id → testID/nativeID; isHidden hides it', () => {
    expect(renderChip(<Chip id="c" label="x" />).root.props.nativeID).toBe('c');
    expect(
      flattenedStyle(renderChip(<Chip id="c" label="x" isHidden />).root)
        .display,
    ).toBe('none');
  });

  it('two themes: shape and words read the theme', () => {
    expectTwoThemes(
      <Chip id="c" label="x" variant="filter" isSelected />,
      root => [
        findByTestID(root, 'c'),
        findByText(findByTestID(root, 'c'), 'x'),
      ],
    );
  });
});
