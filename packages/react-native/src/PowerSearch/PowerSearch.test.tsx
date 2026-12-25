// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PowerSearch. These tests check what the view tree sets (tokens, rows, the editor, names, states, announcement calls)
 * and what onChange receives, not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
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
import {
  ISSUE_CONFIG,
  LOCKED_TEAM,
  PRIORITY_NOT_LOW,
  STATUS_OPEN,
  TITLE_CRASH,
  WIDE_CONFIG,
} from './internal/samples';
import {PowerSearch, type PowerSearchProps} from './PowerSearch';
import {POWER_SEARCH_CONTRACT} from './PowerSearch.contract';
import {examples} from './PowerSearch.examples';

const base: PowerSearchProps = {
  id: 'p',
  config: ISSUE_CONFIG,
  filters: [STATUS_OPEN],
  onChange: () => undefined,
  presentation: 'popover',
};
const mounted: ReactTestRenderer[] = [];
function mount(
  props: Partial<PowerSearchProps> = {},
  wrap: (node: React.ReactElement) => React.ReactElement = node => node,
): ReactTestRenderer {
  const tree = renderWithTheme(wrap(<PowerSearch {...base} {...props} />));
  mounted.push(tree);
  return tree;
}
const input = (tree: ReactTestRenderer) => findByTestID(tree.root, 'p');
const focus = (tree: ReactTestRenderer) =>
  act(() => input(tree).props.onFocus({nativeEvent: {}}));
const tokenButton = (tree: ReactTestRenderer, index: number) =>
  findAllByRole(findByTestID(tree.root, `p-token-${index}`), 'button')[0]!;

describe('PowerSearch', () => {
  afterEach(() => {
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: doc defaults; base on the query input; portable config and filter records', () => {
    expect(POWER_SEARCH_CONTRACT.baseTarget).toBe('control');
    expect(POWER_SEARCH_CONTRACT.core.label?.default).toBe('Search');
    expect(POWER_SEARCH_CONTRACT.core.isLabelHidden?.default).toBe(true);
    expect(POWER_SEARCH_CONTRACT.core.hasClear?.default).toBe(true);
    expect(POWER_SEARCH_CONTRACT.core.maxTokenLength?.default).toBe(40);
    expect(POWER_SEARCH_CONTRACT.typeOverrides).toEqual(['resultCount']);
    expect(POWER_SEARCH_CONTRACT.webOnly).toEqual([
      'handleRef',
      'onFocus',
      'onBlur',
      'xstyle',
    ]);
  });

  it('focusing lists every field; typing filters them and announces the count; a field opens the editor and saving adds a filter', () => {
    const onChange = jest.fn();
    const markInteracted = jest.fn();
    const tree = mount({onChange}, node => (
      <FormInteractionContext.Provider value={{markInteracted}}>
        {node}
      </FormInteractionContext.Provider>
    ));
    focus(tree);
    expect(queryByTestID(tree.root, 'p-field-option-status')).not.toBeNull();
    expect(queryByTestID(tree.root, 'p-field-option-priority')).not.toBeNull();
    changeText(input(tree), 'pri');
    expect(queryByTestID(tree.root, 'p-field-option-status')).toBeNull();
    expect(fakeAccessibilityInfo.announcements).toEqual(['1 result']);
    press(findByTestID(tree.root, 'p-field-option-priority'));
    expect(findByText(tree.root, 'Priority').props.accessibilityRole).toBe(
      'header',
    );
    press(findByTestID(tree.root, 'p-editor-value-option-high'));
    press(findByTestID(tree.root, 'p-editor-save'));
    expect(onChange).toHaveBeenCalledWith(
      [
        STATUS_OPEN,
        {
          field: 'priority',
          operator: 'is',
          value: {type: 'enum', value: 'high'},
        },
      ],
      'add',
      1,
    );
    expect(markInteracted).toHaveBeenCalled();
    expect(queryByTestID(tree.root, 'p-panel')).toBeNull();
    expect(input(tree).props.value).toBe('');
  });

  it('a token press edits that filter (edit, its index); its remove button removes it (remove, its index)', () => {
    const onChange = jest.fn();
    const tree = mount({filters: [STATUS_OPEN, PRIORITY_NOT_LOW], onChange});
    expectAccessible(tokenButton(tree, 1), {
      role: 'button',
      label: 'Priority: is not, Low',
    });
    press(tokenButton(tree, 1));
    press(findByTestID(tree.root, 'p-editor-value-option-medium'));
    press(findByTestID(tree.root, 'p-editor-save'));
    expect(onChange).toHaveBeenLastCalledWith(
      [
        STATUS_OPEN,
        {
          field: 'priority',
          operator: 'is_not',
          value: {type: 'enum', value: 'medium'},
        },
      ],
      'edit',
      1,
    );
    const remove = findAllByRole(
      findByTestID(tree.root, 'p-token-0'),
      'button',
    )[1]!;
    expectAccessible(remove, {label: 'Remove, Status: is, Open'});
    press(remove);
    expect(onChange).toHaveBeenLastCalledWith([PRIORITY_NOT_LOW], 'remove', 0);
  });

  it('"Clear all" removes every filter and says "All filters removed"; read-only and disabled tokens neither edit nor remove', () => {
    const onChange = jest.fn();
    const tree = mount({filters: [STATUS_OPEN, TITLE_CRASH], onChange});
    const clear = findAllByRole(tree.root, 'button').find(
      node => node.props.accessibilityLabel === 'Clear all',
    );
    press(clear!);
    expect(onChange).toHaveBeenCalledWith([], 'remove', 0);
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'All filters removed',
    ]);
    // A second Clear all is said again (the parent here keeps its filters).
    press(
      findAllByRole(tree.root, 'button').find(
        node => node.props.accessibilityLabel === 'Clear all',
      )!,
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'All filters removed',
      'All filters removed',
    ]);
    const readOnly = mount({id: 'r', isReadOnly: true});
    expect(findAllByRole(readOnly.root, 'button')).toHaveLength(0);
    expect(findByTestID(readOnly.root, 'r').props.editable).toBe(false);
    const disabled = mount({
      id: 'd',
      isDisabled: true,
      disabledMessage: 'Locked',
    });
    expectAccessible(findByTestID(disabled.root, 'd'), {
      state: {disabled: true},
      hint: 'Locked',
    });
  });

  it('core DEC-4: Clear all keeps a read-only filter, reports remove at the first removed index, says "Editable filters removed"; the read-only token neither edits nor removes', () => {
    const onChange = jest.fn();
    const tree = mount({
      id: 'k',
      config: WIDE_CONFIG,
      filters: [LOCKED_TEAM, STATUS_OPEN, TITLE_CRASH],
      onChange,
    });
    expect(
      findAllByRole(findByTestID(tree.root, 'k-token-0'), 'button'),
    ).toHaveLength(0);
    expect(
      findAllByRole(findByTestID(tree.root, 'k-token-1'), 'button').length,
    ).toBeGreaterThan(0);
    press(
      findAllByRole(tree.root, 'button').find(
        node => node.props.accessibilityLabel === 'Clear all',
      )!,
    );
    expect(onChange).toHaveBeenCalledWith([LOCKED_TEAM], 'remove', 1);
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'Editable filters removed',
    ]);
    // Only read-only filters left: no Clear all.
    const locked = mount({
      id: 'l',
      config: WIDE_CONFIG,
      filters: [LOCKED_TEAM],
    });
    expect(
      findAllByRole(locked.root, 'button').find(
        node => node.props.accessibilityLabel === 'Clear all',
      ),
    ).toBeUndefined();
  });

  it('the query input is the field element named by the label (hidden by default); the placeholder shows only without filters', () => {
    const tree = mount();
    expectAccessible(input(tree), {label: 'Search'});
    expect(input(tree).props.placeholder).toBeUndefined();
    expect(
      findByTestID(mount({id: 'e', filters: []}).root, 'e').props.placeholder,
    ).toBe('Search...');
  });

  it('resultCount is drawn and announced when it changes (not at mount)', () => {
    const tree = renderWithTheme(
      <PowerSearch {...base} resultCount="12 issues" />,
    );
    mounted.push(tree);
    expect(findByText(tree.root, '12 issues')).toBeTruthy();
    act(() =>
      tree.update(
        themedElement(<PowerSearch {...base} resultCount="3 issues" />),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['3 issues']);
  });

  it('tokenOverflowBehavior: tokens on one sideways-scrolling line while unfocused; wrapped while focused', () => {
    const tree = mount({
      filters: [STATUS_OPEN, TITLE_CRASH],
      tokenOverflowBehavior: 'unfocusedInline',
    });
    expect(
      tree.root.findAll(node => node.props.horizontal === true).length,
    ).toBeGreaterThan(0);
    focus(tree);
    expect(
      tree.root.findAll(node => node.props.horizontal === true),
    ).toHaveLength(0);
  });

  it('base props: id → testID + nativeID on the query input; isHidden hides it and the field', () => {
    expect(input(mount()).props.nativeID).toBe('p');
    const hidden = mount({id: 'h', isHidden: true});
    expect(flattenedStyle(findByTestID(hidden.root, 'h')).display).toBe('none');
    expect(
      findByTestID(hidden.root, 'h').props.accessibilityElementsHidden,
    ).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<PowerSearch {...base} />, root => [
      findByTestID(root, 'p'),
    ]);
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<PowerSearch {...base} />);
    });
    mounted.push(tree!);
    expect(queryByTestID(tree!.root, 'p')).toBeTruthy();
  });
});
