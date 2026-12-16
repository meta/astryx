// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A Button's touch padding between adjacent tap targets in a stack: each side that faces another Button or IconButton
 * pads at most half the gap, so stacked Buttons never share touch area at any gap, and each pads as far toward the
 * floor as the gap allows. Every other side, and every Button without an adjacent tap target (alone, beside text,
 * nested in another child, outside a stack), pads to the floor as before.
 */
import React from 'react';
import {Platform, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {themedElement} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {ButtonGroup} from '../ButtonGroup/ButtonGroup';
import {Card} from '../Card/Card';
import {HStack} from '../HStack/HStack';
import {type NeighbourGap} from '../internal/neighbourGap';
import {hitSlopFor} from '../platform/hitTarget';
import {VStack} from '../VStack/VStack';
import {Button} from './Button';
import {ANDROID_MD_BUTTON_HEIGHT} from './Button.styles';

const FLOOR = {ios: 44, android: 48} as const;
const NEUTRAL_MD = 34.33;
const GAPS = [0, 4, 8, 16] as const;
const around = (gap: number): NeighbourGap => ({
  top: gap,
  bottom: gap,
  left: gap,
  right: gap,
});

const cases: ReadonlyArray<{
  name: string;
  os: 'ios' | 'android';
  height: number;
}> = [
  {name: 'Neutral md on iOS', os: 'ios', height: NEUTRAL_MD},
  {name: 'Neutral md on Android', os: 'android', height: NEUTRAL_MD},
  {
    name: 'Stone md on Android',
    os: 'android',
    height: ANDROID_MD_BUTTON_HEIGHT,
  },
];

describe('Button touch padding between stacked neighbours', () => {
  it.each(cases)(
    '$name: no overlap at gaps 0, 4, 8 and 16; the padding is as large as the gap allows; the floor holds where it fits',
    ({os, height}) => {
      const floor = FLOOR[os];
      const needed = Math.ceil((floor - height) / 2);
      for (const gap of GAPS) {
        const slop = hitSlopFor(200, height, floor, around(gap));
        const pad = slop?.top ?? 0;
        expect(slop?.bottom ?? 0).toBe(pad);
        // The upper Button's bottom padding and the lower one's top padding fit in the gap.
        expect(pad + pad).toBeLessThanOrEqual(gap);
        expect(pad).toBe(Math.min(needed, Math.floor(gap / 2)));
        if (Math.floor(gap / 2) >= needed) {
          expect(height + pad * 2).toBeGreaterThanOrEqual(floor);
        }
      }
    },
  );

  it('pads 0 / 2 / 4 / 5 pt (Neutral iOS), 0 / 2 / 4 / 7 dp (Neutral Android) and 0 / 2 / 4 / 4 dp (Stone Android)', () => {
    const pads = (os: 'ios' | 'android', height: number) =>
      GAPS.map(
        gap => hitSlopFor(200, height, FLOOR[os], around(gap))?.top ?? 0,
      );
    expect(pads('ios', NEUTRAL_MD)).toEqual([0, 2, 4, 5]);
    expect(pads('android', NEUTRAL_MD)).toEqual([0, 2, 4, 7]);
    expect(pads('android', ANDROID_MD_BUTTON_HEIGHT)).toEqual([0, 2, 4, 4]);
  });

  it('without a gap the padding meets the floor as before', () => {
    expect(hitSlopFor(200, NEUTRAL_MD, FLOOR.ios)?.top).toBe(5);
    expect(hitSlopFor(200, NEUTRAL_MD, FLOOR.android)?.top).toBe(7);
  });

  it('caps each side by its own gap: a side without an adjacent tap target pads to the floor', () => {
    expect(hitSlopFor(200, NEUTRAL_MD, FLOOR.ios, {bottom: 8})).toEqual({
      top: 5,
      bottom: 4,
      left: 0,
      right: 0,
    });
    expect(hitSlopFor(24, 24, FLOOR.ios, {left: 0, right: 16})).toEqual({
      top: 10,
      bottom: 10,
      left: 0,
      right: 8,
    });
  });
});

describe('Button hitSlop in place', () => {
  type Measure = (
    callback: (x: number, y: number, w: number, h: number) => void,
  ) => void;
  type Slop = {top: number; bottom: number; left: number; right: number};
  // The test renderer's View stand-in measures nothing. Its class gets a measure that reports a Neutral md Button's
  // frame (`width` wide) for one render, so useHitSlop pads from that frame as it does after a real layout.
  const viewClassOf = (t: ReactTestRenderer, id: string) => {
    let view: ReactTestInstance | null = findByTestID(t.root, id);
    while (
      view &&
      !(
        view.instance &&
        typeof (view.instance as {measure?: unknown}).measure === 'function'
      )
    ) {
      view = view.parent;
    }
    return Object.getPrototypeOf(view!.instance) as {measure: Measure};
  };
  const slopsOf = (
    node: React.ReactElement,
    ids: readonly string[],
    os: 'ios' | 'android' = 'ios',
    width = 200,
  ): Array<Slop | undefined> => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    let t: ReactTestRenderer | undefined;
    act(() => {
      t = renderer.create(themedElement(node));
    });
    const viewClass = viewClassOf(t!, ids[0]!);
    act(() => t!.unmount());
    const own = Object.getOwnPropertyDescriptor(viewClass, 'measure');
    viewClass.measure = callback => callback(0, 0, width, NEUTRAL_MD);
    try {
      act(() => {
        t = renderer.create(themedElement(node));
      });
      // The pressable carrying the padding wraps the Button's host view.
      const slop = (id: string) => {
        let found: ReactTestInstance | null = findByTestID(t!.root, id);
        while (found && found.props.hitSlop === undefined) {
          found = found.parent;
        }
        return found?.props.hitSlop as Slop | undefined;
      };
      const result = ids.map(slop);
      act(() => t!.unmount());
      return result;
    } finally {
      if (own) {
        Object.defineProperty(viewClass, 'measure', own);
      } else {
        delete (viewClass as {measure?: Measure}).measure;
      }
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  };
  const FULL: Slop = {top: 5, bottom: 5, left: 0, right: 0};
  const button = (id: string) => (
    <Button id={id} label={id} onClick={() => undefined} />
  );

  it('two Buttons in a VStack with gap step 2 (8) pad 4 toward each other and to the floor on their outer sides, on iOS and Android', () => {
    const pair = (
      <VStack gap={2}>
        {button('open')}
        {button('cancel')}
      </VStack>
    );
    for (const os of ['ios', 'android'] as const) {
      const [open, cancel] = slopsOf(pair, ['open', 'cancel'], os);
      expect(open!.bottom).toBe(4);
      expect(cancel!.top).toBe(4);
      expect(open!.bottom + cancel!.top).toBeLessThanOrEqual(8);
    }
    // The floor is read when the module loads (44 under the test runner).
    const [open, cancel] = slopsOf(pair, ['open', 'cancel']);
    expect(open!.top).toBe(5);
    expect(cancel!.bottom).toBe(5);
  });

  it('two Buttons in one Fragment are two neighbours', () => {
    const [open, cancel] = slopsOf(
      <VStack gap={2}>
        <>
          {button('open')}
          {button('cancel')}
        </>
      </VStack>,
      ['open', 'cancel'],
    );
    expect(open).toEqual({...FULL, bottom: 4});
    expect(cancel).toEqual({...FULL, top: 4});
  });

  it('an HStack caps the facing horizontal sides of two narrow Buttons', () => {
    const [first, second] = slopsOf(
      <HStack gap={2}>
        {button('first')}
        {button('second')}
      </HStack>,
      ['first', 'second'],
      'ios',
      24,
    );
    expect(first).toEqual({top: 5, bottom: 5, left: 10, right: 4});
    expect(second).toEqual({top: 5, bottom: 5, left: 4, right: 10});
  });

  it('a wide gap (step 5) lets adjacent Buttons pad to the floor', () => {
    expect(
      slopsOf(
        <VStack gap={5}>
          {button('open')}
          {button('cancel')}
        </VStack>,
        ['open', 'cancel'],
      ),
    ).toEqual([FULL, FULL]);
  });

  it('a Button beside text, nested in a Card or a View, alone, or outside a stack pads to the floor', () => {
    expect(
      slopsOf(
        <VStack gap={1}>
          <Text>Words</Text>
          {button('open')}
        </VStack>,
        ['open'],
      ),
    ).toEqual([FULL]);
    expect(
      slopsOf(
        <VStack>
          <Card>{button('open')}</Card>
          {button('cancel')}
        </VStack>,
        ['open', 'cancel'],
      ),
    ).toEqual([FULL, FULL]);
    expect(
      slopsOf(
        <VStack gap={0}>
          {button('outer')}
          <View>
            {button('open')}
            {button('cancel')}
          </View>
        </VStack>,
        ['outer', 'open', 'cancel'],
      ),
    ).toEqual([FULL, FULL, FULL]);
    expect(
      slopsOf(<VStack gap={0}>{button('open')}</VStack>, ['open']),
    ).toEqual([FULL]);
    expect(slopsOf(button('open'), ['open'])).toEqual([FULL]);
  });

  it("a vertical ButtonGroup's members pad nothing into each other (they touch)", () => {
    const [first, middle, last] = slopsOf(
      <ButtonGroup label="Actions" orientation="vertical">
        {button('first')}
        {button('middle')}
        {button('last')}
      </ButtonGroup>,
      ['first', 'middle', 'last'],
    );
    expect(first).toEqual({...FULL, bottom: 0});
    expect(middle).toBeUndefined();
    expect(last).toEqual({...FULL, top: 0});
  });
});
