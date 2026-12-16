// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A Button's touch padding between neighbours in a stack: each side pads at most half the gap to the next control, so
 * stacked Buttons never share touch area at any gap, and each pads as far toward the floor as the gap allows. Without a
 * known neighbour the padding meets the floor as before.
 */
import React from 'react';
import {Platform, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {themedElement} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {HStack} from '../HStack/HStack';
import {useNeighbourGap, type NeighbourGap} from '../internal/neighbourGap';
import {hitSlopFor} from '../platform/hitTarget';
import {Stack} from '../Stack/Stack';
import {useAstryx} from '../theme/useAstryx';
import {VStack} from '../VStack/VStack';
import {Button} from './Button';
import {ANDROID_MD_BUTTON_HEIGHT} from './Button.styles';

const FLOOR = {ios: 44, android: 48} as const;
const NEUTRAL_MD = 34.33;
const GAPS = [0, 4, 8, 16] as const;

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
        const between: NeighbourGap = {horizontal: gap, vertical: gap};
        const slop = hitSlopFor(200, height, floor, between);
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
        gap =>
          hitSlopFor(200, height, FLOOR[os], {horizontal: gap, vertical: gap})
            ?.top ?? 0,
      );
    expect(pads('ios', NEUTRAL_MD)).toEqual([0, 2, 4, 5]);
    expect(pads('android', NEUTRAL_MD)).toEqual([0, 2, 4, 7]);
    expect(pads('android', ANDROID_MD_BUTTON_HEIGHT)).toEqual([0, 2, 4, 4]);
  });

  it('without a gap the padding meets the floor as before', () => {
    expect(hitSlopFor(200, NEUTRAL_MD, FLOOR.ios)?.top).toBe(5);
    expect(hitSlopFor(200, NEUTRAL_MD, FLOOR.android)?.top).toBe(7);
  });
});

describe('the gap a stack publishes to its children', () => {
  type Seen = {gap: NeighbourGap | undefined; s4: number};
  function Probe({onValue}: {onValue: (seen: Seen) => void}) {
    const a = useAstryx();
    onValue({gap: useNeighbourGap(), s4: a.tokens.space.s4});
    return null;
  }
  const seenIn = (node: (probe: React.ReactElement) => React.ReactElement) => {
    let seen: Seen | undefined;
    let t: ReactTestRenderer | undefined;
    act(() => {
      t = renderer.create(
        themedElement(node(<Probe onValue={value => (seen = value)} />)),
      );
    });
    act(() => t!.unmount());
    return seen!;
  };

  it('a VStack gives its children its gap vertically; the other axis has no known neighbour', () => {
    const seen = seenIn(probe => (
      <VStack gap={4}>
        {probe}
        <Text>next</Text>
      </VStack>
    ));
    expect(seen.gap).toEqual({horizontal: undefined, vertical: seen.s4});
  });

  it('an HStack gives its children its gap horizontally', () => {
    const seen = seenIn(probe => (
      <HStack gap={4}>
        {probe}
        <Text>next</Text>
      </HStack>
    ));
    expect(seen.gap).toEqual({horizontal: seen.s4, vertical: undefined});
  });

  it('a stack without a gap gives 0 (its children touch); a wrapping stack gives its gap on both axes', () => {
    const touching = seenIn(probe => (
      <VStack>
        {probe}
        <Text>next</Text>
      </VStack>
    ));
    expect(touching.gap?.vertical).toBe(0);
    const wrapping = seenIn(probe => (
      <Stack direction="horizontal" wrap="wrap" gap={4}>
        {probe}
        <Text>next</Text>
      </Stack>
    ));
    expect(wrapping.gap).toEqual({
      horizontal: wrapping.s4,
      vertical: wrapping.s4,
    });
  });

  it('a lone child has no known neighbour; outside any stack there is no gap at all', () => {
    const lone = seenIn(probe => <VStack gap={0}>{probe}</VStack>);
    expect(lone.gap).toEqual({horizontal: undefined, vertical: undefined});
    expect(seenIn(probe => probe).gap).toBeUndefined();
  });
});

describe('Button hitSlop in place', () => {
  type Measure = (
    callback: (x: number, y: number, w: number, h: number) => void,
  ) => void;
  // The test renderer's View stand-in measures nothing. Its class gets a measure that reports a Neutral md Button's
  // frame for one render, so useHitSlop pads from that frame as it does after a real layout.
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
    os: 'ios' | 'android',
    node: React.ReactElement,
    ids: readonly string[] = ['open', 'cancel'],
  ) => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    let t: ReactTestRenderer | undefined;
    act(() => {
      t = renderer.create(themedElement(node));
    });
    const viewClass = viewClassOf(t!, ids[0]!);
    act(() => t!.unmount());
    const own = Object.getOwnPropertyDescriptor(viewClass, 'measure');
    viewClass.measure = callback => callback(0, 0, 200, NEUTRAL_MD);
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
        return (found?.props.hitSlop as {bottom: number} | undefined)?.bottom;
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
  const pair = (gap: 2 | 5) => (
    <VStack gap={gap}>
      <Button id="open" label="Open" onClick={() => undefined} />
      <Button id="cancel" label="Cancel" onClick={() => undefined} />
    </VStack>
  );

  it('two Neutral md Buttons in a VStack with gap step 2 (8) pad 4 toward each other on iOS and Android', () => {
    expect(slopsOf('ios', pair(2))).toEqual([4, 4]);
    expect(slopsOf('android', pair(2))).toEqual([4, 4]);
  });

  // The floor is read when the module loads (44 under the test runner); the tiling cases above cover Android's 48.
  it('a VStack with a wide gap (step 5) lets them pad to the floor', () => {
    expect(slopsOf('ios', pair(5))).toEqual([5, 5]);
  });

  it('a Button outside a stack, or alone in one, pads to the floor as before', () => {
    const alone = <Button id="open" label="Open" onClick={() => undefined} />;
    expect(slopsOf('ios', alone, ['open'])).toEqual([5]);
    expect(
      slopsOf(
        'ios',
        <VStack gap={0}>
          <Button id="open" label="Open" onClick={() => undefined} />
        </VStack>,
        ['open'],
      ),
    ).toEqual([5]);
  });
});
