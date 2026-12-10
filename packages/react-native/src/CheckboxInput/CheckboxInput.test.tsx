// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CheckboxInput. These tests check what the view tree sets (role, name, hint, checked state, indicator state, press
 * handling, announcement calls), not what VoiceOver or TalkBack read or what a device draws.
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
import {expectTwoThemes, themeFixtures} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import {CheckboxIndicator} from '../Indicator/CheckboxIndicator';
import {targetAuditRegistry} from '../internal/a11y';
import {FormInteractionContext} from '../internal/interaction';
import {FormLayoutContext} from '../internal/formLayout';
import {Spinner} from '../Spinner/Spinner';
import {CheckboxInput} from './CheckboxInput';
import {CHECKBOX_INPUT_CONTRACT} from './CheckboxInput.contract';
import {examples} from './CheckboxInput.examples';

const noop = () => undefined;

/** The Pressable component behind the row (its props are the ones the library passes). */
function pressableOf(root: ReactTestInstance, id: string): ReactTestInstance {
  return root.find(
    node =>
      typeof node.type !== 'string' &&
      node.props.testID === id &&
      typeof node.props.onPress === 'function',
  );
}

function indicatorOf(root: ReactTestInstance): ReactTestInstance {
  return root.findByType(CheckboxIndicator);
}

describe('CheckboxInput', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: md by default, base props on the row, the tri-state value kept whole through a library type', () => {
    expect(CHECKBOX_INPUT_CONTRACT.core.size?.default).toBe('md');
    expect(CHECKBOX_INPUT_CONTRACT.core.isReadOnly?.default).toBe(false);
    expect(CHECKBOX_INPUT_CONTRACT.baseTarget).toBe('root');
    expect(CHECKBOX_INPUT_CONTRACT.typeOverrides).toEqual(['value']);
    expect(CHECKBOX_INPUT_CONTRACT.webOnly).toEqual(
      expect.arrayContaining([
        'changeAction',
        'htmlName',
        'onFocus',
        'onBlur',
        'width',
      ]),
    );
  });

  it('a press checks an unchecked or indeterminate box and unchecks a checked one; it marks the form interacted', () => {
    const onChange = jest.fn();
    const markInteracted = jest.fn();
    for (const [value, next] of [
      [false, true],
      ['indeterminate', true],
      [true, false],
    ] as const) {
      const tree = renderWithTheme(
        <FormInteractionContext.Provider value={{markInteracted}}>
          <CheckboxInput id="c" label="x" value={value} onChange={onChange} />
        </FormInteractionContext.Provider>,
      );
      press(findByTestID(tree.root, 'c'));
      expect(onChange).toHaveBeenLastCalledWith(next);
      act(() => tree.unmount());
    }
    expect(markInteracted).toHaveBeenCalledTimes(3);
  });

  it('draws the value with B06 CheckboxIndicator: checked, unchecked, indeterminate; size and disabled pass through', () => {
    expect(
      indicatorOf(
        renderWithTheme(<CheckboxInput label="x" value onChange={noop} />).root,
      ).props.state,
    ).toBe('checked');
    expect(
      indicatorOf(
        renderWithTheme(
          <CheckboxInput label="x" value={false} onChange={noop} />,
        ).root,
      ).props.state,
    ).toBe('unchecked');
    const mixed = indicatorOf(
      renderWithTheme(
        <CheckboxInput
          label="x"
          value="indeterminate"
          onChange={noop}
          size="sm"
          isDisabled
        />,
      ).root,
    );
    expect(mixed.props).toMatchObject({
      state: 'indeterminate',
      size: 'sm',
      isDisabled: true,
    });
  });

  it('isDisabled blocks presses; with a reason it stays enabled for the hint and long press; read-only blocks without the disabled state', () => {
    const onChange = jest.fn();
    const disabled = pressableOf(
      renderWithTheme(
        <CheckboxInput
          id="c"
          label="x"
          value={false}
          onChange={onChange}
          isDisabled
        />,
      ).root,
      'c',
    );
    expect(disabled.props.disabled).toBe(true);
    const reasoned = pressableOf(
      renderWithTheme(
        <CheckboxInput
          id="c"
          label="x"
          value={false}
          onChange={onChange}
          isDisabled
          disabledMessage="Managed by IT"
        />,
      ).root,
      'c',
    );
    expect(reasoned.props.disabled).toBeUndefined();
    expect(reasoned.props.accessibilityHint).toBe('Managed by IT');
    expect(reasoned.props.accessibilityState).toMatchObject({disabled: true});
    act(() => reasoned.props.onPress());
    const readOnly = pressableOf(
      renderWithTheme(
        <CheckboxInput id="c" label="x" value onChange={onChange} isReadOnly />,
      ).root,
      'c',
    );
    expect(readOnly.props.accessibilityState).toMatchObject({
      disabled: false,
      checked: true,
    });
    act(() => readOnly.props.onPress());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('isLoading: a spinner replaces the mark inside the box, presses are blocked and the checkbox is busy', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <CheckboxInput id="c" label="x" value onChange={onChange} isLoading />,
    );
    expect(indicatorOf(tree.root).findByType(Spinner).props).toMatchObject({
      shade: 'inherit',
      size: 'md',
    });
    const row = pressableOf(tree.root, 'c');
    expect(row.props.accessibilityState).toMatchObject({busy: true});
    act(() => row.props.onPress());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('accessibility: one checkbox named label + required + error, hinted by the description; mixed for indeterminate', () => {
    const tree = renderWithTheme(
      <CheckboxInput
        id="c"
        label="Terms"
        value="indeterminate"
        onChange={noop}
        isRequired
        description="Read them first"
        status={{type: 'error', message: 'Accept to continue'}}
      />,
    );
    expectAccessible(findByTestID(tree.root, 'c'), {
      role: 'checkbox',
      label: 'Terms, required, Accept to continue, invalid',
      hint: 'Read them first',
      state: {checked: 'mixed'},
      accessible: true,
    });
    expect(
      findByText(tree.root, 'Terms').props.accessibilityElementsHidden,
    ).toBe(true);
    expect(findByText(tree.root, 'Accept to continue')).toBeTruthy();
    const plain = renderWithTheme(
      <CheckboxInput label="x" value={false} onChange={noop} />,
    );
    expectSingleFocusable(plain.root);
    expect(findAllByRole(plain.root, 'checkbox')).toHaveLength(1);
  });

  it('a hidden label still names the checkbox and draws no words; a warning message is a hint, not "invalid"', () => {
    const tree = renderWithTheme(
      <CheckboxInput
        id="c"
        label="Select row"
        value={false}
        onChange={noop}
        isLabelHidden
        status={{type: 'warning', message: 'Check twice'}}
      />,
    );
    expectAccessible(findByTestID(tree.root, 'c'), {
      label: 'Select row',
      hint: 'Check twice',
    });
    expect(() => findByText(tree.root, 'Select row')).toThrow();
  });

  it('optionality: one localized word, read against the nearest FormLayout default', () => {
    const optional = renderWithTheme(
      <CheckboxInput label="News" value={false} onChange={noop} isOptional />,
    );
    expect(findByText(optional.root, 'optional')).toBeTruthy();
    const form = renderWithTheme(
      <FormLayoutContext.Provider
        value={{
          direction: 'vertical',
          defaultOptionality: 'required',
          labelPlacement: 'top',
        }}>
        <CheckboxInput id="c" label="News" value={false} onChange={noop} />
      </FormLayoutContext.Provider>,
    );
    expect(findByTestID(form.root, 'c').props.accessibilityLabel).toBe(
      'News, required',
    );
    expect(() => findByText(form.root, 'required')).toThrow();
  });

  it('core tokens: the box–label gap is space.s2 at both sizes (core `container`)', () => {
    const space = themeFixtures.neutral.light.space;
    for (const size of ['sm', 'md'] as const) {
      const tree = renderWithTheme(
        <CheckboxInput
          id="c"
          label="x"
          size={size}
          value={false}
          onChange={noop}
        />,
      );
      expect(flattenedStyle(pressableOf(tree.root, 'c')).gap).toBe(space.s2);
    }
  });

  it('hit floor and audit: the row registers one press target', () => {
    const before = targetAuditRegistry.size();
    const tree = renderWithTheme(
      <CheckboxInput label="x" value={false} onChange={noop} />,
    );
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID on the row; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(
          <CheckboxInput id="c" label="x" value onChange={noop} />,
        ).root,
        'c',
      ).props.nativeID,
    ).toBe('c');
    const hidden = findByTestID(
      renderWithTheme(
        <CheckboxInput id="c" label="x" value onChange={noop} isHidden />,
      ).root,
      'c',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces a status once when it appears, never at mount or for the same words', () => {
    const tree = renderWithTheme(
      <CheckboxInput label="x" value={false} onChange={noop} />,
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    const withStatus = (
      <CheckboxInput
        label="x"
        value={false}
        onChange={noop}
        status={{type: 'error', message: 'Required'}}
      />
    );
    act(() => tree.update(themedElement(withStatus)));
    act(() => tree.update(themedElement(withStatus)));
    expect(fakeAccessibilityInfo.announcements).toEqual(['Required']);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <CheckboxInput id="c" label="Words" value onChange={noop} />,
      root => [
        findByText(root, 'Words'),
        indicatorOf(root).findAll(
          node => typeof node.type === 'string',
        )[0] as ReactTestInstance,
      ],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <CheckboxInput id="c" label="x" value onChange={noop} />,
      );
    });
    expect(queryByTestID(tree!.root, 'c')).toBeTruthy();
  });
});
