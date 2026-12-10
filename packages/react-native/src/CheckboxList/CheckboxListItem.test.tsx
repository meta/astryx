// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CheckboxListItem. These tests check what the view tree sets (role, name, hint, checked state, Item layout props,
 * press handling), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes, themeFixtures} from '../../test/themes';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {CheckboxIndicator} from '../Indicator/CheckboxIndicator';
import {Item} from '../Item/Item';
import {targetAuditRegistry} from '../internal/a11y';
import {Spinner} from '../Spinner/Spinner';
import {CheckboxList} from './CheckboxList';
import {CheckboxListItem} from './CheckboxListItem';
import {CHECKBOX_LIST_ITEM_CONTRACT} from './CheckboxListItem.contract';
import {examples} from './CheckboxListItem.examples';
import {selectionFill} from '../internal/selection';

function pressableOf(root: ReactTestInstance, id: string): ReactTestInstance {
  return root.find(
    node =>
      typeof node.type !== 'string' &&
      node.props.testID === id &&
      typeof node.props.onPress === 'function',
  );
}

describe('CheckboxListItem', () => {
  it('core tokens: a checked row has the selection fill (accentMuted, or the pressed overlay where that is the page or surface) unless disabled or read-only; a compact list uses the sm box', () => {
    const rowFill = (node: React.ReactElement) =>
      flattenedStyle(pressableOf(renderWithTheme(node).root, 'i'))
        .backgroundColor;
    expect(
      rowFill(
        <CheckboxListItem
          id="i"
          label="Email"
          isChecked
          onCheck={() => undefined}
        />,
      ),
    ).toBe(selectionFill({tokens: themeFixtures.neutral.light}));
    expect(
      rowFill(
        <CheckboxListItem
          id="i"
          label="Email"
          isChecked={false}
          onCheck={() => undefined}
        />,
      ),
    ).toBeUndefined();
    expect(
      rowFill(
        <CheckboxListItem
          id="i"
          label="Email"
          isChecked
          isDisabled
          onCheck={() => undefined}
        />,
      ),
    ).toBeUndefined();
    const compact = renderWithTheme(
      <CheckboxList
        label="Alerts"
        value={['e']}
        onChange={() => undefined}
        density="compact">
        <CheckboxListItem id="i" label="Email" value="e" />
      </CheckboxList>,
    );
    expect(compact.root.findByType(CheckboxIndicator).props.size).toBe('sm');
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: centre alignment by default; the tri-state isChecked kept whole; aria-label web-only', () => {
    expect(CHECKBOX_LIST_ITEM_CONTRACT.core.align?.default).toBe('center');
    expect(CHECKBOX_LIST_ITEM_CONTRACT.typeOverrides).toEqual(['isChecked']);
    expect(CHECKBOX_LIST_ITEM_CONTRACT.webOnly).toEqual(['aria-label']);
  });

  it('standalone mode: isChecked draws the box, a press reports the next state through onCheck (also outside a list)', () => {
    const onCheck = jest.fn();
    const tree = renderWithTheme(
      <CheckboxListItem
        id="i"
        label="All"
        isChecked="indeterminate"
        onCheck={onCheck}
      />,
    );
    expect(tree.root.findByType(CheckboxIndicator).props.state).toBe(
      'indeterminate',
    );
    press(findByTestID(tree.root, 'i'));
    expect(onCheck).toHaveBeenLastCalledWith(true);
    const inList = renderWithTheme(
      <CheckboxList label="x">
        <CheckboxListItem id="i" label="All" isChecked onCheck={onCheck} />
      </CheckboxList>,
    );
    press(findByTestID(inList.root, 'i'));
    expect(onCheck).toHaveBeenLastCalledWith(false);
  });

  it('collection mode: the list value wins over isChecked, the list onChange gets the change, onCheck is not called', () => {
    const onCheck = jest.fn();
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <CheckboxList label="x" value={[]} onChange={onChange}>
        <CheckboxListItem
          id="i"
          label="A"
          value="a"
          isChecked
          onCheck={onCheck}
        />
      </CheckboxList>,
    );
    expect(findByTestID(tree.root, 'i').props.accessibilityState).toMatchObject(
      {checked: false},
    );
    press(findByTestID(tree.root, 'i'));
    expect(onChange).toHaveBeenLastCalledWith(['a']);
    expect(onCheck).not.toHaveBeenCalled();
  });

  it('collection mode: an item without a value throws (core)', () => {
    const error = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    expect(() =>
      renderWithTheme(
        <CheckboxList label="x" value={[]} onChange={() => undefined}>
          <CheckboxListItem label="No value" />
        </CheckboxList>,
      ),
    ).toThrow('value is required');
    error.mockRestore();
  });

  it('lays out with B06 Item: box as start content, label, description, end content, align; disabled words', () => {
    const tree = renderWithTheme(
      <CheckboxListItem
        label="Email"
        description="Daily"
        align="first-line"
        endContent={<Spinner />}
        isDisabled
      />,
    );
    const item = tree.root.findByType(Item);
    expect(item.props).toMatchObject({
      label: 'Email',
      description: 'Daily',
      align: 'first-line',
      density: 'balanced',
      isDisabled: true,
    });
    expect(item.props.endContent).toBeTruthy();
    expect(tree.root.findByType(CheckboxIndicator).props).toMatchObject({
      size: 'md',
      isDisabled: true,
    });
  });

  it('isLoading: spinner inside the box, busy, presses blocked; isDisabled blocks', () => {
    const onCheck = jest.fn();
    const loading = renderWithTheme(
      <CheckboxListItem
        id="i"
        label="x"
        isChecked
        onCheck={onCheck}
        isLoading
      />,
    );
    expect(
      loading.root.findByType(CheckboxIndicator).findByType(Spinner).props
        .shade,
    ).toBe('inherit');
    const row = pressableOf(loading.root, 'i');
    expect(row.props.accessibilityState).toMatchObject({busy: true});
    act(() => row.props.onPress());
    const disabled = pressableOf(
      renderWithTheme(
        <CheckboxListItem id="i" label="x" onCheck={onCheck} isDisabled />,
      ).root,
      'i',
    );
    expect(disabled.props.disabled).toBe(true);
    act(() => disabled.props.onPress());
    expect(onCheck).not.toHaveBeenCalled();
  });

  it('accessibility: one checkbox named by the label, hinted by the description; mixed when indeterminate', () => {
    const tree = renderWithTheme(
      <CheckboxListItem
        id="i"
        label="Email"
        description="A summary each morning"
        isChecked="indeterminate"
      />,
    );
    expectAccessible(findByTestID(tree.root, 'i'), {
      role: 'checkbox',
      label: 'Email',
      hint: 'A summary each morning',
      state: {checked: 'mixed', disabled: false},
      accessible: true,
    });
    expectSingleFocusable(tree.root);
  });

  it('hit floor and audit: the row registers one press target', () => {
    const before = targetAuditRegistry.size();
    const tree = renderWithTheme(<CheckboxListItem label="x" />);
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID on the row; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(<CheckboxListItem id="i" label="x" />).root,
        'i',
      ).props.nativeID,
    ).toBe('i');
    const hidden = findByTestID(
      renderWithTheme(<CheckboxListItem id="i" label="x" isHidden />).root,
      'i',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing when checked or unchecked (the checked state is the feedback)', () => {
    const tree = renderWithTheme(
      <CheckboxListItem
        id="i"
        label="x"
        isChecked={false}
        onCheck={() => undefined}
      />,
    );
    press(findByTestID(tree.root, 'i'));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <CheckboxListItem id="i" label="Words" isChecked />,
      root => [
        findByText(root, 'Words'),
        root
          .findByType(CheckboxIndicator)
          .findAll(
            node => typeof node.type === 'string',
          )[0] as ReactTestInstance,
      ],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<CheckboxListItem id="i" label="x" />);
    });
    expect(queryByTestID(tree!.root, 'i')).toBeTruthy();
  });
});
