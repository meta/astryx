// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * RadioList. These tests check what the view tree sets (options' checked states, the value reported, the group's words
 * as text elements, the radiogroup role, announcement calls), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes, themeFixtures} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import {RadioIndicator} from '../Indicator/RadioIndicator';
import {Item} from '../Item/Item';
import {resetSlotWarnings} from '../internal/composition';
import {FormInteractionContext} from '../internal/interaction';
import {RadioList, type RadioListProps} from './RadioList';
import {RADIO_LIST_CONTRACT} from './RadioList.contract';
import {examples} from './RadioList.examples';
import {RadioListItem} from './RadioListItem';

const noop = () => undefined;

function List(props: Partial<RadioListProps>): React.JSX.Element {
  return (
    <RadioList id="r" label="Size" value="s" onChange={noop} {...props}>
      <RadioListItem id="s" value="s" label="Small" />
      <RadioListItem id="m" value="m" label="Medium" />
    </RadioList>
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

describe('RadioList', () => {
  it('core tokens: horizontal options add space.s1 between rows whose s2 inline padding makes up core’s s5 gap', () => {
    const tree = renderWithTheme(<List orientation="horizontal" />);
    const group = tree.root.find(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityRole === 'radiogroup',
    );
    expect(flattenedStyle(group).columnGap).toBe(
      themeFixtures.neutral.light.space.s1,
    );
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: vertical, md by default; value and onChange required; base props on the field column', () => {
    expect(RADIO_LIST_CONTRACT.core.orientation?.default).toBe('vertical');
    expect(RADIO_LIST_CONTRACT.core.size?.default).toBe('md');
    expect(RADIO_LIST_CONTRACT.core.value?.required).toBe(true);
    expect(RADIO_LIST_CONTRACT.core.onChange?.required).toBe(true);
    expect(RADIO_LIST_CONTRACT.baseTarget).toBe('root');
  });

  it('the chosen option is checked; choosing another reports its value once; the chosen one again reports nothing', () => {
    const onChange = jest.fn();
    const markInteracted = jest.fn();
    const tree = renderWithTheme(
      <FormInteractionContext.Provider value={{markInteracted}}>
        <List onChange={onChange} />
      </FormInteractionContext.Provider>,
    );
    expect(findByTestID(tree.root, 's').props.accessibilityState).toMatchObject(
      {checked: true},
    );
    expect(findByTestID(tree.root, 'm').props.accessibilityState).toMatchObject(
      {checked: false},
    );
    press(findByTestID(tree.root, 'm'));
    expect(onChange).toHaveBeenCalledWith('m');
    press(findByTestID(tree.root, 's'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(markInteracted).toHaveBeenCalledTimes(1);
  });

  it('orientation lays the options in a column or a wrapping row; size reaches every circle', () => {
    const row = findAllByRole(
      renderWithTheme(<List orientation="horizontal" />).root,
      'radiogroup',
    )[0] as ReactTestInstance;
    expect(flattenedStyle(row)).toMatchObject({
      flexDirection: 'row',
      flexWrap: 'wrap',
    });
    const column = findAllByRole(
      renderWithTheme(<List />).root,
      'radiogroup',
    )[0] as ReactTestInstance;
    expect(flattenedStyle(column).flexDirection).toBeUndefined();
    expect(
      renderWithTheme(<List size="sm" />)
        .root.findAllByType(RadioIndicator)
        .map(circle => circle.props.size),
    ).toEqual(['sm', 'sm']);
  });

  it('isDisabled disables every option; the reason is each option’s hint and keeps it enabled for the long press', () => {
    const onChange = jest.fn();
    expect(
      pressableOf(
        renderWithTheme(<List onChange={onChange} isDisabled />).root,
        'm',
      ).props.disabled,
    ).toBe(true);
    const option = pressableOf(
      renderWithTheme(
        <List onChange={onChange} isDisabled disabledMessage="Shipped" />,
      ).root,
      'm',
    );
    expect(option.props.disabled).toBeUndefined();
    expect(option.props.accessibilityHint).toBe('Shipped');
    expect(option.props.accessibilityState).toMatchObject({disabled: true});
    act(() => option.props.onPress());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('accessibility: the options sit in a radiogroup container that is not an element; label, word and description are text', () => {
    const tree = renderWithTheme(<List isRequired description="Fits most" />);
    const group = findAllByRole(tree.root, 'radiogroup');
    expect(group).toHaveLength(1);
    expect(group[0]?.props.accessible).toBe(false);
    expect(findByText(tree.root, 'Size')).toBeTruthy();
    expect(findByText(tree.root, 'required')).toBeTruthy();
    expect(findByText(tree.root, 'Fits most')).toBeTruthy();
    expectAccessible(findByTestID(tree.root, 'm'), {
      role: 'radio',
      label: 'Medium',
      state: {checked: false},
      accessible: true,
    });
    expect(findAllByRole(tree.root, 'radio')).toHaveLength(2);
  });

  it('development: warns once when the slot holds something other than RadioListItem', () => {
    resetSlotWarnings();
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    renderWithTheme(
      <RadioList label="x" value="a" onChange={noop}>
        <Item label="not an option" />
      </RadioList>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('RadioListItem');
    warn.mockRestore();
  });

  it('base props: id → testID + nativeID on the column; isHidden hides it', () => {
    expect(
      findByTestID(renderWithTheme(<List />).root, 'r').props.nativeID,
    ).toBe('r');
    const hidden = findByTestID(renderWithTheme(<List isHidden />).root, 'r');
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces a status once when it appears, never at mount', () => {
    const tree = renderWithTheme(<List />);
    act(() =>
      tree.update(
        themedElement(
          <List status={{type: 'error', message: 'Pick a size'}} />,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['Pick a size']);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<List />, root => [
      findByText(root, 'Size'),
      findByText(root, 'Small'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<List />);
    });
    expect(queryByTestID(tree!.root, 'r')).toBeTruthy();
  });
});
