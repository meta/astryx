// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * RadioListItem. These tests check what the view tree sets (role, name, hint, checked state, Item layout props, press
 * handling), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {Icon} from '../Icon/Icon';
import {RadioIndicator} from '../Indicator/RadioIndicator';
import {Item} from '../Item/Item';
import {targetAuditRegistry} from '../internal/a11y';
import {RadioList} from './RadioList';
import {RadioListItem, type RadioListItemProps} from './RadioListItem';
import {RADIO_LIST_ITEM_CONTRACT} from './RadioListItem.contract';
import {examples} from './RadioListItem.examples';

function inList(
  item: React.ReactElement<RadioListItemProps>,
  value = 'a',
  onChange: (value: string) => void = () => undefined,
) {
  return renderWithTheme(
    <RadioList label="x" value={value} onChange={onChange}>
      {item}
    </RadioList>,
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

describe('RadioListItem', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: centre alignment by default, value required, aria-label web-only', () => {
    expect(RADIO_LIST_ITEM_CONTRACT.core.align?.default).toBe('center');
    expect(RADIO_LIST_ITEM_CONTRACT.core.value?.required).toBe(true);
    expect(RADIO_LIST_ITEM_CONTRACT.webOnly).toEqual(['aria-label']);
  });

  it('checked when the list value is its value; a press selects it through the list', () => {
    const onChange = jest.fn();
    const chosen = inList(<RadioListItem id="i" label="A" value="a" />);
    expect(chosen.root.findByType(RadioIndicator).props.state).toBe('checked');
    const other = inList(
      <RadioListItem id="i" label="B" value="b" />,
      'a',
      onChange,
    );
    expect(other.root.findByType(RadioIndicator).props.state).toBe('unchecked');
    press(findByTestID(other.root, 'i'));
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('lays out with B06 Item: caller start content before the circle, label, description, end content, align', () => {
    const tree = inList(
      <RadioListItem
        label="A"
        value="a"
        description="More"
        align="start"
        startContent={<Icon icon="info" />}
        endContent={<Icon icon="check" />}
        isDisabled
      />,
    );
    const item = tree.root.findByType(Item);
    expect(item.props).toMatchObject({
      label: 'A',
      description: 'More',
      align: 'start',
      isDisabled: true,
    });
    const start = item.props.startContent as React.ReactElement<{
      children: React.ReactNode[];
    }>;
    const parts = React.Children.toArray(
      start.props.children,
    ) as React.ReactElement[];
    expect(parts.map(part => part.type)).toEqual([Icon, RadioIndicator]);
    expect(tree.root.findByType(RadioIndicator).props.isDisabled).toBe(true);
  });

  it('isDisabled blocks the press; outside a RadioList an option is unchosen and inert', () => {
    const onChange = jest.fn();
    const disabled = pressableOf(
      inList(
        <RadioListItem id="i" label="B" value="b" isDisabled />,
        'a',
        onChange,
      ).root,
      'i',
    );
    expect(disabled.props.disabled).toBe(true);
    act(() => disabled.props.onPress());
    expect(onChange).not.toHaveBeenCalled();
    const alone = renderWithTheme(
      <RadioListItem id="i" label="Alone" value="x" />,
    );
    expect(
      findByTestID(alone.root, 'i').props.accessibilityState,
    ).toMatchObject({checked: false});
    act(() => pressableOf(alone.root, 'i').props.onPress());
  });

  it('accessibility: one radio named by the label, hinted by the description', () => {
    const tree = inList(
      <RadioListItem id="i" label="Express" value="a" description="2 days" />,
    );
    expectAccessible(findByTestID(tree.root, 'i'), {
      role: 'radio',
      label: 'Express',
      hint: '2 days',
      state: {checked: true, disabled: false},
      accessible: true,
    });
    expectSingleFocusable(tree.root);
  });

  it('hit floor and audit: the row registers one press target', () => {
    const before = targetAuditRegistry.size();
    const tree = inList(<RadioListItem label="x" value="x" />);
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID on the row; isHidden hides it', () => {
    expect(
      findByTestID(
        inList(<RadioListItem id="i" label="x" value="x" />).root,
        'i',
      ).props.nativeID,
    ).toBe('i');
    const hidden = findByTestID(
      inList(<RadioListItem id="i" label="x" value="x" isHidden />).root,
      'i',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing when chosen (the checked state is the feedback)', () => {
    const tree = inList(<RadioListItem id="i" label="x" value="b" />);
    press(findByTestID(tree.root, 'i'));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <RadioList label="x" value="a" onChange={() => undefined}>
        <RadioListItem label="Words" value="a" />
      </RadioList>,
      root => [
        findByText(root, 'Words'),
        root
          .findByType(RadioIndicator)
          .findAll(
            node => typeof node.type === 'string',
          )[0] as ReactTestInstance,
      ],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<RadioListItem id="i" label="x" value="x" />);
    });
    expect(queryByTestID(tree!.root, 'i')).toBeTruthy();
  });
});
