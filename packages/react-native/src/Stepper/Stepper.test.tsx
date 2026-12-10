// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Stepper. These tests check what the view tree sets (step progress, names, collapse and summary row, reported steps),
 * not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByText, press} from '../../test/tree';
import {
  expectBaseProps,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {Step} from './Step';
import {Stepper} from './Stepper';
import {STEPPER_CONTRACT} from './Stepper.contract';
import {examples} from './Stepper.examples';

const steps = [
  <Step key="a" step={0} label="Cart" />,
  <Step key="b" step={1} label="Shipping" />,
  <Step key="c" step={2} label="Payment" isDisabled />,
  <Step key="d" step={3} label="Review" />,
];
const names = (root: ReactTestInstance) =>
  focusableNodes(root)
    .map(node => node.props.accessibilityLabel as string | undefined)
    .filter(name => name !== undefined);
const summary = (root: ReactTestInstance, words: string) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.children === words &&
      node.props.accessibilityElementsHidden === true,
  );

function layout(root: ReactTestInstance, width: number) {
  const frame = root.findAll(
    node =>
      typeof node.type === 'string' &&
      typeof node.props.onLayout === 'function',
  )[0]!;
  act(() =>
    frame.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width, height: 80}},
    }),
  );
}

describe('Stepper', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc', () => {
    const core = STEPPER_CONTRACT.core;
    expect([
      core.orientation?.default,
      core.density?.default,
      core.indicatorPosition?.default,
    ]).toEqual(['horizontal', 'balanced', 'separated']);
    expect(STEPPER_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('steps derive progress from activeStep and speak it with their position', () => {
    const {tree} = render(<Stepper activeStep={1}>{steps}</Stepper>);
    expect(names(tree.root)).toEqual([
      'Cart, completed, step 1 of 4',
      'Shipping, current step, step 2 of 4',
      'Payment, not started, step 3 of 4',
      'Review, not started, step 4 of 4',
    ]);
  });

  it('onStepClick: every step is a button; enabled steps report their index, disabled ones stay focusable and do nothing', () => {
    const onStepClick = jest.fn();
    const {tree} = render(
      <Stepper activeStep={1} onStepClick={onStepClick}>
        {steps}
      </Stepper>,
    );
    const buttons = findAllByRole(tree.root, 'button');
    expect(buttons).toHaveLength(4);
    press(buttons[0]!);
    press(buttons[2]!);
    expect(onStepClick.mock.calls).toEqual([[0]]);
    expect(buttons[2]!.props.accessibilityState).toEqual({disabled: true});
    expect(buttons[2]!.props.disabled).toBeUndefined();
    expect(
      findAllByRole(
        render(<Stepper activeStep={1}>{steps}</Stepper>).tree.root,
        'button',
      ),
    ).toHaveLength(0);
  });

  it('collapse: a horizontal stepper narrower than minimumStepWidth per step keeps its track and adds a summary row', () => {
    const onStepClick = jest.fn();
    const {tree} = render(
      <Stepper activeStep={1} onStepClick={onStepClick}>
        {steps}
      </Stepper>,
    );
    layout(tree.root, 600);
    expect(findAllByRole(tree.root, 'button')).toHaveLength(4);
    layout(tree.root, 300);
    const controls = findAllByRole(tree.root, 'button');
    expect(controls.map(node => node.props.accessibilityLabel)).toEqual([
      'Previous',
      'Next',
    ]);
    expect(summary(tree.root, 'Shipping')).toHaveLength(1);
    press(controls[1]!);
    expect(onStepClick).toHaveBeenLastCalledWith(3);
    press(controls[0]!);
    expect(onStepClick).toHaveBeenLastCalledWith(0);
    expect(names(tree.root)).toContain('Shipping, current step, step 2 of 4');
  });

  it('the minimum step width grows with the text size: labels that fit at the default size collapse at a large one', () => {
    const at = (textScale: number) => {
      const tree = renderWithTheme(
        <Stepper
          activeStep={1}
          horizontalOptions={{
            minimumStepWidth: 90,
            collapsedVariant: 'withLabel',
          }}>
          {steps}
        </Stepper>,
        {textScale},
      );
      layout(tree.root, 400);
      return summary(tree.root, 'Shipping').length;
    };
    // 100 dp per step: above 90 at the default size, below 90 × 1.65 at AX1.
    expect(at(1)).toBe(0);
    expect(at(1.65)).toBe(1);
  });

  it('collapse variants: withLabel has no controls; hiddenLabel has no summary row; vertical never collapses', () => {
    const label = render(
      <Stepper
        activeStep={1}
        onStepClick={jest.fn()}
        horizontalOptions={{
          minimumStepWidth: 200,
          collapsedVariant: 'withLabel',
        }}>
        {steps}
      </Stepper>,
    );
    layout(label.tree.root, 300);
    expect(findAllByRole(label.tree.root, 'button')).toHaveLength(0);
    expect(summary(label.tree.root, 'Shipping')).toHaveLength(1);
    const hidden = render(
      <Stepper
        activeStep={1}
        horizontalOptions={{
          minimumStepWidth: 200,
          collapsedVariant: 'hiddenLabel',
        }}>
        {steps}
      </Stepper>,
    );
    layout(hidden.tree.root, 300);
    expect(summary(hidden.tree.root, 'Shipping')).toHaveLength(0);
    const vertical = render(
      <Stepper activeStep={1} orientation="vertical" onStepClick={jest.fn()}>
        {steps}
      </Stepper>,
    );
    layout(vertical.tree.root, 100);
    expect(findAllByRole(vertical.tree.root, 'button')).toHaveLength(4);
  });

  it('layout: horizontal steps share a row; vertical steps stack; the list carries the list role and a leading name', () => {
    const {tree} = render(
      <Stepper activeStep={0} label="Checkout">
        {steps}
      </Stepper>,
    );
    const list = findAllByRole(tree.root, 'list')[0]!;
    expect(flattenedStyle(list).flexDirection).toBe('row');
    expect(findByText(tree.root, 'Checkout')).toBeTruthy();
    expect(
      flattenedStyle(
        findAllByRole(
          render(
            <Stepper activeStep={0} orientation="vertical">
              {steps}
            </Stepper>,
          ).tree.root,
          'list',
        )[0]!,
      ).flexDirection,
    ).toBe('column');
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it without unmounting', () => {
    expectBaseProps(base => (
      <Stepper activeStep={0} {...base}>
        <Step step={0} label="Kept" />
      </Stepper>
    ));
  });

  it('announces nothing when the active step changes', () => {
    expectNoAnnouncement(
      <Stepper activeStep={0}>{steps}</Stepper>,
      <Stepper activeStep={1}>{steps}</Stepper>,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Stepper activeStep={1}>{steps}</Stepper>, root => [
      findAllByRole(root, 'list')[0]!,
    ]);
    expectRendersWithoutProvider(
      <Stepper id="x" activeStep={0}>
        {steps}
      </Stepper>,
    );
  });
});
