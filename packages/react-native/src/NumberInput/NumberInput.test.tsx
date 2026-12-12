// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * NumberInput. These tests check what the view tree sets (RN TextInput props, commit and step rules, accessibility
 * value and actions, announcement calls), not what VoiceOver or TalkBack read or what a keyboard shows.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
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
  findByTestID,
  findByText,
  queryByTestID,
} from '../../test/tree';
import type {InputHandle} from '../contract/base';
import {FormInteractionContext} from '../internal/interaction';
import {constrain, parseLocaleNumber, stepValue} from './internal/number';
import {NumberInput} from './NumberInput';
import {NUMBER_INPUT_CONTRACT} from './NumberInput.contract';
import {examples} from './NumberInput.examples';

function renderNumber(node: React.ReactElement) {
  const tree = renderWithTheme(node);
  return {tree, input: () => findByTestID(tree.root, 'n')};
}

const focus = (input: ReactTestInstance) =>
  act(() => input.props.onFocus({nativeEvent: {}}));
const blur = (input: ReactTestInstance) =>
  act(() => input.props.onBlur({nativeEvent: {}}));
const action = (input: ReactTestInstance, actionName: string) =>
  act(() => input.props.onAccessibilityAction({nativeEvent: {actionName}}));

describe('NumberInput', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: step 1, md, attached by default; base props on the control; clear/steppers/wheel web-only', () => {
    expect(NUMBER_INPUT_CONTRACT.core.step?.default).toBe(1);
    expect(NUMBER_INPUT_CONTRACT.core.size?.default).toBe('md');
    expect(NUMBER_INPUT_CONTRACT.core.onChange?.required).toBe(true);
    expect(NUMBER_INPUT_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['hasClear', 'isWheelEnabled', 'formatValue']),
    );
    expect(NUMBER_INPUT_CONTRACT.divergesFromUpstream).toEqual([
      'startIcon',
      'labelIcon',
      'hasNumberSteppers',
      'width',
    ]);
  });

  it('commit rules: locale parsing, clamping to min/max, integer rounding, steps keep precision', () => {
    expect(parseLocaleNumber('1,234,234,234', 'en-US')).toBe(1234234234);
    expect(parseLocaleNumber('1.234,5', 'de-DE')).toBe(1234.5);
    expect(parseLocaleNumber('abc', 'en-US')).toBeNull();
    expect(parseLocaleNumber('', 'en-US')).toBeNull();
    expect(constrain(150, {min: 0, max: 100, isIntegerOnly: false})).toBe(100);
    expect(constrain(-3, {min: 0, isIntegerOnly: false})).toBe(0);
    expect(constrain(2.6, {isIntegerOnly: true})).toBe(3);
    expect(stepValue(0.1, 0.2, 1, {isIntegerOnly: false})).toBe(0.3);
    expect(stepValue(99, 1, 1, {max: 99, isIntegerOnly: false})).toBe(99);
  });

  it('typing is never intercepted; a valid entry commits on blur (clamped), an invalid one reverts', () => {
    const onChange = jest.fn();
    const markInteracted = jest.fn();
    const {input} = renderNumber(
      <FormInteractionContext.Provider value={{markInteracted}}>
        <NumberInput
          id="n"
          label="Qty"
          value={5}
          onChange={onChange}
          min={1}
          max={10}
        />
      </FormInteractionContext.Provider>,
    );
    focus(input());
    expect(input().props.value).toBe('5');
    changeText(input(), '12abc');
    expect(input().props.value).toBe('12abc');
    expect(onChange).not.toHaveBeenCalled();
    blur(input());
    expect(onChange).not.toHaveBeenCalled();
    expect(input().props.value).toBe('5');
    focus(input());
    changeText(input(), '42');
    blur(input());
    expect(onChange).toHaveBeenCalledWith(10);
    expect(markInteracted).toHaveBeenCalled();
  });

  it('Enter commits and calls onEnter', () => {
    const onChange = jest.fn();
    const onEnter = jest.fn();
    const {input} = renderNumber(
      <NumberInput
        id="n"
        label="Qty"
        value={1}
        onChange={onChange}
        onEnter={onEnter}
        isIntegerOnly
      />,
    );
    focus(input());
    changeText(input(), '3.7');
    act(() => input().props.onSubmitEditing({nativeEvent: {text: '3.7'}}));
    expect(onChange).toHaveBeenCalledWith(4);
    expect(onEnter).toHaveBeenCalledWith();
  });

  it('accessibility: adjustable with value (and units); increment/decrement step by `step` and stop at the bounds', () => {
    const onChange = jest.fn();
    const {input} = renderNumber(
      <NumberInput
        id="n"
        label="Storage"
        value={2.5}
        onChange={onChange}
        min={0}
        max={3}
        step={0.5}
        units="GB"
        isRequired
      />,
    );
    expectAccessible(input(), {
      role: 'adjustable',
      label: 'Storage, required',
      value: {min: 0, max: 3, now: 2.5, text: '2.5 GB'},
    });
    expect(
      input().props.accessibilityActions.map(
        (entry: {name: string}) => entry.name,
      ),
    ).toEqual(['increment', 'decrement']);
    action(input(), 'increment');
    expect(onChange).toHaveBeenLastCalledWith(3);
    action(input(), 'decrement');
    expect(onChange).toHaveBeenLastCalledWith(2);
  });

  it('read-only and disabled: not editable, no stepping; disabled dims by colour and gives the reason as hint', () => {
    const onChange = jest.fn();
    const readOnly = renderNumber(
      <NumberInput id="n" label="x" value={1} onChange={onChange} isReadOnly />,
    ).input();
    expect(readOnly.props.editable).toBe(false);
    expect(readOnly.props.accessibilityActions).toEqual([]);
    action(readOnly, 'increment');
    expect(onChange).not.toHaveBeenCalled();
    const disabled = renderNumber(
      <NumberInput
        id="n"
        label="x"
        value={1}
        onChange={onChange}
        isDisabled
        disabledMessage="Fixed"
      />,
    ).input();
    expectAccessible(disabled, {state: {disabled: true}, hint: 'Fixed'});
    expect(flattenedStyle(disabled).opacity).toBeUndefined();
  });

  it('keyboard follows the accepted values', () => {
    expect(
      renderNumber(
        <NumberInput
          id="n"
          label="x"
          value={1}
          onChange={() => undefined}
          min={0}
          isIntegerOnly
        />,
      ).input().props.keyboardType,
    ).toBe('number-pad');
    expect(
      renderNumber(
        <NumberInput
          id="n"
          label="x"
          value={1}
          onChange={() => undefined}
          min={0}
        />,
      ).input().props.keyboardType,
    ).toBe('decimal-pad');
    // Negatives allowed: iOS's `numeric` is the decimal pad with no minus key (audit D7).
    expect(
      renderNumber(
        <NumberInput id="n" label="x" value={1} onChange={() => undefined} />,
      ).input().props.keyboardType,
    ).toBe('numbers-and-punctuation');
  });

  it('units are drawn at the end and read through the value, not twice', () => {
    const {tree} = renderNumber(
      <NumberInput
        id="n"
        label="x"
        value={1}
        onChange={() => undefined}
        units="kg"
      />,
    );
    expect(findByText(tree.root, 'kg').props.accessibilityElementsHidden).toBe(
      true,
    );
  });

  it('ref: the InputHandle only', () => {
    const ref = React.createRef<InputHandle>();
    renderNumber(
      <NumberInput
        id="n"
        ref={ref}
        label="x"
        value={1}
        onChange={() => undefined}
      />,
    );
    expect(Object.keys(ref.current!).sort()).toEqual([
      'blur',
      'focus',
      'isFocused',
    ]);
  });

  it('base props: id → testID + nativeID on the RN TextInput; isHidden hides it and the field', () => {
    expect(
      renderNumber(
        <NumberInput id="n" label="x" value={1} onChange={() => undefined} />,
      ).input().props.nativeID,
    ).toBe('n');
    const hidden = renderNumber(
      <NumberInput
        id="n"
        label="x"
        value={1}
        onChange={() => undefined}
        isHidden
      />,
    ).input();
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('one focusable element; status error joins the name and is announced once when it appears', () => {
    expectSingleFocusable(
      renderWithTheme(
        <NumberInput label="x" value={1} onChange={() => undefined} />,
      ).root,
    );
    const tree = renderWithTheme(
      <NumberInput label="Qty" value={1} onChange={() => undefined} />,
    );
    act(() =>
      tree.update(
        themedElement(
          <NumberInput
            label="Qty"
            value={1}
            onChange={() => undefined}
            status={{type: 'error', message: 'Too many'}}
          />,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['Too many']);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <NumberInput id="n" label="x" value={1} onChange={() => undefined} />,
      root => [findByTestID(root, 'n')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <NumberInput id="n" label="x" value={1} onChange={() => undefined} />,
      );
    });
    expect(queryByTestID(tree!.root, 'n')).toBeTruthy();
  });
});
