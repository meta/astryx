// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MultiSelector. These tests check what the view tree sets (roles, names, values, states, styles, announcement and
 * focus calls) and what the callbacks receive, not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  changeText,
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import {FormInteractionContext} from '../internal/interaction';
import {MultiSelector, type MultiSelectorProps} from './MultiSelector';
import {MULTI_SELECTOR_CONTRACT} from './MultiSelector.contract';
import {examples} from './MultiSelector.examples';

const FRUIT = [
  {value: 'apple', label: 'Apple'},
  {value: 'orange', label: 'Orange'},
  {value: 'banana', label: 'Banana'},
  {value: 'kiwi', label: 'Kiwi', disabled: true},
];
const base: MultiSelectorProps = {
  id: 'm',
  label: 'Fruit',
  options: FRUIT,
  value: [],
  onChange: () => undefined,
};

const mounted: ReactTestRenderer[] = [];
function mount(
  props: Partial<MultiSelectorProps> = {},
  wrap: (node: React.ReactElement) => React.ReactElement = node => node,
): ReactTestRenderer {
  const tree = renderWithTheme(wrap(<MultiSelector {...base} {...props} />));
  mounted.push(tree);
  return tree;
}
const trigger = (tree: ReactTestRenderer) => findByTestID(tree.root, 'm');
function box(tree: ReactTestRenderer): ReactTestInstance {
  for (let node = trigger(tree).parent; node; node = node.parent) {
    if (
      typeof node.type !== 'string' &&
      'onLongPress' in node.props &&
      'hitSlop' in node.props
    ) {
      return node;
    }
  }
  throw new Error('no control box');
}
const tapBox = (tree: ReactTestRenderer) =>
  act(() => box(tree).props.onPress?.());
const row = (tree: ReactTestRenderer, value: string) =>
  findByTestID(tree.root, `m-option-${value}`);
const panel = (tree: ReactTestRenderer) => queryByTestID(tree.root, 'm-panel');

describe('MultiSelector', () => {
  afterEach(() => {
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: doc defaults; base on the trigger; onChange keeps the change argument', () => {
    expect(MULTI_SELECTOR_CONTRACT.baseTarget).toBe('trigger');
    expect(MULTI_SELECTOR_CONTRACT.core.triggerDisplay?.default).toBe('count');
    expect(MULTI_SELECTOR_CONTRACT.core.maxBadges?.default).toBe(3);
    expect(MULTI_SELECTOR_CONTRACT.core.indicatorPosition?.default).toBe(
      'start',
    );
    expect(MULTI_SELECTOR_CONTRACT.core.presentation?.default).toBe('popover');
    expect(MULTI_SELECTOR_CONTRACT.core.selectAllLabel?.default).toBe(
      'Select all',
    );
    expect(MULTI_SELECTOR_CONTRACT.typeOverrides).toEqual([
      'options',
      'onChange',
    ]);
  });

  it('rows toggle membership (no change descriptor), mark the form and keep the panel open', () => {
    const onChange = jest.fn();
    const markInteracted = jest.fn();
    const tree = mount({value: ['apple'], onChange}, node => (
      <FormInteractionContext.Provider value={{markInteracted}}>
        {node}
      </FormInteractionContext.Provider>
    ));
    tapBox(tree);
    expectAccessible(row(tree, 'apple'), {
      role: 'checkbox',
      label: 'Apple',
      state: {checked: true},
    });
    expectAccessible(row(tree, 'orange'), {
      role: 'checkbox',
      state: {checked: false},
    });
    expectAccessible(row(tree, 'kiwi'), {state: {disabled: true}});
    press(row(tree, 'orange'));
    expect(onChange).toHaveBeenLastCalledWith(['apple', 'orange'], undefined);
    press(row(tree, 'apple'));
    expect(onChange).toHaveBeenLastCalledWith([], undefined);
    expect(markInteracted).toHaveBeenCalled();
    expect(panel(tree)).not.toBeNull();
  });

  it('the trigger keeps its content basis, so a content-sized box (a centred stage) still shows the value and placeholder', () => {
    for (const value of [[], ['apple', 'orange']]) {
      const tree = mount({value, triggerDisplay: 'labels'});
      const style = flattenedStyle(trigger(tree));
      // A 0 basis collapsed the trigger in a box sized to its content: only the chevron was drawn.
      expect(style.flexBasis).toBe('auto');
      expect(style.flexGrow).toBe(1);
      expect(style.flexShrink).toBe(1);
      expect(style.minWidth).toBe(0);
      expect(
        findByText(trigger(tree), value.length ? 'Apple, Orange' : 'Select...'),
      ).toBeTruthy();
    }
  });

  it('trigger display: count words, joined labels, or badges up to maxBadges then +N; the value words name it', () => {
    const count = mount({value: ['apple', 'orange']});
    expectAccessible(trigger(count), {
      role: 'button',
      label: 'Fruit',
      value: {text: '2 selected'},
    });
    const labels = mount({
      id: 'l',
      value: ['apple', 'orange'],
      triggerDisplay: 'labels',
    });
    expectAccessible(findByTestID(labels.root, 'l'), {
      value: {text: 'Apple, Orange'},
    });
    const badges = mount({
      id: 'b',
      value: ['apple', 'orange', 'banana'],
      triggerDisplay: 'badges',
      maxBadges: 2,
    });
    expect(findByText(badges.root, 'Apple')).toBeTruthy();
    expect(findByText(badges.root, 'Orange')).toBeTruthy();
    expect(findByText(badges.root, '+1').props.accessibilityLabel).toBe(
      '1 more',
    );
    expectAccessible(findByTestID(badges.root, 'b'), {
      value: {text: 'Apple, Orange, Banana'},
    });
    expect(
      findByText(mount({id: 'e', placeholder: 'Any fruit'}).root, 'Any fruit'),
    ).toBeTruthy();
  });

  it('select all: checks every enabled option, mixed when some are picked, unchecks them when all are', () => {
    const onChange = jest.fn();
    const some = mount({value: ['apple'], hasSelectAll: true, onChange});
    tapBox(some);
    const all = findByTestID(some.root, 'm-select-all');
    expectAccessible(all, {
      role: 'checkbox',
      label: 'Select all',
      state: {checked: 'mixed'},
    });
    press(all);
    expect(onChange).toHaveBeenLastCalledWith(
      ['apple', 'orange', 'banana'],
      undefined,
    );
    const every = mount({
      id: 'x',
      value: ['apple', 'orange', 'banana'],
      hasSelectAll: true,
      onChange,
    });
    act(() =>
      findByTestID(every.root, 'x').props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expectAccessible(findByTestID(every.root, 'x-select-all'), {
      state: {checked: true},
    });
    press(findByTestID(every.root, 'x-select-all'));
    expect(onChange).toHaveBeenLastCalledWith([], undefined);
  });

  it('search filters and announces; hasCreate offers a Create row that appends the query with a create descriptor', () => {
    const onChange = jest.fn();
    const tree = mount({
      value: ['apple'],
      hasSearch: true,
      hasCreate: true,
      onChange,
    });
    tapBox(tree);
    changeText(findByTestID(tree.root, 'm-search'), 'ban');
    expect(queryByTestID(tree.root, 'm-option-apple')).toBeNull();
    expect(queryByTestID(tree.root, 'm-create')).not.toBeNull();
    changeText(findByTestID(tree.root, 'm-search'), 'banana');
    expect(queryByTestID(tree.root, 'm-create')).toBeNull();
    changeText(findByTestID(tree.root, 'm-search'), 'Mango');
    expectAccessible(findByTestID(tree.root, 'm-create'), {
      label: 'Create “Mango”',
    });
    press(findByTestID(tree.root, 'm-create'));
    expect(onChange).toHaveBeenLastCalledWith(['apple', 'Mango'], {
      type: 'create',
      query: 'Mango',
    });
    expect(findByTestID(tree.root, 'm-search').props.value).toBe('');
    expect(fakeAccessibilityInfo.announcements).toEqual(['1 result']);
  });

  it('hasCreate without hasSearch warns once in development and offers nothing', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const tree = mount({hasCreate: true});
    tapBox(tree);
    expect(queryByTestID(tree.root, 'm-create')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('hasClear clears to []; disabled and read-only never open; onOpenChange reports opening and closing', () => {
    const onChange = jest.fn();
    const onOpenChange = jest.fn();
    const tree = mount({
      value: ['apple'],
      hasClear: true,
      onChange,
      onOpenChange,
    });
    const clear = findAllByRole(tree.root, 'button').filter(node =>
      String(node.props.accessibilityLabel ?? '').startsWith('Clear'),
    );
    expectAccessible(clear[0]!, {label: 'Clear, Fruit'});
    press(clear[0]!);
    expect(onChange).toHaveBeenLastCalledWith([], undefined);
    tapBox(tree);
    tapBox(tree);
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    const disabled = mount({
      id: 'd',
      isDisabled: true,
      disabledMessage: 'Locked',
    });
    expectAccessible(findByTestID(disabled.root, 'd'), {
      state: {disabled: true},
      hint: 'Locked',
    });
    const readOnly = mount({
      id: 'r',
      isReadOnly: true,
      hasClear: true,
      value: ['apple'],
    });
    expect(
      findAllByRole(readOnly.root, 'button').filter(node =>
        String(node.props.accessibilityLabel ?? '').startsWith('Clear'),
      ),
    ).toHaveLength(0);
  });

  it('isDefaultOpen starts open; presentation bottom-sheet uses a modal sheet', () => {
    expect(panel(mount({isDefaultOpen: true}))).not.toBeNull();
    const sheet = mount({id: 's', presentation: 'bottom-sheet'});
    act(() =>
      findByTestID(sheet.root, 's').props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expect(
      sheet.root.findAll(
        node => node.props.visible === true && 'onRequestClose' in node.props,
      ).length,
    ).toBeGreaterThan(0);
  });

  it('empty options: the empty words are drawn and announced when the panel opens', () => {
    const tree = mount({options: []});
    tapBox(tree);
    expect(findByText(tree.root, 'No options')).toBeTruthy();
    expect(fakeAccessibilityInfo.announcements).toEqual(['No options']);
  });

  it('base props: id → testID + nativeID on the trigger; isHidden hides it', () => {
    expect(trigger(mount()).props.nativeID).toBe('m');
    const hidden = mount({id: 'h', isHidden: true});
    expect(flattenedStyle(findByTestID(hidden.root, 'h')).display).toBe('none');
    expect(
      findByTestID(hidden.root, 'h').props.accessibilityElementsHidden,
    ).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <MultiSelector {...base} value={['apple']} triggerDisplay="labels" />,
      root => [findByText(root, 'Apple')],
    );
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<MultiSelector {...base} />);
    });
    mounted.push(tree!);
    expect(queryByTestID(tree!.root, 'm')).toBeTruthy();
  });
});
