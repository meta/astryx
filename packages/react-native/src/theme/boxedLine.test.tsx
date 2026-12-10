// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Words centred in a fixed circle or pill (visual audit G1, manually-reported): Stepper's step number sat ~2 pt low in its
 * 16 pt dot and IconBadge's one-digit count pill was a 16 × 19 oval, because both spread the supporting type's 20 pt
 * line height into a 16 pt box. These tests measure the geometry the view tree sets: the vertical centre offset of
 * the words' line box in its box, (box height − line height) / 2, must be 0, and a one-digit pill must be as wide as it
 * is tall — at the default and the largest text scale. Glyph placement inside the line box is React Native's (iOS
 * centres glyphs in a line taller than the font's own); the captures check that on the simulator.
 */
import React from 'react';
import {View} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {findByTestID, findByText} from '../../test/tree';
import {IconBadge} from '../IconBadge/IconBadge';
import {Step} from '../Stepper/Step';
import {Stepper} from '../Stepper/Stepper';
import {boxedLine, textStyle, typeSize} from './typography';
import {useAstryx, type Astryx} from './useAstryx';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(node: React.ReactElement, textScale: number) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
    {textScale},
  );
  return {tree, a: a as Astryx};
}

/** The nearest host View above a Text: the box the words are centred in. */
function boxOf(words: ReactTestInstance): ReactTestInstance {
  let node = words.parent;
  while (
    node &&
    !(typeof node.type === 'string' && (node.type as unknown) === 'View')
  )
    node = node.parent;
  return node!;
}

const num = (value: unknown) => Number(value ?? 0);
const SCALES = [1, 3.1];

describe('boxedLine: the line box is the box', () => {
  it('lineHeight is the token through the type override, no font padding, centred vertically on Android', () => {
    const {a} = render(<View />, 1);
    expect(boxedLine(a, a.tokens.space.s4)).toEqual({
      lineHeight: a.tokens.space.s4,
      includeFontPadding: false,
      textAlignVertical: 'center',
    });
    const large = render(<View />, 3.1).a;
    expect(boxedLine(large, large.tokens.space.s4).lineHeight).toBe(
      typeSize(large, large.tokens.space.s4),
    );
    // The audit's cause, kept as a fact: the supporting line is taller than the 16 pt box.
    expect(num(textStyle(a, 'supporting').lineHeight)).toBeGreaterThan(
      a.tokens.space.s4,
    );
  });
});

describe('Stepper: the step number is centred in its dot (VA-1)', () => {
  for (const textScale of SCALES) {
    it(`centre offset 0 at text scale ${textScale}, and the digit is centred across`, () => {
      const {tree} = render(
        <Stepper activeStep={0} orientation="vertical">
          <Step step={0} label="Account" />
          <Step step={1} label="Profile" />
          <Step step={2} label="Done" />
        </Stepper>,
        textScale,
      );
      for (const digit of ['2', '3']) {
        const words = findByText(tree.root, digit);
        const dot = flattenedStyle(boxOf(words));
        const line = flattenedStyle(words);
        expect(num(dot.height)).toBe(num(dot.width));
        const offset = (num(dot.height) - num(line.lineHeight)) / 2;
        expect([digit, textScale, offset]).toEqual([digit, textScale, 0]);
        expect([
          line.textAlign,
          line.includeFontPadding,
          line.textAlignVertical,
        ]).toEqual(['center', false, 'center']);
        expect(dot).toMatchObject({
          alignItems: 'center',
          justifyContent: 'center',
        });
        // React Native grows this line with the body ramp, the box's own rate (fontScale).
        expect(
          words.props.dynamicTypeRamp === undefined ||
            words.props.dynamicTypeRamp === 'body',
        ).toBe(true);
      }
    });
  }
});

describe('IconBadge: a one-digit count is a circle with the digit centred (VA-4)', () => {
  for (const textScale of SCALES) {
    it(`width = height and centre offset 0 at text scale ${textScale}`, () => {
      const {tree, a} = render(
        <IconBadge id="b" count={3}>
          <View testID="anchor" />
        </IconBadge>,
        textScale,
      );
      const words = findByText(findByTestID(tree.root, 'b'), '3');
      const pill = flattenedStyle(boxOf(words));
      const line = flattenedStyle(words);
      const ring = num(pill.borderWidth);
      expect(ring).toBe(a.tokens.size.borderWidth * 2);
      // The pill's content box (inside the ring) is the line box: no taller than wide.
      expect(num(pill.minHeight)).toBe(num(pill.minWidth));
      expect(num(line.lineHeight) + ring * 2).toBe(num(pill.minHeight));
      const offset =
        (num(pill.minHeight) - ring * 2 - num(line.lineHeight)) / 2;
      expect([textScale, offset]).toEqual([textScale, 0]);
      expect(line.textAlign).toBe('center');
      // The digit fits the pill's width: xs type, not the supporting size that overfilled it.
      expect(num(line.fontSize)).toBe(typeSize(a, a.tokens.font.size.xs));
    });
  }
});
