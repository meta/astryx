// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Skeleton. These tests check what the view tree sets (fill, size, radius, the pulse, accessibility properties),
 * not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Animated} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {composite, contrastOver} from '../../test/contrast';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
  type FixtureThemeName,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Skeleton} from './Skeleton';
import {SKELETON_CONTRACT} from './Skeleton.contract';
import {SKELETON_OPACITY} from './Skeleton.styles';
import {examples} from './Skeleton.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  const root = findByTestID(tree.root, 's');
  return {tree, root, style: flattenedStyle(root), a: a as Astryx};
}

describe('Skeleton', () => {
  it('web parity: rests at core opacity 0.25 and pulses up to 0.925', () => {
    expect(SKELETON_OPACITY).toEqual({rest: 0.25, peak: 0.925, still: 0.6});
    const {tree} = render(<Skeleton id="s" />);
    expect(flattenedStyle(findByTestID(tree.root, 's')).opacity).toBe(
      SKELETON_OPACITY.rest,
    );
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: radius projects core steps; width/height are dp (type overrides)', () => {
    expect(SKELETON_CONTRACT.core.radius?.values).toEqual([
      '0',
      '1',
      '2',
      '3',
      '4',
      'none',
      'rounded',
    ]);
    expect(SKELETON_CONTRACT.typeOverrides).toEqual(['width', 'height']);
    expect(SKELETON_CONTRACT.core.index?.default).toBe(0);
  });

  it('defaults: fills its parent with the skeleton colour at radius step 3 (container)', () => {
    const {style, a} = render(<Skeleton id="s" />);
    expect(style).toMatchObject({
      width: '100%',
      height: '100%',
      backgroundColor: a.tokens.color.skeleton,
      borderRadius: a.tokens.radius.container,
    });
  });

  it('edge: a hairline keeps the placeholder visible on muted, body and card surfaces in every theme and mode', () => {
    // Round-5 review: Neutral light's skeleton colour equals its muted and body fills, so the block vanished on a muted stage.
    for (const theme of ['neutral', 'y2k', 'default'] as FixtureThemeName[]) {
      for (const mode of ['light', 'dark'] as const) {
        let a: Astryx | undefined;
        const tree = renderWithTheme(
          <>
            <Skeleton id="s" width={40} height={12} />
            <Probe onValue={value => (a = value)} />
          </>,
          {theme, mode},
        );
        const c = a!.tokens.color;
        expect(flattenedStyle(findByTestID(tree.root, 's'))).toMatchObject({
          backgroundColor: c.skeleton,
          borderColor: c.borderEmphasized,
          borderWidth: a!.tokens.size.borderWidth,
        });
        for (const surface of [
          c.backgroundMuted,
          c.backgroundBody,
          c.backgroundCard,
        ]) {
          const bg = composite(c.backgroundBody, surface);
          const edge = Math.max(
            contrastOver(c.skeleton, bg),
            contrastOver(c.borderEmphasized, bg),
          );
          expect({theme, mode, surface, readable: edge >= 1.25}).toEqual({
            theme,
            mode,
            surface,
            readable: true,
          });
        }
        act(() => tree.unmount());
      }
    }
  });

  it('size in dp and every radius step maps to a radius token', () => {
    const {a} = render(<Skeleton id="s" />);
    expect(
      render(<Skeleton id="s" width={320} height={80} />).style,
    ).toMatchObject({width: 320, height: 80});
    const r = a.tokens.radius;
    // Core Skeleton `radiusStyles`: none → 0, steps 3 and 4 both `radius.container`.
    const steps = {
      none: 0,
      '0': r.none,
      '1': r.inner,
      '2': r.element,
      '3': r.container,
      '4': r.container,
      rounded: r.full,
    } as const;
    for (const [radius, value] of Object.entries(steps)) {
      expect(
        render(<Skeleton id="s" radius={radius as keyof typeof steps} />).style
          .borderRadius,
      ).toBe(value);
    }
  });

  it('pulses after a delay staggered by index; stops under Reduce Motion', () => {
    const loop = jest.spyOn(Animated, 'loop');
    const start = jest.fn();
    const stop = jest.fn();
    loop.mockImplementation(
      () =>
        ({
          start,
          stop,
          reset: jest.fn(),
        }) as unknown as Animated.CompositeAnimation,
    );
    const {a, tree} = render(<Skeleton id="s" index={2} />);
    const {medium, fast} = a.tokens.motion;
    act(() => jest.advanceTimersByTime(medium + fast * 2 - 1));
    expect(start).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(start).toHaveBeenCalledTimes(1);
    act(() => fakeAccessibilityInfo.set('reduceMotion', true));
    expect(stop).toHaveBeenCalledTimes(1);
    // Still under Reduce Motion: the middle of the pulse, not core's trough (A3 #74: invisible on a light surface).
    expect(flattenedStyle(findByTestID(tree.root, 's')).opacity).toBe(
      SKELETON_OPACITY.still,
    );
    loop.mockClear();
    act(() => jest.advanceTimersByTime(medium * 10));
    expect(loop).not.toHaveBeenCalled();
    act(() => tree.unmount());
    loop.mockRestore();
  });

  it('base props: id → testID + nativeID; isHidden hides it', () => {
    expect(render(<Skeleton id="s" />).root.props.nativeID).toBe('s');
    expect(render(<Skeleton id="s" isHidden />).style.display).toBe('none');
  });

  it('accessibility: decorative, never a screen-reader element', () => {
    const {tree, root} = render(<Skeleton id="s" />);
    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(root.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(focusableNodes(tree.root)).toHaveLength(0);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<Skeleton />);
    act(() => tree.update(themedElement(<Skeleton index={1} />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Skeleton id="s" width={40} height={40} />,
      root => [findByTestID(root, 's')],
      {allowEqual: ['width', 'height', 'opacity']},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Skeleton id="s" />);
    });
    expect(findByTestID(tree!.root, 's')).toBeTruthy();
  });
});
