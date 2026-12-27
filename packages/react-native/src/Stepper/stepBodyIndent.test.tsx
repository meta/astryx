// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Vertical Step with a separated indicator (visual audit G6, VA-3): the header row holds the dot and the words, so
 * endContent and children must start at the label column, the dot's width plus the header gap from the step's start
 * — not under the dot (the audit measured them at x 110 against the label at 152). These tests check the inline
 * offsets the view tree sets (logical, so RTL mirrors them), not a device frame.
 */
import React from 'react';
import {Text} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {findByTestID, findByText} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Step} from './Step';
import {Stepper, type StepperProps} from './Stepper';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(
  extra: Partial<StepperProps>,
  stepExtra: Partial<React.ComponentProps<typeof Step>> = {},
  textScale = 1,
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      <Stepper activeStep={1} orientation="vertical" {...extra}>
        <Step step={0} label="Account" />
        <Step
          step={1}
          label="Profile"
          endContent={<Text testID="end">Skip</Text>}
          {...stepExtra}>
          <Text testID="body">Add a display name</Text>
        </Step>
      </Stepper>
      <Probe onValue={value => (a = value)} />
    </>,
    {textScale},
  );
  return {tree, a: a as Astryx};
}

/** The sum of logical start margins and paddings between `node` and the step's header column (`s.text`). */
function startOffset(
  node: ReactTestInstance,
  label: ReactTestInstance,
): number {
  // The column that holds both the header and the body: the nearest common host ancestor.
  const ancestors = new Set<ReactTestInstance>();
  for (let n: ReactTestInstance | null = label; n; n = n.parent) {
    ancestors.add(n);
  }
  let offset = 0;
  for (
    let n: ReactTestInstance | null = node.parent;
    n && !ancestors.has(n);
    n = n.parent
  ) {
    if (typeof n.type !== 'string') {
      continue;
    }
    const style = flattenedStyle(n);
    offset += Number(style.marginStart ?? 0) + Number(style.paddingStart ?? 0);
  }
  return offset;
}

/** Where the label starts in the header row: the dot's width and the header's gap, or 0 with no dot. */
function labelColumn(
  tree: ReturnType<typeof render>['tree'],
  label: ReactTestInstance,
): number {
  let header: ReactTestInstance | null = label.parent;
  while (
    header &&
    !(
      typeof header.type === 'string' &&
      flattenedStyle(header).flexDirection === 'row' &&
      flattenedStyle(header).gap !== undefined &&
      header.findAll(
        n =>
          typeof n.type === 'string' &&
          flattenedStyle(n).borderRadius !== undefined &&
          flattenedStyle(n).width !== undefined &&
          flattenedStyle(n).width === flattenedStyle(n).height,
      ).length > 0
    )
  ) {
    header = header.parent;
  }
  if (!header) {
    return 0;
  }
  const dot = header.findAll(
    n =>
      typeof n.type === 'string' &&
      flattenedStyle(n).width !== undefined &&
      flattenedStyle(n).width === flattenedStyle(n).height,
  )[0]!;
  return Number(flattenedStyle(dot).width) + Number(flattenedStyle(header).gap);
}

describe('Step (vertical, separated indicator): the body starts at the label column (VA-3)', () => {
  for (const textScale of [1, 3.1]) {
    it(`endContent and children are indented by the dot + the header gap (text scale ${textScale})`, () => {
      const {tree, a} = render({}, {}, textScale);
      const label = findByText(tree.root, 'Profile');
      const column = labelColumn(tree, label);
      expect(column).toBe(a.scaled(a.tokens.space.s4) + a.tokens.space.s2);
      for (const id of ['end', 'body']) {
        expect([id, startOffset(findByTestID(tree.root, id), label)]).toEqual([
          id,
          column,
        ]);
      }
      // Logical, never physical: the indent mirrors in RTL.
      const indent = findByTestID(tree.root, 'end').parent!.parent!;
      for (const physical of [
        'marginLeft',
        'marginRight',
        'paddingLeft',
        'paddingRight',
      ]) {
        expect(flattenedStyle(indent)).not.toHaveProperty(physical);
      }
    });
  }

  it('no dot (indicator="none"): no indent; on-track: the body sits beside the rail with no extra indent', () => {
    const none = render({}, {indicator: 'none'});
    expect(
      startOffset(
        findByTestID(none.tree.root, 'end'),
        findByText(none.tree.root, 'Profile'),
      ),
    ).toBe(0);
    const onTrack = render({indicatorPosition: 'on-track'});
    expect(
      startOffset(
        findByTestID(onTrack.tree.root, 'end'),
        findByText(onTrack.tree.root, 'Profile'),
      ),
    ).toBe(0);
  });
});
