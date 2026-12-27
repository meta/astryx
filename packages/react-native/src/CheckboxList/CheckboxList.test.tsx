// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CheckboxList. These tests check what the view tree sets (items' checked states, the values reported, the group's
 * words as text elements, announcement calls), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import {Divider} from '../Divider/Divider';
import {Item} from '../Item/Item';
import {resetSlotWarnings} from '../internal/composition';
import {FormInteractionContext} from '../internal/interaction';
import {CheckboxList, type CheckboxListProps} from './CheckboxList';
import {CHECKBOX_LIST_CONTRACT} from './CheckboxList.contract';
import {examples} from './CheckboxList.examples';
import {CheckboxListItem} from './CheckboxListItem';

function List(props: Partial<CheckboxListProps>): React.JSX.Element {
  return (
    <CheckboxList id="l" label="Channels" {...props}>
      <CheckboxListItem id="email" value="email" label="Email" />
      <CheckboxListItem id="sms" value="sms" label="Text messages" />
    </CheckboxList>
  );
}

function pressableOf(root: ReactTestInstance, id: string): ReactTestInstance {
  return root.find(
    node =>
      typeof node.type !== 'string' &&
      node.props.testID === id &&
      typeof node.props.onPress === 'function',
  );
}

describe('CheckboxList', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: balanced density, no dividers by default; base props on the field column', () => {
    expect(CHECKBOX_LIST_CONTRACT.core.density?.default).toBe('balanced');
    expect(CHECKBOX_LIST_CONTRACT.core.hasDividers?.default).toBe(false);
    expect(CHECKBOX_LIST_CONTRACT.baseTarget).toBe('root');
    expect(CHECKBOX_LIST_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['changeAction', 'width']),
    );
  });

  it('collection mode: items read the value array; checking adds, unchecking removes; the form is marked interacted', () => {
    const onChange = jest.fn();
    const markInteracted = jest.fn();
    const tree = renderWithTheme(
      <FormInteractionContext.Provider value={{markInteracted}}>
        <List value={['email']} onChange={onChange} />
      </FormInteractionContext.Provider>,
    );
    expect(
      findByTestID(tree.root, 'email').props.accessibilityState,
    ).toMatchObject({checked: true});
    expect(
      findByTestID(tree.root, 'sms').props.accessibilityState,
    ).toMatchObject({checked: false});
    press(findByTestID(tree.root, 'sms'));
    expect(onChange).toHaveBeenLastCalledWith(['email', 'sms']);
    press(findByTestID(tree.root, 'email'));
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(markInteracted).toHaveBeenCalledTimes(2);
  });

  it('density reaches every item row; dividers sit between items only', () => {
    const tree = renderWithTheme(
      <List
        value={[]}
        onChange={() => undefined}
        density="compact"
        hasDividers
      />,
    );
    expect(
      tree.root.findAllByType(Item).map(item => item.props.density),
    ).toEqual(['compact', 'compact']);
    expect(tree.root.findAllByType(Divider)).toHaveLength(1);
    expect(
      renderWithTheme(
        <List value={[]} onChange={() => undefined} />,
      ).root.findAllByType(Divider),
    ).toHaveLength(0);
  });

  it('isDisabled disables every item; the reason is each item’s hint and keeps them enabled for the long press; read-only blocks', () => {
    const onChange = jest.fn();
    const disabled = renderWithTheme(
      <List value={[]} onChange={onChange} isDisabled />,
    );
    expect(pressableOf(disabled.root, 'email').props.disabled).toBe(true);
    const reasoned = renderWithTheme(
      <List
        value={[]}
        onChange={onChange}
        isDisabled
        disabledMessage="Paused"
      />,
    );
    const item = pressableOf(reasoned.root, 'email');
    expect(item.props.disabled).toBeUndefined();
    expect(item.props.accessibilityHint).toBe('Paused');
    expect(item.props.accessibilityState).toMatchObject({disabled: true});
    act(() => item.props.onPress());
    const readOnly = renderWithTheme(
      <List value={['email']} onChange={onChange} isReadOnly />,
    );
    act(() => pressableOf(readOnly.root, 'sms').props.onPress());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('accessibility: the column is not an element; the label and description are text read before the item checkboxes', () => {
    const tree = renderWithTheme(
      <List value={[]} onChange={() => undefined} description="Pick any" />,
    );
    const column = findByTestID(tree.root, 'l');
    expect(column.props.accessible).toBeUndefined();
    expect(
      findByText(tree.root, 'Channels').props.accessibilityElementsHidden,
    ).toBeUndefined();
    expect(findByText(tree.root, 'Pick any')).toBeTruthy();
    expect(findAllByRole(tree.root, 'checkbox')).toHaveLength(2);
    expect(
      focusableNodes(tree.root).filter(
        node => node.props.accessibilityRole === 'checkbox',
      ),
    ).toHaveLength(2);
    const hidden = renderWithTheme(
      <List value={[]} onChange={() => undefined} isLabelHidden />,
    );
    expect(findByText(hidden.root, 'Channels')).toBeTruthy();
    expectAccessible(findByTestID(hidden.root, 'email'), {
      role: 'checkbox',
      label: 'Email',
    });
  });

  it('development: warns once when the slot holds something other than CheckboxListItem', () => {
    resetSlotWarnings();
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    renderWithTheme(
      <CheckboxList label="x">
        <Item label="not an item" />
      </CheckboxList>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('CheckboxListItem');
    warn.mockRestore();
  });

  it('base props: id → testID + nativeID on the column; isHidden hides it', () => {
    expect(
      findByTestID(renderWithTheme(<List />).root, 'l').props.nativeID,
    ).toBe('l');
    const hidden = findByTestID(renderWithTheme(<List isHidden />).root, 'l');
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces a status once when it appears, never at mount', () => {
    const tree = renderWithTheme(
      <List value={[]} onChange={() => undefined} />,
    );
    act(() =>
      tree.update(
        themedElement(
          <List
            value={[]}
            onChange={() => undefined}
            status={{type: 'error', message: 'Pick one'}}
          />,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['Pick one']);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <List value={['email']} onChange={() => undefined} />,
      root => [findByText(root, 'Channels'), findByText(root, 'Email')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<List />);
    });
    expect(queryByTestID(tree!.root, 'l')).toBeTruthy();
  });
});
