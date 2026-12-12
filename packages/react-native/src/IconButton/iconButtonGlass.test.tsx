// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * IconButton `surface="glass"` (library addition, Showcase icon-button audit) and `useFloatingInsets()`: the glass circle's
 * size (the touch target for sm/md/lg, 48 pt for xl, grown with the text), its material layer, its ink by variant, the
 * opaque fallback under Reduce Transparency, MoreMenu's and DropdownMenu's glass triggers, and where a floating control
 * sits (16 pt in a bar; concentric with the display corner at the bottom of a Face ID iPhone). Test-renderer facts on the
 * press host's resolved style; not native glass or device evidence. Also the shared `concentricInset()` formula.
 */
import React from 'react';
import {destructiveTextFor} from '../theme/contrast';
import {act} from 'react-test-renderer';
import {Platform} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {iconGlyphs, iconTint} from '../../test/tree';
import {wireColor} from '../Vector/internal/encode';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import {MoreMenu} from '../MoreMenu/MoreMenu';
import {
  createRecordingPlatform,
  glassViews,
  itWithGlassView,
  RECORDED_MATERIAL,
  type RecordingPlatform,
} from '../../test/capabilities';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  mockPlatform,
  scriptAccessibilitySettings,
} from '../../platform/src/testing/index';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {
  concentricInset,
  DISPLAY_CORNER_RADIUS_DP,
  FLOATING_CONTROL_DP,
  useFloatingInsets,
} from '../platform/floatingInsets';
import type {FloatingInsets} from '../platform/floatingInsets';
import {InsetsProvider} from '../platform/insets';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {DIM_PRESS_OPACITY} from '../platform/usePressFeedback';
import {IconButton} from './IconButton';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

let recording: RecordingPlatform | null = null;
afterEach(() => {
  recording?.restore();
  recording = null;
});

/**
 * Renders under an app whose default surface paint is opaque (the provider's default) — glass still asks for the
 * material — with the platform's material view (the recording platform) unless `engine: false` (the platform off).
 */
function render(
  node: React.ReactElement,
  options: {textScale?: number; engine?: boolean} = {},
) {
  let a: Astryx | undefined;
  recording?.restore();
  recording = createRecordingPlatform();
  const tree = renderWithTheme(
    <AstryxCapabilitiesProvider
      isPlatformEnabled={options.engine !== false}
      isHapticsEnabled={false}
      surfaceMaterial="opaque">
      {node}
      <Probe onValue={value => (a = value)} />
    </AstryxCapabilitiesProvider>,
    options.textScale !== undefined ? {textScale: options.textScale} : {},
  );
  return {tree, a: a as Astryx};
}

const pressHost = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.accessibilityRole === 'button',
  )[0]!;
const byTestID = (root: ReactTestInstance, id: string) =>
  root.findAll(
    node => typeof node.type === 'string' && node.props.testID === id,
  );

describe('IconButton surface="glass"', () => {
  it('is a circle at least the touch target for sm/md/lg and 48 pt for xl, with the material layer behind the glyph', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      const {tree} = render(
        <IconButton
          label="Search"
          icon="search"
          variant="ghost"
          surface="glass"
          size={size}
          id={`g-${size}`}
        />,
      );
      const style = flattenedStyle(pressHost(tree.root));
      expect([style.width, style.height, style.borderRadius]).toEqual([
        MIN_TOUCH_TARGET,
        MIN_TOUCH_TARGET,
        MIN_TOUCH_TARGET / 2,
      ]);
      expect(style.flexShrink).toBe(0);
      expect(byTestID(tree.root, `g-${size}-glass`).length).toBeGreaterThan(0);
    }
    const {tree} = render(
      <IconButton
        label="Share"
        icon="share"
        variant="ghost"
        surface="glass"
        size="xl"
        id="g-xl"
      />,
    );
    const style = flattenedStyle(pressHost(tree.root));
    expect([style.width, style.height, style.borderRadius]).toEqual([
      FLOATING_CONTROL_DP,
      FLOATING_CONTROL_DP,
      FLOATING_CONTROL_DP / 2,
    ]);
  });

  it("iOS: keeps its size (and its glyph's) at every text size, as the system's glass buttons (at AX5 a grown one would be a 114 pt rounded square), with the large content viewer; Android grows past the touch target; the accessible name and press stay", () => {
    const onClick = jest.fn();
    const original = Platform.OS;
    try {
      Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
      const ios = render(
        <IconButton
          label="Close"
          icon="close"
          variant="secondary"
          surface="glass"
          onClick={onClick}
        />,
        {textScale: 3.1},
      );
      const host = pressHost(ios.tree.root);
      const style = flattenedStyle(host);
      expect([style.width, style.height, style.borderRadius]).toEqual([
        MIN_TOUCH_TARGET,
        MIN_TOUCH_TARGET,
        MIN_TOUCH_TARGET / 2,
      ]);
      expect(host.props).toMatchObject({
        accessibilityLabel: 'Close',
        accessibilityShowsLargeContentViewer: true,
        accessibilityLargeContentTitle: 'Close',
      });
      const glyphWidth = (t: ReturnType<typeof render>['tree']) =>
        flattenedStyle(iconGlyphs(t.root)[0]!).width;
      expect(glyphWidth(ios.tree)).toBe(
        glyphWidth(
          render(
            <IconButton
              label="Close"
              icon="close"
              variant="secondary"
              surface="glass"
            />,
          ).tree,
        ),
      );
      const xl = render(
        <IconButton
          label="Share"
          icon="share"
          variant="ghost"
          surface="glass"
          size="xl"
        />,
        {textScale: 3.1},
      );
      expect(flattenedStyle(pressHost(xl.tree.root)).width).toBe(
        FLOATING_CONTROL_DP,
      );
      const pressable = ios.tree.root.findAll(
        node =>
          typeof node.props.onPress === 'function' &&
          node.props.accessibilityLabel === 'Close',
      )[0]!;
      act(() => pressable.props.onPress());
      expect(onClick).toHaveBeenCalledTimes(1);
      Object.defineProperty(Platform, 'OS', {
        value: 'android',
        configurable: true,
      });
      const {tree, a} = render(
        <IconButton
          label="Search"
          icon="search"
          variant="ghost"
          surface="glass"
        />,
        {textScale: 3.1},
      );
      const grown = flattenedStyle(pressHost(tree.root));
      expect(grown.width).toBe(
        Math.max(MIN_TOUCH_TARGET, a.scaled(MIN_TOUCH_TARGET)),
      );
      expect(grown.width).toBeGreaterThan(MIN_TOUCH_TARGET);
      expect(
        pressHost(tree.root).props.accessibilityShowsLargeContentViewer,
      ).toBeUndefined();
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('takes the ink from the variant: primary on the accent, destructive in the error colour, the rest in the text colour', () => {
    const ink = (
      variant: 'primary' | 'ghost' | 'secondary' | 'destructive',
    ) => {
      const {tree, a} = render(
        <IconButton
          label="Go"
          icon="search"
          variant={variant}
          surface="glass"
        />,
      );
      const glyph = iconGlyphs(tree.root)[0]!;
      return {tint: iconTint(glyph), c: a.tokens.color};
    };
    const primary = ink('primary');
    expect(primary.tint).toBe(wireColor(primary.c.onAccent));
    const destructive = ink('destructive');
    // The destructive text red (theme/contrast destructiveTextFor: textError stepped to 4.5:1 where it falls short).
    expect(destructive.tint).toBe(wireColor(destructiveTextFor(destructive.c)));
    for (const variant of ['ghost', 'secondary'] as const) {
      const other = ink(variant);
      expect(other.tint).toBe(wireColor(other.c.textPrimary));
    }
  });

  it('fills the circle with color.neutral and a hairline rim over the native material, the glass behind the glyph', () => {
    const {tree, a} = render(
      <IconButton
        label="Close"
        icon="close"
        variant="ghost"
        surface="glass"
        id="g-native"
      />,
    );
    expect(flattenedStyle(pressHost(tree.root))).toMatchObject({
      backgroundColor: a.tokens.color.neutral,
      borderWidth: a.tokens.size.borderWidth,
    });
    expect(byTestID(tree.root, 'g-native-glass').length).toBeGreaterThan(0);
  });

  it('without an engine the same color.neutral fill and rim is the whole circle (no material layer)', () => {
    const {tree, a} = render(
      <IconButton
        label="Close"
        icon="close"
        variant="ghost"
        surface="glass"
        id="g-drawn"
      />,
      {engine: false},
    );
    expect(flattenedStyle(pressHost(tree.root))).toMatchObject({
      backgroundColor: a.tokens.color.neutral,
      borderWidth: a.tokens.size.borderWidth,
    });
    expect(byTestID(tree.root, 'g-drawn-glass')).toHaveLength(0);
  });

  it('primary without an engine is the accent itself', () => {
    const primary = render(
      <IconButton label="Add" icon="plus" variant="primary" surface="glass" />,
      {engine: false},
    );
    expect(flattenedStyle(pressHost(primary.tree.root)).backgroundColor).toBe(
      primary.a.tokens.color.accent,
    );
  });

  it('under Reduce Transparency is opaque: the surface colour with the color.neutral tint over it and the rim', () => {
    const {tree, a} = render(
      <IconButton
        label="Close"
        icon="close"
        variant="ghost"
        surface="glass"
        id="g-opaque"
      />,
    );
    act(() => fakeAccessibilityInfo.set('reduceTransparency', true));
    expect(flattenedStyle(pressHost(tree.root))).toMatchObject({
      backgroundColor: a.tokens.color.backgroundSurface,
      borderWidth: a.tokens.size.borderWidth,
    });
    const tint = pressHost(tree.root).findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).backgroundColor === a.tokens.color.neutral,
    );
    expect(tint.length).toBeGreaterThan(0);
    expect(byTestID(tree.root, 'g-opaque-glass')).toHaveLength(0);
  });

  itWithGlassView(
    'with the platform’s glass view the glyph sits inside the interactive glass, so the glass responds to the press',
    () => {
      recording?.restore();
      recording = createRecordingPlatform({glassView: true});
      const onClick = jest.fn();
      const tree = renderWithTheme(
        <AstryxCapabilitiesProvider isHapticsEnabled={false}>
          <IconButton
            label="Close"
            icon="close"
            variant="ghost"
            surface="glass"
            id="g-view"
            onClick={onClick}
          />
          <IconButton
            label="Add"
            icon="plus"
            variant="primary"
            surface="glass"
            id="g-primary"
          />
        </AstryxCapabilitiesProvider>,
      );
      const glass = glassViews(tree.root).filter(
        node => node.props.testID === 'g-view-glass',
      )[0]!;
      expect(glass.props).toMatchObject({
        interactive: true,
        cornerRadius: MIN_TOUCH_TARGET / 2,
      });
      // Untinted glass (primary: the accent), and nothing drawn with it: no neutral fill or rim on the circle.
      expect(glass.props.tint).toBeUndefined();
      expect(
        flattenedStyle(
          tree.root.findAll(
            node =>
              typeof node.type === 'string' &&
              node.props.accessibilityRole === 'button' &&
              node.props.accessibilityLabel === 'Close',
          )[0]!,
        ),
      ).toMatchObject({backgroundColor: 'transparent', borderWidth: 0});
      expect(iconGlyphs(glass).length).toBeGreaterThan(0);
      expect(
        tree.root.findAll(
          node =>
            (node.type as {displayName?: string}).displayName ===
            RECORDED_MATERIAL,
        ),
      ).toHaveLength(0);
      const primary = glassViews(tree.root).filter(
        node => node.props.testID === 'g-primary-glass',
      )[0]!;
      expect(primary.props.tint).toBeDefined();
      // Dark mode: the glass carries the neutral veil, so the circle reads on a flat dark page (untinted glass
      // paints #1a on the #1b page); the drawn circle under it stays clear.
      const dark = renderWithTheme(
        <AstryxCapabilitiesProvider isHapticsEnabled={false}>
          <IconButton
            label="Close"
            icon="close"
            variant="ghost"
            surface="glass"
            id="g-dark"
          />
        </AstryxCapabilitiesProvider>,
        {mode: 'dark'},
      );
      const darkGlass = glassViews(dark.root).filter(
        node => node.props.testID === 'g-dark-glass',
      )[0]!;
      expect(darkGlass.props.tint).toBeDefined();
      expect(darkGlass.props.tint).not.toBe(glass.props.tint);
      const pressable = tree.root.findAll(
        node =>
          typeof node.props.onPress === 'function' &&
          node.props.accessibilityLabel === 'Close',
      )[0]!;
      act(() => pressable.props.onPress());
      expect(onClick).toHaveBeenCalledTimes(1);
      // MoreMenu's glass trigger too.
      const more = renderWithTheme(
        <AstryxCapabilitiesProvider isHapticsEnabled={false}>
          <MoreMenu
            label="Create"
            icon="plus"
            surface="glass"
            items={[{label: 'Post', onClick: () => undefined}]}
            id="more"
          />
        </AstryxCapabilitiesProvider>,
      );
      const moreGlass = glassViews(more.root)[0]!;
      expect(iconGlyphs(moreGlass).length).toBeGreaterThan(0);
    },
  );

  it('dark mode, the native material (no glass view): it draws the neutral circle under itself, so the material stays untinted (a second veil would read brighter than native)', () => {
    recording?.restore();
    recording = createRecordingPlatform();
    const material = (mode: 'light' | 'dark') => {
      const t = renderWithTheme(
        <AstryxCapabilitiesProvider isHapticsEnabled={false}>
          <IconButton
            label="Close"
            icon="close"
            variant="ghost"
            surface="glass"
            id="g-mat"
          />
        </AstryxCapabilitiesProvider>,
        {mode},
      );
      expect(glassViews(t.root)).toHaveLength(0);
      return t.root.findAll(
        node =>
          (node.type as {displayName?: string}).displayName ===
          RECORDED_MATERIAL,
      )[0]!;
    };
    expect(material('dark').props.glassTint).toBeUndefined();
    expect(material('light').props.glassTint).toBeUndefined();
  });

  it('under Increase Contrast is opaque with the reference app’s strong edge (textSecondary); Reduce Transparency’s is borderEmphasized', () => {
    const {tree, a} = render(
      <IconButton
        label="Close"
        icon="close"
        variant="ghost"
        surface="glass"
        id="g-contrast"
      />,
    );
    act(() => fakeAccessibilityInfo.set('increaseContrast', true));
    expect(flattenedStyle(pressHost(tree.root))).toMatchObject({
      backgroundColor: a.tokens.color.backgroundSurface,
      borderColor: a.tokens.color.textSecondary,
    });
    expect(byTestID(tree.root, 'g-contrast-glass')).toHaveLength(0);
    act(() => fakeAccessibilityInfo.set('increaseContrast', false));
    act(() => fakeAccessibilityInfo.set('reduceTransparency', true));
    expect(flattenedStyle(pressHost(tree.root)).borderColor).toBe(
      a.tokens.color.borderEmphasized,
    );
  });

  it('without `surface` keeps the core square (no material)', () => {
    const {tree, a} = render(
      <IconButton label="Search" icon="search" variant="ghost" id="plain" />,
    );
    const style = flattenedStyle(pressHost(tree.root));
    expect(style.width).toBe(a.scaled(a.tokens.size.elementMd));
    expect(byTestID(tree.root, 'plain-glass')).toHaveLength(0);
  });

  it('MoreMenu and an icon-only DropdownMenu take the same glass trigger', () => {
    const more = render(
      <MoreMenu
        label="Create"
        icon="plus"
        surface="glass"
        items={[{label: 'Post', onClick: () => undefined}]}
        id="more"
      />,
    );
    expect(flattenedStyle(pressHost(more.tree.root))).toMatchObject({
      width: MIN_TOUCH_TARGET,
      height: MIN_TOUCH_TARGET,
      borderRadius: MIN_TOUCH_TARGET / 2,
    });
    expect(byTestID(more.tree.root, 'more-glass').length).toBeGreaterThan(0);
    const menu = render(
      <DropdownMenu
        id="flash"
        items={[{label: 'Auto', onClick: () => undefined}]}
        button={{
          label: 'Flash, Auto',
          icon: 'warning',
          isIconOnly: true,
          surface: 'glass',
          variant: 'ghost',
        }}
      />,
    );
    expect(flattenedStyle(pressHost(menu.tree.root))).toMatchObject({
      width: MIN_TOUCH_TARGET,
      borderRadius: MIN_TOUCH_TARGET / 2,
    });
    expect(pressHost(menu.tree.root).props.accessibilityLabel).toBe(
      'Flash, Auto',
    );
  });
});

describe('useFloatingInsets', () => {
  function readInsets(bottom: number, textScale?: number): FloatingInsets {
    let value: FloatingInsets | undefined;
    function Read() {
      value = useFloatingInsets();
      return null;
    }
    renderWithTheme(
      <InsetsProvider insets={{top: 62, right: 0, bottom, left: 0}}>
        <Read />
      </InsetsProvider>,
      textScale !== undefined ? {textScale} : {},
    );
    return value!;
  }

  it('a bar control sits 16 pt (space.s4) in; a bottom-corner control is concentric with the display corner on a Face ID iPhone', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    try {
      const rounded = readInsets(34);
      expect(rounded.bar).toBe(16);
      expect(rounded.hasRoundedCorners).toBe(true);
      expect(rounded.side).toEqual({
        bar: MIN_TOUCH_TARGET,
        floating: FLOATING_CONTROL_DP,
      });
      // Photos' viewer toolbar: 48 pt circles 28 pt from the side and bottom edges (52 − 24).
      expect(rounded.corner(FLOATING_CONTROL_DP)).toBe(
        DISPLAY_CORNER_RADIUS_DP - FLOATING_CONTROL_DP / 2,
      );
      expect(rounded.corner(FLOATING_CONTROL_DP)).toBe(28);
      expect(rounded.bottom(FLOATING_CONTROL_DP)).toBe(28);
      // Never closer than the bar inset, however large the control.
      expect(rounded.corner(200)).toBe(16);
      // The one concentric formula, shared with the sheet Close: R − side / 2, rounded, at least the floor.
      expect(concentricInset(38, 12)).toBe(16);
      expect(concentricInset(36, 12)).toBe(14);
      expect(concentricInset(20, 16)).toBe(16);
      expect(
        concentricInset(DISPLAY_CORNER_RADIUS_DP, 16, FLOATING_CONTROL_DP),
      ).toBe(rounded.corner(FLOATING_CONTROL_DP));
      // A square-cornered screen (no home indicator): the bar inset, above the bottom safe area.
      const square = readInsets(0);
      expect(square.hasRoundedCorners).toBe(false);
      expect(square.corner(FLOATING_CONTROL_DP)).toBe(16);
      expect(square.bottom(FLOATING_CONTROL_DP)).toBe(16);
      // At a large text size the iOS glass circles keep their side (the system's), so the insets do not move.
      const large = readInsets(34, 1.8);
      expect(large.side).toEqual({
        bar: MIN_TOUCH_TARGET,
        floating: FLOATING_CONTROL_DP,
      });
      expect(large.corner(large.side.floating)).toBe(28);
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });
});

describe('glass IconButton under Reduce Bright Effects (iOS 26.4; the platform’s accessibility settings module)', () => {
  // The fills a drawn glass button paints while pressed: the Pressable's children rendered in the pressed state.
  function pressedFills(
    mode: 'light' | 'dark',
    settings: {isReduceBrightEffects: boolean; isReduceMotion?: boolean},
  ): {brightening: number; dimming: number} {
    const mock = mockPlatform({accessibilitySettings: 'current'});
    scriptAccessibilitySettings(settings);
    try {
      const tree = renderWithTheme(
        <AstryxCapabilitiesProvider
          isPlatformEnabled={false}
          isHapticsEnabled={false}>
          <IconButton icon="close" label="Close" surface="glass" id="g" />
        </AstryxCapabilitiesProvider>,
        {mode},
      );
      const target = tree.root.findAll(
        node => typeof node.props.children === 'function',
      )[0]!;
      let a: Astryx | undefined;
      const pressed = renderWithTheme(
        <>
          {(
            target.props.children as (state: {
              pressed: boolean;
            }) => React.ReactNode
          )({pressed: true})}
          <Probe onValue={value => (a = value)} />
        </>,
        {mode},
      );
      const hosts = pressed.root.findAll(node => typeof node.type === 'string');
      return {
        brightening: hosts.filter(
          node =>
            flattenedStyle(node).backgroundColor ===
            a!.tokens.color.overlayPressed,
        ).length,
        dimming: hosts.filter(
          node =>
            flattenedStyle(node).backgroundColor === a!.tokens.color.overlay &&
            flattenedStyle(node).opacity === DIM_PRESS_OPACITY,
        ).length,
      };
    } finally {
      mock.restore();
    }
  }

  it('dark: the press dims (the scrim at DIM_PRESS_OPACITY) instead of the brightening pressed fill; light keeps the pressed fill (it dims already)', () => {
    expect(pressedFills('dark', {isReduceBrightEffects: false})).toEqual({
      brightening: 1,
      dimming: 0,
    });
    expect(pressedFills('dark', {isReduceBrightEffects: true})).toEqual({
      brightening: 0,
      dimming: 1,
    });
    expect(pressedFills('light', {isReduceBrightEffects: true})).toEqual({
      brightening: 1,
      dimming: 0,
    });
  });

  it('with Reduce Motion too (no press shrink) a tap still gets a response: the dimming fill', () => {
    expect(
      pressedFills('dark', {isReduceBrightEffects: true, isReduceMotion: true}),
    ).toEqual({brightening: 0, dimming: 1});
  });
});
