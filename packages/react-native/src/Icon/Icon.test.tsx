// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Icon. These tests check what the view tree sets (image source, tint, size, accessibility properties), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible, focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  ALL_FIXTURE_THEMES,
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {ADDITION_ICON_NAMES} from '../icons/registry';
import {
  findByTestID,
  glyphScene,
  iconGlyphs,
  iconTint,
  queryByTestID,
} from '../../test/tree';
import {createRecordingPlatform} from '../../test/capabilities';
import {
  resetPlatformForTesting,
  setViewRegisteredForTesting,
  VECTOR_VIEW_NAME,
} from '../../platform/src/testing/index';
import {wireColor} from '../Vector/internal/encode';
import {
  ICON_GLYPHS,
  ICON_WEIGHT_STROKE,
  THEME_ICON_GLYPHS,
} from '../icons/glyphs';
import {InternationalizationProvider} from '../i18n/InternationalizationProvider';
import {IconFrameContext} from '../internal/iconFrame';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {AstryxProvider} from '../theme/AstryxProvider';
import {defaultTheme} from '../theme/generated/defaultTheme';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Icon} from './Icon';
import {ICON_CONTRACT} from './Icon.contract';
import {examples} from './Icon.examples';
import {ICON_SIZE_DP} from './Icon.styles';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderIcon(
  node: React.ReactElement,
  options: Parameters<typeof renderWithTheme>[1] = {},
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
    options,
  );
  return {tree, icon: queryByTestID(tree.root, 'i'), a: a as Astryx};
}

afterEach(() => {
  // A test that installs the recording platform (or takes the vector view away) hands the next test the default view back.
  resetPlatformForTesting();
});

describe('Icon', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it("contract: draws the name's glyph through the platform vector view, md and iconPrimary by default; the scene is the glyph in the icon colour at Lucide's stroke", () => {
    expect(ICON_CONTRACT.core.color?.default).toBe('inherit');
    const {icon, a} = renderIcon(<Icon id="i" icon="search" />);
    expect(typeof icon!.props.scene).toBe('string');
    expect(flattenedStyle(icon!)).toMatchObject({
      width: a.scaled(ICON_SIZE_DP.md),
      height: a.scaled(ICON_SIZE_DP.md),
    });
    const scene = glyphScene(icon!);
    expect(scene.viewBox).toEqual([0, 0, 24, 24]);
    expect(scene.shapes.map(shape => shape.path)).toEqual(
      ICON_GLYPHS.search!.shapes.map(shape => shape.path),
    );
    for (const shape of scene.shapes) {
      expect(shape).toMatchObject({
        stroke: wireColor(a.tokens.color.iconPrimary),
        strokeWidth: ICON_WEIGHT_STROKE.regular,
        strokeCap: 'round',
        strokeJoin: 'round',
      });
    }
    expect(scene.shapes.some(shape => shape.fill !== undefined)).toBe(false);
    // A filled glyph fills with the icon colour.
    const filled = glyphScene(
      renderIcon(<Icon id="i" icon="heartFill" />).icon!,
    );
    expect(
      filled.shapes.some(
        shape => shape.fill === wireColor(a.tokens.color.iconPrimary),
      ),
    ).toBe(true);
  });

  it("weight: the prop, else the theme's native.iconWeight, else regular — the stroke width in the 24-unit box scales by it", () => {
    const strokes = (node: ReturnType<typeof renderIcon>['icon']) =>
      glyphScene(node!).shapes.map(shape => shape.strokeWidth);
    expect(
      strokes(renderIcon(<Icon id="i" icon="check" weight="bold" />).icon),
    ).toEqual([ICON_WEIGHT_STROKE.bold]);
    expect(
      strokes(renderIcon(<Icon id="i" icon="check" weight="medium" />).icon),
    ).toEqual([ICON_WEIGHT_STROKE.medium]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <AstryxProvider
          theme={{
            ...neutralTheme,
            native: {...neutralTheme.native, iconWeight: 'bold'},
          }}
          textScaleOverride={1}>
          <Icon id="i" icon="check" />
          <Icon id="j" icon="check" weight="regular" />
        </AstryxProvider>,
      );
    });
    expect(
      glyphScene(findByTestID(tree!.root, 'i')).shapes[0]!.strokeWidth,
    ).toBe(ICON_WEIGHT_STROKE.bold);
    expect(
      glyphScene(findByTestID(tree!.root, 'j')).shapes[0]!.strokeWidth,
    ).toBe(ICON_WEIGHT_STROKE.regular);
    act(() => tree!.unmount());
    expect(ICON_CONTRACT.core.weight).toMatchObject({
      kind: 'enum',
      values: ['regular', 'medium', 'bold'],
    });
    expect(ICON_CONTRACT.divergesFromUpstream).toContain('weight');
  });

  it('the scene reaches the native view once per glyph, colour and weight (the recording platform reads it)', () => {
    const {vector} = createRecordingPlatform();
    renderIcon(<Icon id="i" icon="close" color="error" />);
    expect(vector.scenes).toHaveLength(1);
    expect(
      vector
        .last()
        .shapes.every(
          shape => shape.type !== 'group' && shape.stroke !== undefined,
        ),
    ).toBe(true);
  });

  it('contract: size — explicit wins, then the owner slot size, then md; grows with the text size', () => {
    for (const size of ['xsm', 'sm', 'md', 'lg'] as const) {
      expect(
        flattenedStyle(
          renderIcon(<Icon id="i" icon="check" size={size} />).icon!,
        ).width,
      ).toBe(ICON_SIZE_DP[size]);
    }
    expect(
      flattenedStyle(
        renderIcon(
          <SlotSizeContext.Provider value="sm">
            <Icon id="i" icon="check" />
          </SlotSizeContext.Provider>,
        ).icon!,
      ).width,
    ).toBe(ICON_SIZE_DP.sm);
    expect(
      flattenedStyle(
        renderIcon(
          <SlotSizeContext.Provider value="sm">
            <Icon id="i" icon="check" size="lg" />
          </SlotSizeContext.Provider>,
        ).icon!,
      ).width,
    ).toBe(ICON_SIZE_DP.lg);
    const large = renderIcon(<Icon id="i" icon="check" />, {textScale: 2});
    expect(flattenedStyle(large.icon!).width).toBe(
      large.a.scaled(ICON_SIZE_DP.md),
    );
    expect(large.a.scaled(ICON_SIZE_DP.md)).toBeGreaterThan(ICON_SIZE_DP.md);
  });

  it('an owner’s fixed icon frame (a tab bar) sets the side at any text size; a smaller explicit size still wins', () => {
    const framed = (node: React.ReactElement, textScale = 1) =>
      renderIcon(
        <IconFrameContext.Provider value={28}>
          {node}
        </IconFrameContext.Provider>,
        {textScale},
      );
    expect(
      flattenedStyle(framed(<Icon id="i" icon="check" />).icon!),
    ).toMatchObject({width: 28, height: 28});
    expect(
      flattenedStyle(framed(<Icon id="i" icon="check" />, 6).icon!),
    ).toMatchObject({width: 28, height: 28});
    expect(
      flattenedStyle(framed(<Icon id="i" icon="check" size="sm" />).icon!)
        .width,
    ).toBe(ICON_SIZE_DP.sm);
    expect(
      flattenedStyle(framed(<Icon id="i" icon="check" size="sm" />, 6).icon!)
        .width,
    ).toBe(28);
  });

  describe('scalesWithText (a fixed-size control, e.g. a 48 pt floating map control, at AX5 ≈ 3.1× text)', () => {
    const AX5 = 3.1;
    it('default (unset or true): the glyph grows with the text size at AX5', () => {
      for (const node of [
        <Icon id="i" icon="search" size="md" />,
        <Icon id="i" icon="search" size="md" scalesWithText />,
      ]) {
        const {icon, a} = renderIcon(node, {textScale: AX5});
        expect(a.scaled(ICON_SIZE_DP.md)).toBeGreaterThan(48);
        expect(flattenedStyle(icon!)).toMatchObject({
          width: a.scaled(ICON_SIZE_DP.md),
          height: a.scaled(ICON_SIZE_DP.md),
        });
      }
    });
    it('false: every size keeps its nominal side at AX5, the same as at the default text size; the slot size applies too', () => {
      for (const size of ['xsm', 'sm', 'md', 'lg'] as const) {
        expect(
          flattenedStyle(
            renderIcon(
              <Icon id="i" icon="search" size={size} scalesWithText={false} />,
              {textScale: AX5},
            ).icon!,
          ),
        ).toMatchObject({
          width: ICON_SIZE_DP[size],
          height: ICON_SIZE_DP[size],
        });
        expect(
          flattenedStyle(
            renderIcon(
              <Icon id="i" icon="search" size={size} scalesWithText={false} />,
            ).icon!,
          ),
        ).toMatchObject({
          width: ICON_SIZE_DP[size],
          height: ICON_SIZE_DP[size],
        });
      }
      expect(
        flattenedStyle(
          renderIcon(
            <SlotSizeContext.Provider value="sm">
              <Icon id="i" icon="search" scalesWithText={false} />
            </SlotSizeContext.Provider>,
            {textScale: AX5},
          ).icon!,
        ).width,
      ).toBe(ICON_SIZE_DP.sm);
      // The glyph scene itself is unchanged (the view's side is the only difference).
      expect(
        glyphScene(
          renderIcon(<Icon id="i" icon="search" scalesWithText={false} />, {
            textScale: AX5,
          }).icon!,
        ).viewBox,
      ).toEqual([0, 0, 24, 24]);
    });
    it('inside an owner’s icon frame: unchanged — the frame decides either way', () => {
      const framed = (node: React.ReactElement) =>
        flattenedStyle(
          renderIcon(
            <IconFrameContext.Provider value={28}>
              {node}
            </IconFrameContext.Provider>,
            {textScale: AX5},
          ).icon!,
        );
      expect(
        framed(<Icon id="i" icon="check" scalesWithText={false} />),
      ).toMatchObject({width: 28, height: 28});
      expect(framed(<Icon id="i" icon="check" />)).toMatchObject({
        width: 28,
        height: 28,
      });
      expect(
        framed(<Icon id="i" icon="check" size="sm" scalesWithText={false} />)
          .width,
      ).toBe(framed(<Icon id="i" icon="check" size="sm" />).width);
    });
    it('contract: a boolean library addition, listed as a divergence from core', () => {
      expect(ICON_CONTRACT.core.scalesWithText).toMatchObject({
        kind: 'boolean',
        required: false,
      });
      expect(ICON_CONTRACT.divergesFromUpstream).toContain('scalesWithText');
    });
  });

  it('contract: colour — inherit takes the owner colour; each role reads its icon token (the scene paint)', () => {
    expect(
      iconTint(
        renderIcon(
          <SurroundingText color="#abcdefff">
            <Icon id="i" icon="check" />
          </SurroundingText>,
        ).icon!,
      ),
    ).toBe('#abcdefff');
    const {a} = renderIcon(<Icon id="i" icon="check" />);
    const c = a.tokens.color;
    const expected = {
      primary: c.iconPrimary,
      secondary: c.iconSecondary,
      tertiary: c.iconSecondary,
      disabled: c.iconDisabled,
      accent: c.iconAccent,
      info: c.iconInfo,
      success: c.iconSuccess,
      error: c.iconError,
      warning: c.iconWarning,
    };
    for (const [color, tint] of Object.entries(expected)) {
      expect(
        iconTint(
          renderIcon(
            <Icon id="i" icon="check" color={color as keyof typeof expected} />,
          ).icon!,
        ),
      ).toBe(wireColor(tint));
    }
  });

  it('mirrors directional names under right-to-left only', () => {
    const rtl = (name: 'chevronRight' | 'check') =>
      flattenedStyle(
        renderIcon(
          <InternationalizationProvider locale="ar" dir="rtl">
            <Icon id="i" icon={name} />
          </InternationalizationProvider>,
        ).icon!,
      ).transform;
    expect(rtl('chevronRight')).toEqual([{scaleX: -1}]);
    expect(rtl('check')).toBeUndefined();
    expect(
      flattenedStyle(renderIcon(<Icon id="i" icon="chevronRight" />).icon!)
        .transform,
    ).toBeUndefined();
  });

  it('resolution: an app-registered namespaced icon draws; an unregistered namespaced key renders nothing', () => {
    const asset = {uri: 'bold.png'};
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <AstryxProvider theme={neutralTheme} icons={{'richtext:bold': asset}}>
          <Icon id="i" icon="richtext:bold" />
        </AstryxProvider>,
      );
    });
    expect(findByTestID(tree!.root, 'i').props.source).toBe(asset);
    expect(renderIcon(<Icon id="i" icon="richtext:italic" />).icon).toBeNull();
  });

  it('resolution: a missing built-in name throws in development (FR17)', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      act(() => {
        renderer.create(
          <AstryxProvider
            theme={neutralTheme}
            nativeTheme={{icons: {search: {assetName: 'searchGlyph'}}}}>
            <Icon icon="search" />
          </AstryxProvider>,
        );
      }),
    ).toThrow('Astryx has no icon named "search"');
    error.mockRestore();
  });

  it('resolution: core default (also with no provider) and a custom theme draw the shared glyph table; a theme with its own glyph draws that one', () => {
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Icon id="i" icon="search" size="lg" />);
    });
    const paths = (node: renderer.ReactTestInstance) =>
      glyphScene(node).shapes.map(shape => shape.path);
    expect(paths(findByTestID(tree!.root, 'i'))).toEqual(
      ICON_GLYPHS.search!.shapes.map(shape => shape.path),
    );
    act(() => tree!.unmount());
    const icon = renderIcon(<Icon id="i" icon="search" size="lg" />, {
      theme: 'coreDefaults',
    }).icon!;
    expect(paths(icon)).toEqual(
      ICON_GLYPHS.search!.shapes.map(shape => shape.path),
    );
    expect(flattenedStyle(icon)).toMatchObject({
      width: ICON_SIZE_DP.lg,
      height: ICON_SIZE_DP.lg,
    });
    act(() => {
      tree = renderer.create(
        <AstryxProvider
          theme={{...defaultTheme, name: 'probe-without-icons'}}
          mode="light"
          textScaleOverride={1}>
          <Icon id="i" icon="search" size="lg" />
        </AstryxProvider>,
      );
    });
    expect(paths(findByTestID(tree!.root, 'i'))).toEqual(
      ICON_GLYPHS.search!.shapes.map(shape => shape.path),
    );
    act(() => tree!.unmount());
    // A theme's own glyph (generated from its icon registry where it differs from the shared table).
    const [themeName, glyphs] = Object.entries(THEME_ICON_GLYPHS)[0]!;
    const [name, glyph] = Object.entries(glyphs)[0]!;
    expect(glyph.shapes.map(shape => shape.path)).not.toEqual(
      ICON_GLYPHS[name]!.shapes.map(shape => shape.path),
    );
    expect(
      paths(
        renderIcon(<Icon id="i" icon={name as 'check'} />, {
          theme: themeName as 'stone',
        }).icon!,
      ),
    ).toEqual(glyph.shapes.map(shape => shape.path));
  });

  it('absent vector view: a built-in glyph draws nothing and warns once naming the view; an app image still draws', () => {
    resetPlatformForTesting();
    setViewRegisteredForTesting(VECTOR_VIEW_NAME, false);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(renderIcon(<Icon id="i" icon="search" />).icon).toBeNull();
    expect(renderIcon(<Icon id="i" icon="check" />).icon).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain('AstryxVectorView');
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <AstryxProvider
          theme={neutralTheme}
          icons={{'app:mark': {uri: 'mark.png'}}}>
          <Icon id="i" icon="app:mark" />
        </AstryxProvider>,
      );
    });
    expect(findByTestID(tree!.root, 'i').type).toBe('Image');
    act(() => tree!.unmount());
    warn.mockRestore();
  });

  it('base props: id → testID + nativeID on the image; isHidden hides it', () => {
    expect(renderIcon(<Icon id="i" icon="menu" />).icon!.props.nativeID).toBe(
      'i',
    );
    const hidden = renderIcon(
      <Icon id="i" icon="menu" label="Menu" isHidden />,
    ).icon!;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
    expect(hidden.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('accessibility: decorative by default (also for an empty label); a label makes it a named image', () => {
    const decorative = renderIcon(<Icon id="i" icon="clock" />);
    expectAccessible(decorative.icon!, {accessible: false});
    expect(decorative.icon!.props.accessibilityElementsHidden).toBe(true);
    expect(
      renderIcon(<Icon id="i" icon="clock" label="" />).icon!.props.accessible,
    ).toBe(false);
    const named = renderIcon(<Icon id="i" icon="error" label="Failed" />);
    expectAccessible(named.icon!, {
      role: 'image',
      label: 'Failed',
      accessible: true,
    });
    expect(focusableNodes(named.tree.root)).toHaveLength(1);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<Icon icon="check" />);
    act(() => tree.update(themedElement(<Icon icon="close" label="Close" />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k tint differently (core sizes are fixed dp in every theme)', () => {
    const neutral = renderIcon(
      <Icon id="i" icon="search" color="secondary" />,
      {theme: 'neutral'},
    );
    const y2k = renderIcon(<Icon id="i" icon="search" color="secondary" />, {
      theme: 'y2k',
    });
    expect(iconTint(neutral.icon!)).toBe(
      wireColor(neutral.a.tokens.color.iconSecondary),
    );
    expect(iconTint(y2k.icon!)).not.toBe(iconTint(neutral.icon!));
    expect(flattenedStyle(y2k.icon!).width).toBe(
      flattenedStyle(neutral.icon!).width,
    );
  });
});

describe('Icon library addition names (gap wave 2)', () => {
  it('draws each addition name as a glyph under every generated theme', () => {
    for (const themeName of ALL_FIXTURE_THEMES) {
      for (const name of ADDITION_ICON_NAMES) {
        const tree = renderWithTheme(<Icon icon={name} />, {theme: themeName});
        expect(iconGlyphs(tree.root)).toHaveLength(1);
        act(() => tree.unmount());
      }
    }
  });
});
