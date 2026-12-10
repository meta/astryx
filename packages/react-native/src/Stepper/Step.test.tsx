// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Step. These tests check what the view tree sets (track, indicator, words, element and state), not what VoiceOver or
 * TalkBack read or what a device draws.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, focusableNodes} from '../../test/a11y';
import {flattenedStyle} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {
  expectBaseProps,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {Icon} from '../Icon/Icon';
import {Button} from '../Button/Button';
import {Step} from './Step';
import {STEP_CONTRACT} from './Step.contract';
import {examples} from './Step.examples';
import {Stepper} from './Stepper';

function inStepper(
  step: React.ReactElement,
  activeStep = 1,
  extra: Partial<React.ComponentProps<typeof Stepper>> = {},
) {
  return render(
    <Stepper activeStep={activeStep} {...extra}>
      <Step step={0} label="First" />
      {step}
      <Step step={2} label="Last" />
    </Stepper>,
  );
}
const tracks = (
  root: ReactTestInstance,
  a: {tokens: {color: {accent: string; border: string}; space: {s1: number}}},
) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      [a.tokens.color.accent, a.tokens.color.border].includes(
        flattenedStyle(node).backgroundColor as string,
      ) &&
      flattenedStyle(node).height === a.tokens.space.s1,
  );

describe('Step', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; indicator narrowed to its keywords', () => {
    const core = STEP_CONTRACT.core;
    expect([
      core.indicator?.default,
      core.isDisabled?.default,
      core.isOptional?.default,
    ]).toEqual(['auto', false, false]);
    expect(core.indicator?.values).toEqual(['auto', 'number', 'none']);
    expect(STEP_CONTRACT.typeOverrides).toEqual(['indicator']);
  });

  it('progress: completed and active fill their track; not started keeps core’s border-coloured track (web parity)', () => {
    const {tree, a} = inStepper(<Step id="x" step={1} label="Middle" />);
    expect(
      tracks(tree.root, a).map(node => flattenedStyle(node).backgroundColor),
    ).toEqual([
      a.tokens.color.accent,
      a.tokens.color.accent,
      a.tokens.color.border,
    ]);
  });

  it('indicator: auto shows the number, then a check once completed; number always the number; none nothing', () => {
    const completed = inStepper(<Step step={1} label="Middle" />, 2);
    expect(
      completed.tree.root.findAllByType(Icon).map(icon => icon.props.icon),
    ).toEqual(['check', 'check']);
    const numbered = inStepper(
      <Step step={1} label="Middle" indicator="number" />,
      2,
    );
    expect(findByText(numbered.tree.root, '2')).toBeTruthy();
    const none = inStepper(
      <Step id="x" step={1} label="Middle" indicator="none" />,
      0,
    );
    expect(
      findByTestID(none.tree.root, 'x').findAll(
        node => node.props.children === '2',
      ),
    ).toHaveLength(0);
  });

  it('status colours the reached track and indicator in the semantic colour', () => {
    const {tree, a} = inStepper(
      <Step id="x" step={1} label="Middle" status="error" />,
    );
    const own = findByTestID(tree.root, 'x').findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).backgroundColor === a.tokens.color.error,
    );
    expect(own.length).toBeGreaterThanOrEqual(2);
    expect(flattenedStyle(findByText(tree.root, '2')).color).toBe(
      a.tokens.color.onError,
    );
  });

  it('accessibility: one element named by label, description, optional word, progress and position; children separate', () => {
    const {tree} = inStepper(
      <Step
        step={1}
        label="Profile"
        description="Name and photo"
        isOptional
        endContent={<Button label="Skip" variant="ghost" />}>
        <RNText testID="body">Add a name</RNText>
      </Step>,
    );
    const element = focusableNodes(tree.root).find(node =>
      String(node.props.accessibilityLabel).startsWith('Profile'),
    )!;
    expectAccessible(element, {
      label: 'Profile, Name and photo, optional, current step, step 2 of 3',
      accessible: true,
      state: {disabled: false},
    });
    expect(findByTestID(tree.root, 'body')).toBeTruthy();
    expect(
      focusableNodes(tree.root).some(
        node => node.props.accessibilityLabel === 'Skip',
      ),
    ).toBe(true);
  });

  it('disabled: words in the disabled colour and the disabled state on the element', () => {
    const {tree, a} = inStepper(<Step step={1} label="Middle" isDisabled />);
    expect(flattenedStyle(findByText(tree.root, 'Middle')).color).toBe(
      a.tokens.color.textDisabled,
    );
    expectAccessible(
      focusableNodes(tree.root).find(node =>
        String(node.props.accessibilityLabel).startsWith('Middle'),
      )!,
      {state: {disabled: true}},
    );
  });

  it('density: the step’s own density wins over the Stepper’s', () => {
    const {tree, a} = inStepper(
      <Step id="x" step={1} label="Middle" density="spacious" />,
      1,
      {density: 'compact'},
    );
    expect(flattenedStyle(findByTestID(tree.root, 'x')).paddingVertical).toBe(
      a.tokens.space.s3,
    );
    const inherited = inStepper(<Step id="x" step={1} label="Middle" />, 1, {
      density: 'compact',
    });
    expect(
      flattenedStyle(findByTestID(inherited.tree.root, 'x')).paddingVertical,
    ).toBe(a.tokens.space.s1);
  });

  it('outside a Stepper it still renders its label and indicator, with no progress words', () => {
    const {tree} = render(<Step id="x" step={0} label="Alone" />);
    expect(focusableNodes(tree.root)[0]!.props.accessibilityLabel).toBe(
      'Alone',
    );
  });

  it('base props: id → testID + nativeID on the step; isHidden hides it without unmounting', () => {
    expectBaseProps(base => <Step step={0} label="Kept" {...base} />);
  });

  it('announces nothing when its progress changes', () => {
    expectNoAnnouncement(
      <Stepper activeStep={0}>
        <Step step={0} label="A" />
      </Stepper>,
      <Stepper activeStep={1}>
        <Step step={0} label="A" />
      </Stepper>,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Stepper activeStep={1}>
        <Step id="x" step={0} label="A" />
      </Stepper>,
      root => [findByText(root, 'A')],
    );
    expectRendersWithoutProvider(<Step id="x" step={0} label="A" />);
  });

  it('web parity: a not-started step shows core’s space.s4 muted number badge (no border) with xs semibold digits', () => {
    const {tree, a} = inStepper(<Step id="x" step={1} label="Middle" />, 0);
    const badges = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).width === a.tokens.space.s4 &&
        flattenedStyle(node).backgroundColor === a.tokens.color.backgroundMuted,
    );
    expect(badges.length).toBeGreaterThan(0);
    expect(
      flattenedStyle(badges[0] as ReactTestInstance).borderWidth,
    ).toBeUndefined();
    expect(
      flattenedStyle(findByText(badges[0] as ReactTestInstance, '2')),
    ).toMatchObject({
      fontSize: a.tokens.font.size.xs,
      fontWeight: String(a.tokens.font.weight.semibold),
      color: a.tokens.color.textSecondary,
    });
    expect(flattenedStyle(findByText(tree.root, 'Middle'))).toMatchObject({
      fontWeight: String(a.tokens.font.weight.normal),
      color: a.tokens.color.textSecondary,
    });
  });
});
