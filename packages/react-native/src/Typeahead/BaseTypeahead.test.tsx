// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BaseTypeahead. These tests check what the view tree sets (input props, rows, names, states, announcement calls) and
 * what the callbacks and the search source receive, not what VoiceOver or TalkBack read or what a keyboard shows.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  changeText,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import type {InputHandle} from '../contract/base';
import {FormInteractionContext} from '../internal/interaction';
import {BaseTypeahead, type BaseTypeaheadProps} from './BaseTypeahead';
import {BASE_TYPEAHEAD_CONTRACT} from './BaseTypeahead.contract';
import {examples} from './BaseTypeahead.examples';
import {delayedPeopleSource, PEOPLE, peopleSource} from './internal/samples';

const base: BaseTypeaheadProps = {
  id: 'b',
  searchSource: peopleSource,
  value: null,
  onChange: () => undefined,
};
const mounted: ReactTestRenderer[] = [];
function mount(
  props: Partial<BaseTypeaheadProps> = {},
  wrap: (node: React.ReactElement) => React.ReactElement = node => node,
): ReactTestRenderer {
  const tree = renderWithTheme(wrap(<BaseTypeahead {...base} {...props} />));
  mounted.push(tree);
  return tree;
}
const input = (tree: ReactTestRenderer) => findByTestID(tree.root, 'b');
const focus = (tree: ReactTestRenderer) =>
  act(() => input(tree).props.onFocus({nativeEvent: {}}));
const panel = (tree: ReactTestRenderer) => queryByTestID(tree.root, 'b-panel');
const rowIDs = (tree: ReactTestRenderer) =>
  tree.root
    .findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('b-option-'),
    )
    .map(node => node.props.testID.slice('b-option-'.length));

describe('BaseTypeahead', () => {
  afterEach(() => {
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: doc defaults; base on the control; InputHandle', () => {
    expect(BASE_TYPEAHEAD_CONTRACT.baseTarget).toBe('control');
    expect(BASE_TYPEAHEAD_CONTRACT.core.debounceMs?.default).toBe(150);
    expect(BASE_TYPEAHEAD_CONTRACT.core.minQueryLength?.default).toBe(1);
    expect(BASE_TYPEAHEAD_CONTRACT.core.maxMenuItems?.default).toBe(10);
    expect(BASE_TYPEAHEAD_CONTRACT.core.placeholder?.default).toBe('Search…');
    expect(BASE_TYPEAHEAD_CONTRACT.webOnly).toEqual(
      expect.arrayContaining([
        'renderItem',
        'anchorRef',
        'inputTabIndex',
        'inputId',
        'ariaDescribedBy',
      ]),
    );
  });

  it('searches after debounceMs, reports the query, shows rows with group headings and announces the count', () => {
    const search = jest.fn(peopleSource.search);
    const onChangeQuery = jest.fn();
    const onOpenChange = jest.fn();
    const tree = mount({searchSource: {search}, onChangeQuery, onOpenChange});
    focus(tree);
    changeText(input(tree), 'x');
    changeText(input(tree), 'e');
    expect(onChangeQuery.mock.calls).toEqual([['x'], ['e']]);
    expect(search).not.toHaveBeenCalled();
    expect(panel(tree)).toBeNull();
    act(() => jest.advanceTimersByTime(150));
    expect(search).toHaveBeenCalledTimes(1);
    expect(search.mock.calls[0]?.[0]).toBe('e');
    expect(rowIDs(tree)).toEqual(['ada', 'grace', 'katherine', 'margaret']);
    expect(findByText(tree.root, 'Engineering').props.accessibilityRole).toBe(
      'header',
    );
    expect(findByText(tree.root, 'Research')).toBeTruthy();
    expect(fakeAccessibilityInfo.announcements).toEqual(['4 results']);
    expect(onOpenChange.mock.calls).toEqual([[true]]);
  });

  it('below minQueryLength nothing runs and the panel stays closed; debounceMs 0 searches at once', () => {
    const search = jest.fn(peopleSource.search);
    const tree = mount({
      searchSource: {search},
      minQueryLength: 2,
      debounceMs: 0,
    });
    focus(tree);
    changeText(input(tree), 'a');
    expect(search).not.toHaveBeenCalled();
    expect(panel(tree)).toBeNull();
    changeText(input(tree), 'ad');
    expect(search).toHaveBeenCalledTimes(1);
    expect(rowIDs(tree)).toEqual(['ada']);
  });

  it('a pick reports the item, marks the form, clears the query and closes', () => {
    const onChange = jest.fn();
    const markInteracted = jest.fn();
    const tree = mount({onChange, debounceMs: 0}, node => (
      <FormInteractionContext.Provider value={{markInteracted}}>
        {node}
      </FormInteractionContext.Provider>
    ));
    focus(tree);
    changeText(input(tree), 'grace');
    expectAccessible(findByTestID(tree.root, 'b-option-grace'), {
      role: 'button',
      label: 'Grace Hopper, Compiler pioneer',
    });
    press(findByTestID(tree.root, 'b-option-grace'));
    expect(onChange).toHaveBeenCalledWith(PEOPLE[2]);
    expect(markInteracted).toHaveBeenCalled();
    expect(input(tree).props.value).toBe('');
    expect(panel(tree)).toBeNull();
  });

  it('context.update shows partial rows before the final list; an older answer is discarded', async () => {
    const tree = mount({searchSource: delayedPeopleSource(500), debounceMs: 0});
    focus(tree);
    changeText(input(tree), 'a');
    expect(rowIDs(tree)).toEqual(['ada']);
    expectAccessible(input(tree), {state: {busy: true}});
    changeText(input(tree), 'gr');
    await act(async () => {
      jest.advanceTimersByTime(500);
      await Promise.resolve();
    });
    expect(rowIDs(tree)).toEqual(['grace']);
    expectAccessible(input(tree), {state: {busy: false}});
  });

  it('hasEntriesOnFocus shows bootstrap results on focus', () => {
    const tree = mount({hasEntriesOnFocus: true});
    focus(tree);
    expect(rowIDs(tree)).toEqual(['ada', 'alan', 'grace']);
  });

  it('maxMenuItems caps the rows; no match draws and announces emptySearchText', () => {
    const capped = mount({debounceMs: 0, maxMenuItems: 1});
    focus(capped);
    changeText(input(capped), 'a');
    expect(rowIDs(capped)).toEqual(['ada']);
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
    fakeAccessibilityInfo.reset();
    const empty = mount({debounceMs: 0, emptySearchText: 'Nobody'});
    focus(empty);
    changeText(input(empty), 'zz');
    expect(findByText(empty.root, 'Nobody')).toBeTruthy();
    expect(fakeAccessibilityInfo.announcements).toEqual(['Nobody']);
  });

  it('disabled and focusable-disabled: no entry, no panel, announced disabled; focusable-disabled stays an element', () => {
    const disabled = mount({isDisabled: true, debounceMs: 0});
    expect(input(disabled).props.editable).toBe(false);
    expectAccessible(input(disabled), {state: {disabled: true}});
    const focusable = mount({
      id: 'f',
      isFocusableDisabled: true,
      hasEntriesOnFocus: true,
    });
    const node = findByTestID(focusable.root, 'f');
    expect(node.props.editable).toBe(false);
    expect(node.props.accessible).toBe(true);
    act(() => node.props.onFocus({nativeEvent: {}}));
    expect(queryByTestID(focusable.root, 'f-panel')).toBeNull();
  });

  it('ref: the InputHandle only; ariaLabelledBy names the input through aria-labelledby', () => {
    const ref = React.createRef<InputHandle>();
    const tree = mount({ariaLabelledBy: 'people-label'});
    expect(input(tree).props['aria-labelledby']).toBe('people-label');
    mount({id: 'r'}, () => <BaseTypeahead {...base} id="r" ref={ref} />);
    expect(Object.keys(ref.current!).sort()).toEqual([
      'blur',
      'focus',
      'isFocused',
    ]);
  });

  it('base props: id → testID + nativeID on the RN TextInput; isHidden hides it', () => {
    expect(input(mount()).props.nativeID).toBe('b');
    const hidden = mount({id: 'h', isHidden: true});
    expect(flattenedStyle(findByTestID(hidden.root, 'h')).display).toBe('none');
    expect(
      findByTestID(hidden.root, 'h').props.accessibilityElementsHidden,
    ).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<BaseTypeahead {...base} />, root => [
      findByTestID(root, 'b'),
    ]);
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<BaseTypeahead {...base} />);
    });
    mounted.push(tree!);
    expect(queryByTestID(tree!.root, 'b')).toBeTruthy();
  });
});
