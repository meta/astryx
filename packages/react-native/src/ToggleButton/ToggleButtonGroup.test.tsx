// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ToggleButtonGroup. These tests check what the view tree sets (members' pressed state, onChange values, the
 * surface, accessibility properties), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible, focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {selectingPlatform} from '../../test/platform';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, press} from '../../test/tree';
import {resetSlotWarnings} from '../internal/composition';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {nextSelection} from './internal/group';
import {ToggleButton} from './ToggleButton';
import {ToggleButtonGroup} from './ToggleButtonGroup';
import {TOGGLE_BUTTON_GROUP_CONTRACT} from './ToggleButtonGroup.contract';
import {examples} from './ToggleButtonGroup.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function group(
  props: Partial<React.ComponentProps<typeof ToggleButtonGroup>> = {},
  onChange = jest.fn(),
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      <ToggleButtonGroup
        id="g"
        label="Alignment"
        value={['start']}
        onChange={onChange}
        {...props}>
        <ToggleButton id="start" label="Start" value="start" />
        <ToggleButton
          id="center"
          label="Center"
          value="center"
          isPressed={false}
          onPressedChange={() => undefined}
        />
        <ToggleButton id="end" label="End" value="end" />
      </ToggleButtonGroup>
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 'g'), onChange, a: a as Astryx};
}

const checked = (tree: renderer.ReactTestRenderer, id: string) =>
  findByTestID(tree.root, id).props.accessibilityState.checked;

describe('ToggleButtonGroup', () => {
  it('large text (AX1 and up): a horizontal row wraps, so a toggle that does not fit starts a new line (no "Descrip…", "Co…")', () => {
    const panelGroup = (
      textScale: number,
      orientation: 'horizontal' | 'vertical' = 'horizontal',
    ) =>
      renderWithTheme(
        <ToggleButtonGroup
          id="g"
          label="Example panel"
          type="single"
          value={['description']}
          onChange={() => undefined}
          orientation={orientation}>
          <ToggleButton label="Description" value="description" />
          <ToggleButton label="Code" value="code" />
        </ToggleButtonGroup>,
        {textScale},
      );
    // The members' row: the host whose children are the two toggles.
    const memberRow = (tree: renderer.ReactTestRenderer) =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).gap !== undefined,
      )[0]!;
    expect(flattenedStyle(memberRow(panelGroup(1))).flexWrap).toBeUndefined();
    expect(flattenedStyle(memberRow(panelGroup(3.1))).flexWrap).toBe('wrap');
    expect(
      flattenedStyle(memberRow(panelGroup(3.1, 'vertical'))).flexWrap,
    ).toBeUndefined();
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: single by default; value/onChange are a required list pair (type override)', () => {
    const core = TOGGLE_BUTTON_GROUP_CONTRACT.core;
    expect(core.type).toMatchObject({
      values: ['single', 'multiple'],
      default: 'single',
    });
    expect(core.value).toMatchObject({kind: 'array', required: true});
    expect(core.onChange).toMatchObject({kind: 'fn', required: true});
    expect(TOGGLE_BUTTON_GROUP_CONTRACT.typeOverrides).toEqual([
      'value',
      'onChange',
    ]);
    expect([
      core.orientation?.default,
      core.size?.default,
      core.isDisabled?.default,
    ]).toEqual(['horizontal', 'md', false]);
  });

  it('nextSelection: single selects one or clears; multiple adds and removes', () => {
    expect(nextSelection('single', ['a'], 'b')).toEqual(['b']);
    expect(nextSelection('single', ['a'], 'a')).toEqual([]);
    expect(nextSelection('multiple', ['a'], 'b')).toEqual(['a', 'b']);
    expect(nextSelection('multiple', ['a', 'b'], 'a')).toEqual(['b']);
  });

  it('members are pressed when their value is selected; the group owns the state (member isPressed ignored)', () => {
    const {tree, onChange} = group();
    expect([
      checked(tree, 'start'),
      checked(tree, 'center'),
      checked(tree, 'end'),
    ]).toEqual([true, false, false]);
    press(findByTestID(tree.root, 'center'));
    expect(onChange).toHaveBeenLastCalledWith(['center']);
    press(findByTestID(tree.root, 'start'));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('multiple: presses add and remove values', () => {
    const {tree, onChange} = group({type: 'multiple', value: ['start', 'end']});
    expect([checked(tree, 'start'), checked(tree, 'end')]).toEqual([
      true,
      true,
    ]);
    press(findByTestID(tree.root, 'center'));
    expect(onChange).toHaveBeenLastCalledWith(['start', 'end', 'center']);
    press(findByTestID(tree.root, 'end'));
    expect(onChange).toHaveBeenLastCalledWith(['start']);
  });

  it('isDisabled disables every member; size and orientation reach them', () => {
    const {tree, onChange, a} = group({
      isDisabled: true,
      size: 'sm',
      orientation: 'vertical',
    });
    press(findByTestID(tree.root, 'end'));
    expect(onChange).not.toHaveBeenCalled();
    expectAccessible(findByTestID(tree.root, 'end'), {state: {disabled: true}});
    expect(flattenedStyle(findByTestID(tree.root, 'start')).minHeight).toBe(
      a.scaled(a.tokens.size.elementSm),
    );
    // Core: separate toggles, so a member keeps its own rounded corners.
    expect(
      flattenedStyle(findByTestID(tree.root, 'start')).borderBottomStartRadius,
    ).toBeUndefined();
  });

  it('web parity: a plain row of separate toggles `spacing-1` apart, no surface or seams (core ToggleButtonGroup)', () => {
    const {root, a} = group();
    const row = root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).gap === a.tokens.space.s1,
      {deep: true},
    );
    expect(flattenedStyle(row[0]!)).toMatchObject({
      flexDirection: 'row',
      gap: a.tokens.space.s1,
    });
    expect(
      root.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).overflow === 'hidden' &&
          flattenedStyle(node).borderRadius !== undefined,
        {deep: true},
      ),
    ).toHaveLength(0);
    expect(
      root.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).borderStartColor !== undefined,
        {deep: true},
      ),
    ).toHaveLength(0);
    expect(flattenedStyle(root).borderRadius).toBeUndefined();
  });

  it('warns once in development for a member that is not a ToggleButton', () => {
    resetSlotWarnings();
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    renderWithTheme(
      <ToggleButtonGroup label="x" value={[]} onChange={jest.fn()}>
        <RNText>Stray</RNText>
      </ToggleButtonGroup>,
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('ToggleButtonGroup: the children slot holds'),
    );
    warn.mockRestore();
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(group().root.props.nativeID).toBe('g');
    const hidden = group({isHidden: true}).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility (X5, A2): on iOS the root is a group container named by the label; members stay separate elements after the name', () => {
    const {tree, root} = group();
    expect(root.props).toMatchObject({
      accessible: false,
      role: 'group',
      accessibilityLabel: 'Alignment',
    });
    expect(
      focusableNodes(tree.root).map(
        node => node.props.accessibilityLabel ?? node.props.children,
      ),
    ).toEqual(['Alignment', 'Start', 'Center', 'End']);
    expectAccessible(findByTestID(tree.root, 'start'), {
      role: 'togglebutton',
      label: 'Start',
    });
  });

  it('Android: the root stays an unlabelled container (the leading text names the group)', () => {
    selectingPlatform('android', () => {
      const {tree, root} = group();
      expect(root.props.accessible).toBe(false);
      expect(root.props.accessibilityLabel).toBeUndefined();
      expect(root.props.role).toBeUndefined();
      expect(
        focusableNodes(tree.root).map(
          node => node.props.accessibilityLabel ?? node.props.children,
        ),
      ).toEqual(['Alignment', 'Start', 'Center', 'End']);
      act(() => tree.unmount());
    });
  });

  it('Android: members are buttons with selected (Description/Code segments, chips), never togglebutton', () => {
    selectingPlatform('android', () => {
      const {tree} = group();
      expectAccessible(findByTestID(tree.root, 'start'), {
        role: 'button',
        label: 'Start',
        state: {selected: true},
      });
      expectAccessible(findByTestID(tree.root, 'end'), {
        role: 'button',
        label: 'End',
        state: {selected: false},
        value: {text: 'not selected'},
      });
      expect(
        tree.root.findAll(
          node => node.props.accessibilityRole === 'togglebutton',
        ),
      ).toHaveLength(0);
      act(() => tree.unmount());
    });
  });

  it('announces nothing when the selection changes', () => {
    const element = (value: string[]) => (
      <ToggleButtonGroup label="x" value={value} onChange={jest.fn()}>
        <ToggleButton label="A" value="a" />
      </ToggleButtonGroup>
    );
    const tree = renderWithTheme(element([]));
    act(() => tree.update(themedElement(element(['a']))));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ToggleButtonGroup label="x" value={['a']} onChange={jest.fn()}>
        <ToggleButton id="a" label="A" value="a" />
        <ToggleButton label="B" value="b" />
      </ToggleButtonGroup>,
      root => [findByTestID(root, 'a')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <ToggleButtonGroup id="g" label="x" value={[]} onChange={jest.fn()}>
          <ToggleButton label="A" value="a" />
        </ToggleButtonGroup>,
      );
    });
    expect(findByTestID(tree!.root, 'g')).toBeTruthy();
  });
});
