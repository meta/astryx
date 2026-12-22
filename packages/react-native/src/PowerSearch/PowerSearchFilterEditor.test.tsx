// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PowerSearchFilterEditor. These tests check what the view tree sets (fields, rows, buttons and their states) and what
 * the callbacks receive, not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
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
import {ISSUE_CONFIG, PRIORITY_NOT_LOW, STATUS_OPEN} from './internal/samples';
import {
  PowerSearchFilterEditor,
  type PowerSearchFilterEditorProps,
} from './PowerSearchFilterEditor';
import {POWER_SEARCH_FILTER_EDITOR_CONTRACT} from './PowerSearchFilterEditor.contract';
import {examples} from './PowerSearchFilterEditor.examples';

const base: PowerSearchFilterEditorProps = {
  id: 'e',
  config: ISSUE_CONFIG,
  filter: STATUS_OPEN,
  mode: 'edit',
  onSave: () => undefined,
  onCancel: () => undefined,
};

describe('PowerSearchFilterEditor', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: hand-written; saveButtonLabel defaults to "Apply"; base on the container', () => {
    expect(POWER_SEARCH_FILTER_EDITOR_CONTRACT.baseTarget).toBe('container');
    expect(
      POWER_SEARCH_FILTER_EDITOR_CONTRACT.core.saveButtonLabel?.default,
    ).toBe('Apply');
    expect(POWER_SEARCH_FILTER_EDITOR_CONTRACT.core.mode?.values).toEqual([
      'add',
      'edit',
    ]);
  });

  it('enum value: the field heading, value rows with the current value selected; saving reports the edited filter', () => {
    const onSave = jest.fn();
    const tree = renderWithTheme(
      <PowerSearchFilterEditor {...base} onSave={onSave} />,
    );
    expect(findByText(tree.root, 'Status').props.accessibilityRole).toBe(
      'header',
    );
    expect(findByText(tree.root, 'is')).toBeTruthy();
    expectAccessible(findByTestID(tree.root, 'e-value-option-open'), {
      state: {selected: true},
    });
    press(findByTestID(tree.root, 'e-value-option-closed'));
    press(findByTestID(tree.root, 'e-save'));
    expect(onSave).toHaveBeenCalledWith({
      field: 'status',
      operator: 'is',
      value: {type: 'enum', value: 'closed'},
    });
  });

  it('several operators: operator rows; string value: a text field, save disabled while empty; Cancel calls onCancel', () => {
    const onSave = jest.fn();
    const onCancel = jest.fn();
    const operators = renderWithTheme(
      <PowerSearchFilterEditor
        {...base}
        filter={PRIORITY_NOT_LOW}
        onSave={onSave}
      />,
    );
    expectAccessible(findByTestID(operators.root, 'e-operator-option-is_not'), {
      state: {selected: true},
    });
    press(findByTestID(operators.root, 'e-operator-option-is'));
    press(findByTestID(operators.root, 'e-save'));
    expect(onSave).toHaveBeenCalledWith({
      field: 'priority',
      operator: 'is',
      value: {type: 'enum', value: 'low'},
    });
    const text = renderWithTheme(
      <PowerSearchFilterEditor
        {...base}
        mode="add"
        filter={{
          field: 'title',
          operator: 'contains',
          value: {type: 'string', value: ''},
        }}
        onSave={onSave}
        onCancel={onCancel}
      />,
    );
    expectAccessible(findByTestID(text.root, 'e-save'), {
      state: {disabled: true},
    });
    // Placed by a caller (a docs page, a list), the editor never takes focus on mount: the keyboard rose over another
    // example on the PowerSearchFilterEditor page. Only PowerSearch's own panel focuses an add-mode value field.
    expect(findByTestID(text.root, 'e-value').props.autoFocus).toBeFalsy();
    changeText(findByTestID(text.root, 'e-value'), 'crash');
    press(findByTestID(text.root, 'e-save'));
    expect(onSave).toHaveBeenLastCalledWith({
      field: 'title',
      operator: 'contains',
      value: {type: 'string', value: 'crash'},
    });
    press(findByTestID(text.root, 'e-cancel'));
    expect(onCancel).toHaveBeenCalledWith();
  });

  it('isReadOnly: no save button, rows disabled', () => {
    const tree = renderWithTheme(
      <PowerSearchFilterEditor {...base} isReadOnly />,
    );
    expect(queryByTestID(tree.root, 'e-save')).toBeNull();
    expectAccessible(findByTestID(tree.root, 'e-value-option-closed'), {
      state: {disabled: true},
    });
  });

  it('base props: id → testID + nativeID on the container (not an element); isHidden hides it; announces nothing', () => {
    const tree = renderWithTheme(
      <PowerSearchFilterEditor {...base} isHidden />,
    );
    const root = findByTestID(tree.root, 'e');
    expect(root.props.nativeID).toBe('e');
    expect(root.props.accessible).toBe(false);
    expect(flattenedStyle(root).display).toBe('none');
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<PowerSearchFilterEditor {...base} />, root => [
      findByTestID(root, 'e'),
      findByText(root, 'Status'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<PowerSearchFilterEditor {...base} />);
    });
    expect(queryByTestID(tree!.root, 'e')).toBeTruthy();
  });
});
