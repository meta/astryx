// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * StatusDot. These tests check what the view tree sets (fills, the pulse, accessibility properties), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Animated} from 'react-native';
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
import {findByTestID, iconTint, isIconGlyph} from '../../test/tree';
import {targetAuditRegistry} from '../internal/a11y';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {StatusDot} from './StatusDot';
import {STATUS_DOT_CONTRACT} from './StatusDot.contract';
import {DOT_SIZE} from './StatusDot.styles';
import {examples} from './StatusDot.examples';
import {wireColor} from '../Vector/internal/encode';
import {SurroundingText} from '../internal/surroundingText';
import {
  contrastOf,
  hueOf,
  indicatorFill,
  indicatorFillFor,
  NON_TEXT_CONTRAST,
} from '../theme/contrast';
import {ASTRYX_THEMES} from '../theme/generated/themes';
import {neutralTheme} from '../theme/generated/neutralTheme';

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
  const root = findByTestID(tree.root, 'd');
  return {tree, root, a: a as Astryx};
}

/** Host views painted with a background colour under the root (the dot, and the halo while pulsing). */
const painted = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      flattenedStyle(node).backgroundColor !== undefined,
    {deep: true},
  );

describe('StatusDot', () => {
  it('web parity: an 8 dp circle (core DOT_SIZE, borderRadius 50%, drawn as half the side)', () => {
    const {root, a} = render(<StatusDot id="d" variant="accent" label="New" />);
    expect(flattenedStyle(root).width).toBe(a.scaled(DOT_SIZE));
    expect(
      painted(root).map(node => flattenedStyle(node).borderRadius),
    ).toEqual([a.scaled(DOT_SIZE) / 2]);
  });

  it('stays round at every text size: the radius is half the grown side, on the dot and its pulse halo (a percentage drew a square at large sizes)', () => {
    for (const textScale of [1, 1.6, 3.1]) {
      let a: Astryx | undefined;
      const tree = renderWithTheme(
        <>
          <StatusDot id="d" variant="accent" label="Unread" isPulsing />
          <StatusDot id="i" variant="success" label="Done" icon="check" />
          <Probe onValue={value => (a = value)} />
        </>,
        {textScale},
      );
      const dot = findByTestID(tree.root, 'd');
      const side = flattenedStyle(dot).width as number;
      expect(side).toBe(a!.scaled(DOT_SIZE));
      expect(flattenedStyle(dot).height).toBe(side);
      for (const layer of painted(dot)) {
        expect(flattenedStyle(layer).borderRadius).toBe(side / 2);
      }
      const withIcon = findByTestID(tree.root, 'i');
      const iconSide = flattenedStyle(withIcon).width as number;
      expect(
        painted(withIcon).map(node => flattenedStyle(node).borderRadius),
      ).toEqual([iconSide / 2]);
      act(() => tree.unmount());
    }
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: variant and label required; not pulsing by default', () => {
    expect(STATUS_DOT_CONTRACT.core.variant).toMatchObject({
      required: true,
      values: ['success', 'warning', 'error', 'accent', 'neutral'],
    });
    expect(STATUS_DOT_CONTRACT.core.label?.required).toBe(true);
    expect(STATUS_DOT_CONTRACT.core.isPulsing?.default).toBe(false);
    const {root, a} = render(
      <StatusDot id="d" variant="success" label="Online" />,
    );
    expect(flattenedStyle(root)).toMatchObject({
      width: a.scaled(DOT_SIZE),
      height: a.scaled(DOT_SIZE),
    });
    expect(painted(root)).toHaveLength(1);
  });

  it('sets no cross-axis alignment of its own, so the owner row places it (first line of a multi-line row)', () => {
    const {root} = render(
      <StatusDot id="d" variant="success" label="Online" />,
    );
    expect(flattenedStyle(root).alignSelf).toBeUndefined();
    expect(flattenedStyle(root).flexShrink).toBe(0);
  });

  it('each variant fills with its semantic colour (reaching 3:1 on the page and surface: indicatorFill); an icon is drawn in its on-colour at xsm on the token colour', () => {
    const {a} = render(<StatusDot id="d" variant="success" label="x" />);
    const c = a.tokens.color;
    const fills = {
      success: c.success,
      warning: c.warning,
      error: c.error,
      accent: c.accent,
      neutral: c.iconSecondary,
    } as const;
    for (const [variant, fill] of Object.entries(fills)) {
      const {root} = render(
        <StatusDot id="d" variant={variant as keyof typeof fills} label="x" />,
      );
      expect(flattenedStyle(painted(root)[0]!).backgroundColor).toBe(
        indicatorFill(a, fill),
      );
    }
    const withIcon = render(
      <StatusDot id="d" variant="error" label="Offline" icon="close" />,
    );
    expect(flattenedStyle(withIcon.root).width).toBe(
      a.scaled(a.tokens.space.s4),
    );
    const icon = withIcon.root.findAll(node => isIconGlyph(node), {deep: true});
    expect(icon).toHaveLength(1);
    expect(iconTint(icon[0]!)).toBe(wireColor(c.onError));
    expect(flattenedStyle(icon[0]!)).toMatchObject({width: a.scaled(12)});
    expect(icon[0]!.props.accessibilityElementsHidden).toBe(true);
  });

  it("non-text contrast: every variant's plain dot reaches 3:1 on the page and the surface in every theme and mode; the token colour where it already does (Neutral light's amber warning, 1.3:1 on white, is darkened; its token is unchanged)", () => {
    for (const {name, theme} of ASTRYX_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const c = theme[mode].color;
        const tokens = {
          success: c.success,
          warning: c.warning,
          error: c.error,
          accent: c.accent,
          neutral: c.iconSecondary,
        } as const;
        for (const [variant, token] of Object.entries(tokens)) {
          const tree = renderWithTheme(
            <StatusDot
              id="d"
              variant={variant as keyof typeof tokens}
              label="x"
            />,
            {theme: name, mode},
          );
          const fill = flattenedStyle(painted(findByTestID(tree.root, 'd'))[0]!)
            .backgroundColor as string;
          const worst = Math.min(
            contrastOf(fill, c.backgroundBody)!,
            contrastOf(fill, c.backgroundSurface)!,
          );
          expect([name, mode, variant, worst >= NON_TEXT_CONTRAST]).toEqual([
            name,
            mode,
            variant,
            true,
          ]);
          if (
            Math.min(
              contrastOf(token, c.backgroundBody)!,
              contrastOf(token, c.backgroundSurface)!,
            ) >= NON_TEXT_CONTRAST
          ) {
            expect([name, mode, variant, fill]).toEqual([
              name,
              mode,
              variant,
              token,
            ]);
          }
        }
      }
    }
    // The status keeps its meaning: a darkened dot keeps its token's hue (red stays red, amber amber), so success, warning
    // and error stay distinct (Y2K light's pastels mixed toward its brown text came out as one dusty brown).
    for (const {name, theme} of ASTRYX_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const c = theme[mode].color;
        for (const key of ['success', 'warning', 'error'] as const) {
          const token = hueOf(c[key], c.backgroundSurface)!;
          if (token[1] < 0.2) {
            continue;
          }
          const drawn = hueOf(
            indicatorFillFor(c, c[key]),
            c.backgroundSurface,
          )!;
          const gap = Math.abs(((drawn[0] - token[0] + 540) % 360) - 180);
          expect([name, mode, key, gap <= 6]).toEqual([name, mode, key, true]);
        }
      }
    }
    const light = neutralTheme.light.color;
    expect(contrastOf(light.warning, light.backgroundSurface)!).toBeLessThan(2);
    expect(indicatorFillFor(light, light.warning)).not.toBe(light.warning);
    // With an icon: the same derived fill, its ink re-chosen against it (≥ 3:1), in every theme and mode (Y2K light's
    // Offline and Degraded icon dots were pastel on white).
    for (const {name, theme} of ASTRYX_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const c = theme[mode].color;
        for (const variant of [
          'success',
          'warning',
          'error',
          'accent',
          'neutral',
        ] as const) {
          const tree = renderWithTheme(
            <StatusDot id="i" variant={variant} label="x" icon="close" />,
            {theme: name, mode},
          );
          const dot = findByTestID(tree.root, 'i');
          const fill = flattenedStyle(painted(dot)[0]!)
            .backgroundColor as string;
          const ink = dot.findAllByType(SurroundingText)[0]!.props
            .color as string;
          expect([
            name,
            mode,
            variant,
            Math.min(
              contrastOf(fill, c.backgroundBody)!,
              contrastOf(fill, c.backgroundSurface)!,
            ) >= NON_TEXT_CONTRAST,
          ]).toEqual([name, mode, variant, true]);
          expect([
            name,
            mode,
            variant,
            contrastOf(ink, fill)! >= NON_TEXT_CONTRAST,
          ]).toEqual([name, mode, variant, true]);
        }
      }
    }
  });

  it('isPulsing: a halo animates; Reduce Motion removes it', () => {
    const loop = jest.spyOn(Animated, 'loop');
    const {root} = render(
      <StatusDot id="d" variant="error" label="Incident" isPulsing />,
    );
    expect(painted(root)).toHaveLength(2);
    expect(loop).toHaveBeenCalledTimes(1);
    act(() => fakeAccessibilityInfo.set('reduceMotion', true));
    expect(painted(root)).toHaveLength(1);
    loop.mockRestore();
  });

  it('tooltip: a long-press target with the words as the hint, padded and audited', () => {
    const before = targetAuditRegistry.size();
    const {tree, root} = render(
      <StatusDot
        id="d"
        variant="neutral"
        label="Away"
        tooltip="Last seen 2 hours ago"
      />,
    );
    expect(
      tree.root.findAll(node => typeof node.props.onLongPress === 'function'),
    ).not.toHaveLength(0);
    expectAccessible(root, {
      role: 'image',
      label: 'Away',
      hint: 'Last seen 2 hours ago',
    });
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
    const plain = render(<StatusDot id="d" variant="neutral" label="Away" />);
    expect(
      plain.tree.root.findAll(
        node => typeof node.props.onLongPress === 'function',
      ),
    ).toHaveLength(0);
    expect(plain.root.props.accessibilityHint).toBeUndefined();
    // A tooltip that repeats the label adds no hint.
    expect(
      render(<StatusDot id="d" variant="neutral" label="Away" tooltip="Away" />)
        .root.props.accessibilityHint,
    ).toBeUndefined();
  });

  it('base props: id → testID + nativeID on the dot; isHidden hides it', () => {
    expect(
      render(<StatusDot id="d" variant="success" label="x" />).root.props
        .nativeID,
    ).toBe('d');
    const hidden = render(
      <StatusDot id="d" variant="success" label="x" isHidden />,
    ).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: one image element named by label', () => {
    const {tree, root} = render(
      <StatusDot id="d" variant="warning" label="Degraded" icon="warning" />,
    );
    expectAccessible(root, {
      role: 'image',
      label: 'Degraded',
      accessible: true,
    });
    expectSingleFocusable(tree.root);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(
      <StatusDot variant="success" label="Online" />,
    );
    act(() =>
      tree.update(themedElement(<StatusDot variant="error" label="Offline" />)),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<StatusDot id="d" variant="success" label="x" />, root =>
      painted(findByTestID(root, 'd')),
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<StatusDot id="d" variant="accent" label="x" />);
    });
    expect(findByTestID(tree!.root, 'd')).toBeTruthy();
  });
});
