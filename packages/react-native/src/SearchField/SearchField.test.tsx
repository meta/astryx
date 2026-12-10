// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SearchField. These tests check what the view tree sets (the field, the iOS Cancel and the Android Back, focus-driven
 * editing, clearing, the press controller on its buttons), not what a device draws or how the keyboard behaves.
 */
import React from 'react';
import {
  Dimensions,
  Platform,
  TextInput as RNTextInput,
  Text,
} from 'react-native';
import {StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {finger, pressHostOf} from '../../test/responder';
import {findByTestID, press, queryByTestID, textContent} from '../../test/tree';
import {isPressControlled} from '../platform/pressController';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {singleLineInputText} from '../theme/typography';
import {
  ALL_ASTRYX_THEMES,
  ASTRYX_THEMES,
  iosDefaultTheme,
} from '../theme/generated/themes';
import {SearchField, type SearchFieldProps} from './SearchField';
import {IconButton} from '../IconButton/IconButton';
import {
  mockPlatform,
  scriptAccessibilitySettings,
} from '../../platform/src/testing/index';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {
  AUTO_EDGE_BELOW,
  elevatedGlassField,
  lightnessStep,
  searchFieldFill,
  surfaceFill,
} from './internal/fill';
import {NearestSurfaceContext} from '../internal/nearestSurface';
import {elevatedSurface, toLab} from '../theme/elevated';
import type {ThemeDefinition} from '../theme/generated/Tokens';
import {SEARCH_CLEAR_CIRCLE, SEARCH_CLEAR_GLYPH} from './internal/clear';
import {SurroundingText} from '../internal/surroundingText';
import {SEARCH_FIELD_CONTRACT} from './SearchField.contract';
import {examples} from './SearchField.examples';
import {CANCEL_MEASURE_WIDTH} from './SearchField.styles';
import {capsuleGeometry, middleSpansCaps} from '../../test/capsule';

// The test renderer has no native animation driver (nativeAnimations.test.tsx checks the library asks for it).
jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

function withOS<T>(os: 'ios' | 'android', run: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  const select = jest
    .spyOn(Platform, 'select')
    .mockImplementation(((spec: Record<string, unknown>) =>
      os in spec ? spec[os] : spec.default) as never);
  try {
    return run();
  } finally {
    select.mockRestore();
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

function Controlled(
  props: Partial<SearchFieldProps> & {onQuery?: (value: string) => void},
) {
  const [value, setValue] = React.useState(props.value ?? '');
  return (
    <SearchField
      id="search"
      label="Search places"
      {...props}
      value={value}
      onChange={next => {
        setValue(next);
        props.onQuery?.(next);
      }}
    />
  );
}

/** The colour the library's sheets paint in a theme and mode on the current platform (theme/elevated, as InlineSheet). */
function sheetColor(theme: ThemeDefinition, mode: 'light' | 'dark') {
  const pinned = theme.native?.elevated?.dark;
  return elevatedSurface(
    {
      tokens: {color: theme[mode].color},
      mode,
      ...(pinned !== undefined ? {elevatedDark: pinned} : null),
    } as never,
    1,
    theme[mode].color.backgroundSurface,
  );
}

const field = (tree: ReactTestRenderer) =>
  tree.root.findAll(node => node.type === RNTextInput)[0]!;
const trailing = <Text testID="avatar">A</Text>;

describe('SearchField', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: TextInput’s names; value and label required; the control carries the base props', () => {
    expect(SEARCH_FIELD_CONTRACT.baseTarget).toBe('control');
    expect(SEARCH_FIELD_CONTRACT.core.value?.required).toBe(true);
    expect(SEARCH_FIELD_CONTRACT.core.label?.required).toBe(true);
  });

  it('the field: a search field named by its label, the label as the default placeholder, the Search key, a filled capsule', () => {
    const tree = renderWithTheme(<Controlled />);
    const input = field(tree);
    expect(input.props).toMatchObject({
      accessibilityLabel: 'Search places',
      accessibilityRole: 'search',
      placeholder: 'Search places',
      enterKeyHint: 'search',
      testID: 'search',
    });
    const capsule = flattenedStyle(input.parent!);
    expect(capsule.backgroundColor).toBeDefined();
    expect(capsule.borderWidth).toBeUndefined();
    // iOS once the row and the field are measured: the same colour drawn by the native capsule behind the field (the
    // field itself transparent).
    let row: ReactTestInstance | null = input.parent!.parent;
    while (
      row &&
      !(
        typeof row.type === 'string' && typeof row.props.onLayout === 'function'
      )
    )
      row = row.parent;
    if (row)
      act(() =>
        row!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
        }),
      );
    act(() =>
      input.parent!.props.onLayout?.({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
      }),
    );
    if (input.parent!.props.onLayout !== undefined) {
      expect(flattenedStyle(input.parent!).backgroundColor).toBe('transparent');
      const drawn = findByTestID(tree.root, 'search-capsule');
      expect(
        flattenedStyle(drawn.children[0] as ReactTestInstance).backgroundColor,
      ).toBe(capsule.backgroundColor);
    }
  });

  it('fill: muted (default) draws backgroundMuted, surface draws backgroundSurface — the iOS capsule and the Android field alike, in light and dark', () => {
    const colours = (
      os: 'ios' | 'android',
      props: Partial<SearchFieldProps>,
      mode: 'light' | 'dark' = 'light',
    ) =>
      withOS(os, () => {
        const tree = renderWithTheme(<Controlled {...props} />, {mode});
        const input = field(tree);
        if (os === 'android')
          return flattenedStyle(input.parent!).backgroundColor;
        let row: ReactTestInstance | null = input.parent!.parent;
        while (
          row &&
          !(
            typeof row.type === 'string' &&
            typeof row.props.onLayout === 'function'
          )
        )
          row = row.parent;
        act(() =>
          row!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
          }),
        );
        act(() =>
          input.parent!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
          }),
        );
        return flattenedStyle(
          findByTestID(tree.root, 'search-capsule')
            .children[0] as ReactTestInstance,
        ).backgroundColor;
      });
    for (const mode of ['light', 'dark'] as const) {
      const c = neutralTheme[mode].color;
      for (const os of ['ios', 'android'] as const) {
        expect([os, mode, colours(os, {}, mode)]).toEqual([
          os,
          mode,
          c.backgroundMuted,
        ]);
        expect([os, mode, colours(os, {fill: 'muted'}, mode)]).toEqual([
          os,
          mode,
          c.backgroundMuted,
        ]);
        expect([os, mode, colours(os, {fill: 'surface'}, mode)]).toEqual([
          os,
          mode,
          c.backgroundSurface,
        ]);
      }
      // Why the option exists: in Neutral the muted fill is the page's own colour, the surface fill is not.
      expect(c.backgroundSurface).not.toBe(c.backgroundBody);
    }
    expect(SEARCH_FIELD_CONTRACT.core.fill).toMatchObject({
      kind: 'enum',
      default: 'muted',
      values: ['muted', 'surface', 'auto'],
    });
  });

  it('fill="auto" on the page (no sheet, dialog or popover above it) is unchanged: in every theme and mode, iOS Default included, the field differs from the page (muted unless it is the page, else surface, else an edge); the pure fill rule', () => {
    for (const {name, theme} of ASTRYX_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const c = theme[mode].color;
        const style = withOS('android', () =>
          flattenedStyle(
            field(
              renderWithTheme(<Controlled fill="auto" />, {theme: name, mode}),
            ).parent!,
          ),
        );
        const visible =
          style.backgroundColor !== c.backgroundBody ||
          Number(style.borderWidth ?? 0) > 0;
        expect([name, mode, visible]).toEqual([name, mode, true]);
        expect([name, mode, style.backgroundColor]).toEqual([
          name,
          mode,
          c.backgroundMuted !== c.backgroundBody
            ? c.backgroundMuted
            : c.backgroundSurface !== c.backgroundBody
              ? c.backgroundSurface
              : c.backgroundMuted,
        ]);
      }
    }
    // The same on iOS (the field before the capsule takes over), so the navigation header's search (`auto` over the page)
    // keeps today's look in every theme, iOS Default included.
    for (const {name, theme} of ASTRYX_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const c = theme[mode].color;
        const style = withOS('ios', () =>
          flattenedStyle(
            field(
              renderWithTheme(<Controlled fill="auto" />, {theme: name, mode}),
            ).parent!,
          ),
        );
        expect([name, mode, style.backgroundColor]).toEqual([
          name,
          mode,
          c.backgroundMuted !== c.backgroundBody
            ? c.backgroundMuted
            : c.backgroundSurface !== c.backgroundBody
              ? c.backgroundSurface
              : c.backgroundMuted,
        ]);
      }
    }
    expect(ASTRYX_THEMES.map(entry => entry.name)).toContain('iosDefault');
    // The default draws no edge (byte-identical to before)…
    const plain = withOS('android', () => renderWithTheme(<Controlled />));
    expect(
      withOS('android', () => flattenedStyle(field(plain).parent!).borderWidth),
    ).toBeUndefined();
    // …and the rule (pure): `auto` with both fills equal to the page has the edge; hex forms of one colour compare equal.
    expect(
      searchFieldFill({
        fill: 'auto',
        muted: '#fff',
        surface: '#ffffffff',
        overlay: '#0000001a',
        page: '#ffffff',
      }),
    ).toMatchObject({usesSurface: false, hasEdge: true});
    // (Fills a clear lightness step from the page, so no faint-fill edge: white on #e5e5e5 and #e0e0e0 on #fafafa are both 9.1.)
    expect(
      searchFieldFill({
        fill: 'auto',
        muted: '#e5e5e5ff',
        surface: '#ffffff',
        overlay: '#0000001a',
        page: '#e5e5e5',
      }),
    ).toMatchObject({usesSurface: true, hasEdge: false});
    expect(
      searchFieldFill({
        fill: 'auto',
        muted: '#e0e0e0',
        surface: '#ffffff',
        overlay: '#0000001a',
        page: '#fafafa',
      }),
    ).toMatchObject({usesSurface: false, hasEdge: false});
    expect(
      searchFieldFill({
        fill: 'surface',
        muted: '#f5f5f5',
        surface: '#ffffff',
        overlay: '#0000001a',
        page: '#ffffff',
      }),
    ).toMatchObject({usesSurface: true, hasEdge: false});
    expect(
      searchFieldFill({
        fill: 'muted',
        muted: '#f5f5f5',
        surface: '#ffffff',
        overlay: '#0000001a',
        page: '#f5f5f5',
      }),
    ).toMatchObject({usesSurface: false, hasEdge: false});
  });

  it('surfaceFill: the overlay token when it reaches the floor on the surface, else its ink at the least alpha that does; unreadable colours as they are', () => {
    expect(surfaceFill('#ffffff1a', '#2b2b2b', 'dark')).toEqual({
      color: '#ffffff1a',
      meetsFloor: true,
    });
    // Raises the ink's alpha to the least that reaches it (Matcha dark's ink on its elevated sheet: 7.8 at 10 %)…
    const raised = surfaceFill('#c0cba91a', '#22241f', 'dark');
    expect(lightnessStep('#c0cba91a', '#22241f')).toBeLessThan(
      AUTO_EDGE_BELOW.dark,
    );
    expect(raised.meetsFloor).toBe(true);
    expect(String(raised.color).slice(0, 7)).toBe('#c0cba9');
    expect(lightnessStep(raised.color, '#22241f')).toBeGreaterThanOrEqual(
      AUTO_EDGE_BELOW.dark,
    );
    const byte = parseInt(String(raised.color).slice(7, 9), 16);
    expect(
      lightnessStep(
        `#c0cba9${(byte - 1).toString(16).padStart(2, '0')}`,
        '#22241f',
      ),
    ).toBeLessThan(AUTO_EDGE_BELOW.dark);
    // On an elevated surface `auto` draws the edge only when no alpha of the ink reaches it (an ink the surface's own colour).
    expect(
      searchFieldFill({
        fill: 'auto',
        muted: '#262626',
        surface: '#262626',
        overlay: '#2626261a',
        page: '#262626',
        elevated: '#262626',
        mode: 'dark',
      }),
    ).toEqual({color: '#2626261a', usesSurface: false, hasEdge: true});
    expect(
      searchFieldFill({
        fill: 'auto',
        muted: '#1b1b1b',
        surface: '#262626',
        overlay: '#ffffff1a',
        page: '#1b1b1b',
        elevated: '#2b2b2b',
        mode: 'dark',
      }),
    ).toEqual({color: '#ffffff1a', usesSurface: false, hasEdge: false});
    // Explicit fills ignore the surface.
    expect(
      searchFieldFill({
        fill: 'muted',
        muted: '#1b1b1b',
        surface: '#262626',
        overlay: '#ffffff1a',
        page: '#1b1b1b',
        elevated: '#2b2b2b',
        mode: 'dark',
      }),
    ).toEqual({color: '#1b1b1b', usesSurface: false, hasEdge: false});
    // A colour it cannot read (a platform colour: UIKit's own tertiarySystemFill) is used as it is, edge-less.
    const platformFill = {semantic: ['tertiarySystemFill']} as never;
    expect(surfaceFill(platformFill, '#1c1c1e', 'dark')).toEqual({
      color: platformFill,
      meetsFloor: true,
    });
  });

  it('on an elevated surface (a sheet, presented dialog or popover; iOS dark: its elevated level) the unset and `auto` fills paint the translucent fill, a lightness step of at least the floor from that surface in every theme, light and dark, iOS and Android; an explicit muted stays muted', () => {
    let edged = 0;
    for (const os of ['ios', 'android'] as const) {
      for (const {name, theme} of ALL_ASTRYX_THEMES) {
        for (const mode of ['light', 'dark'] as const) {
          const c = theme[mode].color;
          withOS(os, () => {
            // The colour the library's sheets paint (InlineSheet, BottomSheet: theme/elevated), as they provide it.
            const sheet = sheetColor(theme, mode);
            const onSheet = (props: Partial<SearchFieldProps>) =>
              flattenedStyle(
                field(
                  renderWithTheme(
                    <NearestSurfaceContext.Provider
                      value={{color: sheet, isElevated: true}}>
                      <Controlled {...props} />
                    </NearestSurfaceContext.Provider>,
                    {theme: name, mode},
                  ),
                ).parent!,
              );
            for (const props of [{}, {fill: 'auto' as const}]) {
              const style = onSheet(props);
              const expected = surfaceFill(c.overlayPressed, sheet, mode);
              expect([os, name, mode, style.backgroundColor]).toEqual([
                os,
                name,
                mode,
                expected.color,
              ]);
              if (typeof c.overlayPressed !== 'string') continue; // iOS Default: UIKit's dynamic tertiarySystemFill itself
              expect([
                os,
                name,
                mode,
                lightnessStep(style.backgroundColor, sheet) >=
                  AUTO_EDGE_BELOW[mode],
              ]).toEqual([os, name, mode, true]);
              expect([os, name, mode, style.borderWidth]).toEqual([
                os,
                name,
                mode,
                undefined,
              ]);
              edged += 1;
            }
            // An explicit muted keeps its meaning (R15): backgroundMuted, on the sheet too.
            expect([
              os,
              name,
              mode,
              onSheet({fill: 'muted'}).backgroundColor,
            ]).toEqual([os, name, mode, c.backgroundMuted]);
          });
        }
      }
    }
    expect(edged).toBeGreaterThan(0);
    // The reported case: Neutral dark on iOS, the muted fill (#1b1b1b) against InlineSheet's elevated surface (#2b2b2b)
    // and `auto`'s old surface fill (#262626, step ≈ 2) were faint; the translucent fill clears the floor.
    const neutralSheet = withOS('ios', () => sheetColor(neutralTheme, 'dark'));
    expect(
      lightnessStep(neutralTheme.dark.color.backgroundSurface, neutralSheet),
    ).toBeLessThan(AUTO_EDGE_BELOW.dark);
    expect(
      lightnessStep(
        surfaceFill(
          neutralTheme.dark.color.overlayPressed,
          neutralSheet,
          'dark',
        ).color,
        neutralSheet,
      ),
    ).toBeGreaterThanOrEqual(AUTO_EDGE_BELOW.dark);
  });

  describe("iOS Default on a glass sheet (iOS 26+): Apple Maps' sheet search field (lighter than the sheet, a 1 pt rim)", () => {
    /** Apple Maps' sheet behind its search field (iOS 26.2 simulator, default size; reference capture CAPTURE.md). */
    const APPLE_SHEET = {light: '#eeeef3ff', dark: '#1c1c1eff'} as const;
    const L = (color: unknown) => toLab(color as string)![0];
    function onIOS<T>(version: string, run: () => T): T {
      const original = Platform.Version;
      Object.defineProperty(Platform, 'Version', {
        value: version,
        configurable: true,
      });
      try {
        return withOS('ios', run);
      } finally {
        Object.defineProperty(Platform, 'Version', {
          value: original,
          configurable: true,
        });
      }
    }
    const render = (
      themeName: string,
      theme: ThemeDefinition,
      mode: 'light' | 'dark',
      props: Partial<SearchFieldProps> = {},
      elevated = true,
    ) =>
      flattenedStyle(
        field(
          renderWithTheme(
            elevated ? (
              <NearestSurfaceContext.Provider
                value={{color: sheetColor(theme, mode), isElevated: true}}>
                <Controlled {...props} />
              </NearestSurfaceContext.Provider>
            ) : (
              <Controlled {...props} />
            ),
            {theme: themeName as never, mode},
          ),
        ).parent!,
      );
    const own = iosDefaultTheme.native!.searchFieldOnElevated!;

    it("unset and `auto`: the theme's fill, lighter than the sheet, with a 1 pt rim lighter than the fill, light and dark", () => {
      onIOS('26.2', () => {
        for (const mode of ['light', 'dark'] as const) {
          for (const props of [{}, {fill: 'auto' as const}]) {
            const style = render('iosDefault', iosDefaultTheme, mode, props);
            expect([
              mode,
              style.backgroundColor,
              style.borderWidth,
              style.borderColor,
            ]).toEqual([mode, own.fill[mode], 1, own.rim[mode]]);
            // Lighter than the glass sheet Apple's sits on (and, in dark, than the opaque level the library paints).
            expect(L(style.backgroundColor)).toBeGreaterThan(
              L(APPLE_SHEET[mode]),
            );
            if (mode === 'dark')
              expect(L(style.backgroundColor)).toBeGreaterThan(
                L(sheetColor(iosDefaultTheme, 'dark')),
              );
            expect(L(style.borderColor)).toBeGreaterThan(
              L(style.backgroundColor),
            );
          }
        }
        // The measured values (Maps: light #FBFBFF, dark #252527).
        expect(own.fill).toEqual({light: '#fbfbffff', dark: '#252527ff'});
      });
    });

    it('explicit muted and surface, the page, Neutral (every other theme), iOS before 26 and Android are unchanged', () => {
      onIOS('26.2', () => {
        for (const mode of ['light', 'dark'] as const) {
          const c = iosDefaultTheme[mode].color;
          expect(
            render('iosDefault', iosDefaultTheme, mode, {fill: 'muted'})
              .backgroundColor,
          ).toBe(c.backgroundMuted);
          expect(
            render('iosDefault', iosDefaultTheme, mode, {fill: 'surface'})
              .backgroundColor,
          ).toBe(c.backgroundSurface);
          const page = render('iosDefault', iosDefaultTheme, mode, {}, false);
          expect([page.backgroundColor, page.borderWidth]).toEqual([
            c.backgroundMuted,
            undefined,
          ]);
          for (const {name, theme} of ALL_ASTRYX_THEMES) {
            if (name === 'iosDefault') continue;
            const style = render(name, theme, mode);
            expect([
              name,
              mode,
              style.backgroundColor,
              style.borderWidth,
            ]).toEqual([
              name,
              mode,
              surfaceFill(
                theme[mode].color.overlayPressed,
                sheetColor(theme, mode),
                mode,
              ).color,
              undefined,
            ]);
          }
        }
      });
      for (const mode of ['light', 'dark'] as const) {
        const translucent = surfaceFill(
          iosDefaultTheme[mode].color.overlayPressed,
          sheetColor(iosDefaultTheme, mode),
          mode,
        ).color;
        const before26 = onIOS('18.4', () =>
          render('iosDefault', iosDefaultTheme, mode),
        );
        expect([before26.backgroundColor, before26.borderWidth]).toEqual([
          translucent,
          undefined,
        ]);
        const android = withOS('android', () =>
          render('iosDefault', iosDefaultTheme, mode),
        );
        expect(android.backgroundColor).toBe(
          withOS(
            'android',
            () =>
              surfaceFill(
                iosDefaultTheme[mode].color.overlayPressed,
                sheetColor(iosDefaultTheme, mode),
                mode,
              ).color,
          ),
        );
        expect(android.borderWidth).toBeUndefined();
      }
    });

    it('Reduce Transparency and Increase Contrast (the sheets paint solid) keep the translucent model (pure)', () => {
      const on = {
        isIOS26: true,
        isReduceTransparency: false,
        isIncreaseContrast: false,
      };
      expect(elevatedGlassField(own, on)).toBe(own);
      expect(
        elevatedGlassField(own, {...on, isReduceTransparency: true}),
      ).toBeNull();
      expect(
        elevatedGlassField(own, {...on, isIncreaseContrast: true}),
      ).toBeNull();
      expect(elevatedGlassField(own, {...on, isIOS26: false})).toBeNull();
      expect(elevatedGlassField(undefined, on)).toBeNull();
      // The fill rule with the theme's field: only `auto` on an elevated surface takes it.
      const base = {
        muted: '#f2f2f7ff',
        surface: '#ffffffff',
        overlay: '#7676801f',
        page: '#f2f2f7ff',
        mode: 'light' as const,
        onGlass: own,
      };
      expect(
        searchFieldFill({...base, fill: 'auto', elevated: '#ffffffff'}),
      ).toEqual({
        color: own.fill.light,
        usesSurface: false,
        hasEdge: false,
        rim: own.rim.light,
      });
      expect(searchFieldFill({...base, fill: 'auto'}).rim).toBeUndefined();
      expect(
        searchFieldFill({...base, fill: 'muted', elevated: '#ffffffff'}).rim,
      ).toBeUndefined();
    });
  });

  it('Increase Contrast (provider-level: the setting reaches the theme first): every fill draws the 1 pt edge on the field, on iOS and Android; off, the default has none', () => {
    for (const os of ['ios', 'android'] as const) {
      const platform = mockPlatform({accessibilitySettings: 'current'});
      try {
        withOS(os, () => {
          let a: Astryx | undefined;
          function Probe(): null {
            a = useAstryx();
            return null;
          }
          const trees = (['muted', 'surface', 'auto'] as const).map(fill => ({
            fill,
            tree: renderWithTheme(
              <>
                <Probe />
                <Controlled fill={fill} />
              </>,
            ),
          }));
          expect(a!.isIncreaseContrast).toBe(false);
          expect(
            flattenedStyle(field(trees[0]!.tree).parent!).borderWidth,
          ).toBeUndefined();
          act(() => scriptAccessibilitySettings({isIncreaseContrast: true}));
          // The setting reached the theme…
          expect([os, a!.isIncreaseContrast]).toEqual([os, true]);
          // …and every fill has the edge.
          for (const {fill, tree} of trees)
            expect([
              os,
              fill,
              flattenedStyle(field(tree).parent!).borderWidth,
            ]).toEqual([os, fill, a!.tokens.size.borderWidth]);
          act(() => scriptAccessibilitySettings({isIncreaseContrast: false}));
          trees.forEach(({tree}) => act(() => tree.unmount()));
        });
      } finally {
        platform.restore();
      }
    }
    expect(
      searchFieldFill({
        fill: 'muted',
        muted: '#f5f5f5',
        surface: '#ffffff',
        overlay: '#0000001a',
        page: '#fafafa',
        isIncreaseContrast: true,
      }),
    ).toEqual({color: '#f5f5f5', usesSurface: false, hasEdge: true});
    expect(
      searchFieldFill({
        fill: 'auto',
        muted: '#f5f5f5',
        surface: '#ffffff',
        overlay: '#0000001a',
        page: '#fafafa',
        isIncreaseContrast: true,
      }).hasEdge,
    ).toBe(true);
  });

  it('fill="auto" draws its hairline edge when the chosen fill is faint on the page (a lightness step under three quarters of iOS’s own search field: 4.3 light, 8.2 dark); explicit fills never do', () => {
    // Neutral dark: surface #262626 on the page #1b1b1b (step 5.4) — it read faintly.
    expect(lightnessStep('#262626', '#1b1b1b')).toBeCloseTo(5.4, 1);
    expect(
      searchFieldFill({
        fill: 'auto',
        muted: '#1b1b1b',
        surface: '#262626',
        overlay: '#0000001a',
        page: '#1b1b1b',
        mode: 'dark',
      }),
    ).toMatchObject({usesSurface: true, hasEdge: true});
    // Neutral light: white on #f1f1f1 (4.9) reads as a field — no edge.
    expect(
      searchFieldFill({
        fill: 'auto',
        muted: '#f1f1f1',
        surface: '#ffffff',
        overlay: '#0000001a',
        page: '#f1f1f1',
        mode: 'light',
      }),
    ).toMatchObject({usesSurface: true, hasEdge: false});
    // Butter light: muted #f3f2e2 on #fdfbe4 (3.0) — faint, so the edge; Gothic's muted on its page (10.6) needs none.
    expect(
      searchFieldFill({
        fill: 'auto',
        muted: '#f3f2e2',
        surface: '#ffffff',
        overlay: '#0000001a',
        page: '#fdfbe4',
        mode: 'light',
      }).hasEdge,
    ).toBe(true);
    expect(
      searchFieldFill({
        fill: 'auto',
        muted: '#24292d',
        surface: '#101314',
        overlay: '#0000001a',
        page: '#101314',
        mode: 'dark',
      }),
    ).toMatchObject({usesSurface: false, hasEdge: false});
    // A translucent fill is judged composited over the page: #0536590c over #f1f4f7 paints #e6ebf0 (step 3.2, faint,
    // so the edge); #1111127f over #111112 paints the page itself, so `auto` takes the surface.
    expect(lightnessStep('#0536590c', '#f1f4f7')).toBeCloseTo(3.2, 0);
    expect(
      searchFieldFill({
        fill: 'auto',
        muted: '#0536590c',
        surface: '#ffffff',
        overlay: '#0000001a',
        page: '#f1f4f7',
        mode: 'light',
      }),
    ).toMatchObject({usesSurface: false, hasEdge: true});
    expect(
      searchFieldFill({
        fill: 'auto',
        muted: '#1111127f',
        surface: '#1f1f22',
        overlay: '#0000001a',
        page: '#111112',
        mode: 'dark',
      }).usesSurface,
    ).toBe(true);
    // Alpha-suffixed tokens read as their colour.
    expect(
      searchFieldFill({
        fill: 'auto',
        muted: '#1b1b1bff',
        surface: '#262626ff',
        overlay: '#0000001a',
        page: '#1b1b1bff',
        mode: 'dark',
      }).hasEdge,
    ).toBe(true);
    // Explicit fills are the caller's choice: no edge without Increase Contrast, however faint.
    expect(
      searchFieldFill({
        fill: 'surface',
        muted: '#1b1b1b',
        surface: '#262626',
        overlay: '#0000001a',
        page: '#1b1b1b',
        mode: 'dark',
      }).hasEdge,
    ).toBe(false);
    expect(
      searchFieldFill({
        fill: 'muted',
        muted: '#1b1b1b',
        surface: '#262626',
        overlay: '#0000001a',
        page: '#1b1b1b',
        mode: 'dark',
      }).hasEdge,
    ).toBe(false);
    // In the app's theme: Neutral dark draws a 1 pt edge on the field (a hairline was one device pixel: practically
    // invisible on build 57's dark Search tab), Neutral light none.
    const edge = (mode: 'light' | 'dark') =>
      withOS(
        'android',
        () =>
          flattenedStyle(
            field(renderWithTheme(<Controlled fill="auto" />, {mode})).parent!,
          ).borderWidth,
      );
    expect(edge('dark')).toBe(neutralTheme.dark.size.borderWidth);
    expect(edge('dark')).toBeGreaterThanOrEqual(1);
    expect(edge('light')).toBeUndefined();
    // The edge reads as a boundary: the emphasized border, a lightness step from the fill at least the faint-fill rule's,
    // in every theme and mode where `auto` draws it (Neutral dark: #525252 on #262626 is 19.7; the default border, white
    // at 10%, came out about 9 and drew as a barely visible line).
    let edged = 0;
    for (const {name, theme} of ASTRYX_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const style = withOS('android', () =>
          flattenedStyle(
            field(
              renderWithTheme(<Controlled fill="auto" />, {theme: name, mode}),
            ).parent!,
          ),
        );
        if (style.borderWidth === undefined) continue;
        edged += 1;
        expect([name, mode, style.borderColor]).toEqual([
          name,
          mode,
          theme[mode].color.borderEmphasized,
        ]);
        expect([
          name,
          mode,
          lightnessStep(style.borderColor, style.backgroundColor) >=
            AUTO_EDGE_BELOW[mode],
        ]).toEqual([name, mode, true]);
      }
    }
    expect(edged).toBeGreaterThan(0);
  });

  it('the one-line input carries no line height on iOS (React Native would set the typed line low and drop it on the first keystroke); the helper keeps it on Android', () => {
    // Jest runs as iOS: the input draws the body face and size, and the field's height centres the line.
    const input = field(renderWithTheme(<Controlled />));
    const style = flattenedStyle(input);
    expect(style.lineHeight).toBeUndefined();
    expect(style.fontSize).toBeGreaterThan(0);
    // The rule itself, per platform: iOS drops lineHeight, Android keeps the body leading.
    const body = {fontSize: 17, lineHeight: 22, fontFamily: 'Figtree-Regular'};
    expect(withOS('ios', () => singleLineInputText(body))).toEqual({
      fontSize: 17,
      fontFamily: 'Figtree-Regular',
    });
    expect(withOS('android', () => singleLineInputText(body))).toEqual(body);
  });

  it('iOS: the trailing slot while idle; focus (any source) shows Cancel in its place and calls onFocus; Cancel clears, blurs and calls onCancel', () => {
    withOS('ios', () => {
      const events: string[] = [];
      const tree = renderWithTheme(
        <Controlled
          trailing={trailing}
          onFocus={() => events.push('focus')}
          onBlur={() => events.push('blur')}
          onCancel={() => events.push('cancel')}
          onQuery={value => events.push(`query:${value}`)}
        />,
      );
      expect(queryByTestID(tree.root, 'avatar')).not.toBeNull();
      const clip = () =>
        tree.root.findAll(
          node =>
            node.props.testID === 'search-cancel-clip' &&
            typeof node.type === 'string',
        )[0]!;
      expect(clip().props.accessibilityElementsHidden).toBe(true);
      expect(clip().props.pointerEvents).toBe('none');
      act(() => field(tree).props.onChangeText('pier'));
      act(() => field(tree).props.onFocus());
      expect(queryByTestID(tree.root, 'avatar')).toBeNull();
      expect(clip().props.accessibilityElementsHidden).toBe(false);
      expect(clip().props.pointerEvents).toBe('box-none');
      press(findByTestID(tree.root, 'search-cancel'));
      expect(events).toEqual(['query:pier', 'focus', 'query:', 'cancel']);
      expect(field(tree).props.value).toBe('');
      expect(queryByTestID(tree.root, 'avatar')).not.toBeNull();
    });
  });

  it('hasCancel false: no Cancel (iOS) or Back (Android) ever, even with hasPersistentCancel; the capsule stays the full width while editing', () => {
    withOS('ios', () => {
      const tree = renderWithTheme(
        <Controlled hasCancel={false} hasPersistentCancel />,
      );
      const clip = () =>
        tree.root.findAll(
          node =>
            node.props.testID === 'search-cancel-clip' &&
            typeof node.type === 'string',
        )[0]!;
      let row: ReactTestInstance | null = clip().parent;
      while (
        row &&
        !(
          typeof row.type === 'string' &&
          typeof row.props.onLayout === 'function'
        )
      )
        row = row.parent;
      act(() =>
        row!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
        }),
      );
      act(() =>
        field(tree).parent!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
        }),
      );
      act(() => field(tree).props.onFocus());
      act(() => field(tree).props.onChangeText('pier'));
      expect(clip().props).toMatchObject({
        accessibilityElementsHidden: true,
        pointerEvents: 'none',
      });
      expect(flattenedStyle(clip()).width ?? 0).toBe(0);
      expect(
        capsuleGeometry(findByTestID(tree.root, 'search-capsule'), 44).length,
      ).toBe(300);
      // The field's own inline clear stays (the query is cleared in place).
      expect(
        tree.root.findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.accessibilityLabel === 'Clear, Search places',
        ).length,
      ).toBeGreaterThan(0);
    });
    withOS('android', () => {
      const tree = renderWithTheme(<Controlled hasCancel={false} />);
      act(() => field(tree).props.onFocus());
      expect(queryByTestID(tree.root, 'search-back')).toBeNull();
    });
    expect(SEARCH_FIELD_CONTRACT.core.hasCancel).toMatchObject({
      kind: 'boolean',
      default: true,
    });
  });

  it('iOS: Cancel slides in to its own width plus the gap, on the fast timing; under Reduce Motion it jumps', () => {
    withOS('ios', () => {
      jest.useFakeTimers();
      try {
        const tree = renderWithTheme(<Controlled />);
        const clipNode = () =>
          tree.root.findAll(
            node =>
              node.props.testID === 'search-cancel-clip' &&
              typeof node.type === 'string',
          )[0]!;
        // M4: Cancel lays out in a fixed-width box (never squeezed by the 0-wide clip, which truncated it to "C…");
        // the measured element inside it keeps the button's natural width.
        const measureBox = clipNode().children[0] as ReactTestInstance;
        expect(flattenedStyle(measureBox)).toMatchObject({
          position: 'absolute',
          width: CANCEL_MEASURE_WIDTH,
          alignItems: 'flex-start',
        });
        const cancelBox = measureBox.findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.onLayout === 'function',
        )[0]!;
        act(() =>
          cancelBox.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 64, height: 32}},
          }),
        );
        expect(flattenedStyle(clipNode()).width).toBe(0);
        // The field's capsule is drawn behind it once the row and the field are measured (a NativeCapsule, so it can
        // narrow on the native driver), as long as the row less the trailing slot at rest.
        let row: ReactTestInstance | null = clipNode().parent;
        while (
          row &&
          !(
            typeof row.type === 'string' &&
            typeof row.props.onLayout === 'function'
          )
        )
          row = row.parent;
        act(() =>
          row!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
          }),
        );
        act(() =>
          field(tree).parent!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
          }),
        );
        const capsule = () => findByTestID(tree.root, 'search-capsule');
        expect(capsuleGeometry(capsule(), 44).length).toBe(300);
        act(() => field(tree).props.onFocus());
        // The layout makes Cancel's room at once (its width plus the gap). From that first frame the capsule is the full
        // width (Cancel still off): it does not wait for the field's next layout report.
        const room = 64 + neutralTheme.light.space.s2;
        expect(flattenedStyle(clipNode()).width).toBe(room);
        expect(capsuleGeometry(capsule(), 44).length).toBe(300);
        expect(middleSpansCaps(capsuleGeometry(capsule(), 44), 44)).toBe(true);
        act(() => {
          jest.advanceTimersByTime(1000);
        });
        // Settled: the capsule matches the laid-out field (300 less Cancel's room), with no further layout report.
        expect(capsuleGeometry(capsule(), 44).length).toBe(300 - room);
        const drawnCancel = StyleSheet.flatten(measureBox.props.style) as {
          opacity: {__getValue(): number};
          transform: Array<{translateX: {__getValue(): number}}>;
        };
        expect(drawnCancel.opacity.__getValue()).toBe(1);
        expect(drawnCancel.transform[0]!.translateX.__getValue()).toBe(0);
        // Blurred: from the first frame the capsule still matches the laid-out field (Cancel's room is still there), then
        // widens as Cancel slides out; the room leaves the layout once Cancel has gone, when the capsule is full width.
        act(() => field(tree).props.onBlur());
        expect(flattenedStyle(clipNode()).width).toBe(room);
        expect(capsuleGeometry(capsule(), 44).length).toBe(300 - room);
        act(() => {
          jest.advanceTimersByTime(1000);
        });
        expect(flattenedStyle(clipNode()).width).toBe(0);
        expect(capsuleGeometry(capsule(), 44).length).toBe(300);
      } finally {
        jest.clearAllTimers();
      }
    });
  });

  it('iOS: with a trailing slot the capsule at rest stops before it; focused (the slot gone) it spans to Cancel', () => {
    withOS('ios', () => {
      jest.useFakeTimers();
      try {
        const tree = renderWithTheme(<Controlled trailing={trailing} />);
        const clipNode = () =>
          tree.root.findAll(
            node =>
              node.props.testID === 'search-cancel-clip' &&
              typeof node.type === 'string',
          )[0]!;
        const measureBox = clipNode().children[0] as ReactTestInstance;
        act(() =>
          measureBox
            .findAll(
              node =>
                typeof node.type === 'string' &&
                typeof node.props.onLayout === 'function',
            )[0]!
            .props.onLayout({
              nativeEvent: {layout: {x: 0, y: 0, width: 64, height: 32}},
            }),
        );
        let row: ReactTestInstance | null = clipNode().parent;
        while (
          row &&
          !(
            typeof row.type === 'string' &&
            typeof row.props.onLayout === 'function'
          )
        )
          row = row.parent;
        act(() =>
          row!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
          }),
        );
        const side = findByTestID(tree.root, 'avatar').parent!;
        let slot: ReactTestInstance | null = side;
        while (
          slot &&
          !(
            typeof slot.type === 'string' &&
            typeof slot.props.onLayout === 'function'
          )
        )
          slot = slot.parent;
        act(() =>
          slot!.props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 40, height: 40}},
          }),
        );
        act(() =>
          field(tree).parent!.props.onLayout({
            nativeEvent: {
              layout: {
                x: 0,
                y: 0,
                width: 300 - 40 - neutralTheme.light.space.s2,
                height: 44,
              },
            },
          }),
        );
        const capsule = () => findByTestID(tree.root, 'search-capsule');
        expect(capsuleGeometry(capsule(), 44).length).toBe(
          300 - 40 - neutralTheme.light.space.s2,
        );
        act(() => field(tree).props.onFocus());
        expect(capsuleGeometry(capsule(), 44).length).toBe(300);
        act(() => {
          jest.advanceTimersByTime(1000);
        });
        expect(capsuleGeometry(capsule(), 44).length).toBe(
          300 - 64 - neutralTheme.light.space.s2,
        );
      } finally {
        jest.clearAllTimers();
      }
    });
  });

  it('iOS, large text: the field keeps at least half the row and Cancel stays on one line, its growth capped (UISearchBar at AX5)', () => {
    withOS('ios', () => {
      const tree = renderWithTheme(<Controlled trailing={trailing} />);
      act(() => field(tree).props.onFocus());
      // The field's box: grows into the row, shrinks for Cancel, but never below half the row.
      const capsule = field(tree).parent!;
      let box: ReactTestInstance | null = capsule.parent;
      while (
        box &&
        !(
          typeof box.type === 'string' &&
          flattenedStyle(box).minWidth !== undefined
        )
      )
        box = box.parent;
      expect(flattenedStyle(box!)).toMatchObject({
        minWidth: '50%',
        flexGrow: 1,
        flexShrink: 1,
      });
      const cancelLabel = findByTestID(tree.root, 'search-cancel').findAll(
        node =>
          node.type === Text ||
          (typeof node.type === 'string' && node.props.children === 'Cancel'),
      )[0]!;
      expect(cancelLabel.props.numberOfLines).toBe(1);
      expect(cancelLabel.props.ellipsizeMode).toBe('tail');
      // Once the row is measured, Cancel lays out in at most half of it (less the gap), so it truncates instead of being cut.
      let row: ReactTestInstance | null = box!.parent;
      while (
        row &&
        !(
          typeof row.type === 'string' &&
          typeof row.props.onLayout === 'function'
        )
      )
        row = row.parent;
      act(() =>
        row!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
        }),
      );
      const measureBox = findByTestID(tree.root, 'search-cancel-clip').findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).position === 'absolute',
      )[0]!;
      expect(flattenedStyle(measureBox).width).toBe(
        150 - neutralTheme.light.space.s2,
      );
    });
  });

  it("iOS at the largest text size: words, magnifier and clear keep UISearchTextField's size (build 57, AX5: the typed text grew, the placeholder did not, the × became a 33 pt glyph)", () => {
    withOS('ios', () => {
      // React Native's Jest window reports a font scale of 2: the drawn size is the style's size times it.
      const {fontScale} = Dimensions.get('window');
      const drawn = (t: ReactTestRenderer) =>
        (flattenedStyle(field(t)).fontSize as number) * fontScale;
      const base = renderWithTheme(<Controlled trailing={trailing} />);
      const large = renderWithTheme(<Controlled trailing={trailing} />, {
        textScale: 3.1,
      });
      // One font for the typed words and the placeholder (UITextField draws its placeholder in the field's own font), at
      // the default size at every text size, with no Dynamic Type ramp scaling it past that.
      expect(drawn(large)).toBeCloseTo(drawn(base), 5);
      expect(field(large).props.dynamicTypeRamp).toBeUndefined();
      // The magnifier stays while editing at every size, at its fixed 16 pt frame.
      act(() => field(large).props.onFocus());
      const sized = (node: ReactTestInstance) =>
        flattenedStyle(
          node.findAll(
            host =>
              typeof host.type === 'string' &&
              typeof flattenedStyle(host).width === 'number',
          )[0]!,
        ).width;
      const magnifier = large.root.findAll(
        node => node.props.icon === 'search' && typeof node.type !== 'string',
      )[0]!;
      expect(sized(magnifier)).toBe(16);
      // The clear button: a 17 pt filled circle in the secondary icon colour, the × cut out of it in the field's fill
      // (muted by default), one size at every text size; a button named for the field with the hint.
      act(() => field(large).props.onChangeText('gyp'));
      const clear = findByTestID(large.root, 'search-clear');
      expect(clear.props).toMatchObject({
        accessibilityRole: 'button',
        accessibilityLabel: 'Clear, Search places',
      });
      expect(clear.props.accessibilityHint).toBeUndefined();
      const circle = clear.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).borderRadius === SEARCH_CLEAR_CIRCLE / 2,
      )[0]!;
      expect(flattenedStyle(circle)).toMatchObject({
        width: SEARCH_CLEAR_CIRCLE,
        height: SEARCH_CLEAR_CIRCLE,
        backgroundColor: neutralTheme.light.color.iconSecondary,
      });
      const glyph = clear.findAll(
        node => node.props.icon === 'close' && typeof node.type !== 'string',
      )[0]!;
      expect(sized(glyph)).toBe(SEARCH_CLEAR_GLYPH);
      // The × is cut out in the colour the field shows, opaque: core's defaults have a translucent muted (#0536590c), which
      // drawn as is would leave a plain grey dot.
      for (const theme of ['neutral', 'coreDefaults'] as const) {
        for (const mode of ['light', 'dark'] as const) {
          const t = renderWithTheme(<Controlled value="gyp" />, {theme, mode});
          const cut = findByTestID(t.root, 'search-clear').findAllByType(
            SurroundingText,
          )[0]!.props.color as string;
          expect(cut).toMatch(/^#[0-9a-f]{6}$/i);
        }
      }
    });
  });

  it("Android: Back and the trailing control sit on the words' centre line (a Button aligns itself to its line's start outside a Stack: Back sat ~11 dp high)", () => {
    withOS('android', () => {
      const tree = renderWithTheme(<Controlled trailing={trailing} />);
      const fieldRow = field(tree).parent!;
      expect(flattenedStyle(fieldRow).alignItems).toBe('center');
      // The control's own wrapper in the row: a plain slot with no alignment of its own (the row centres it).
      const slotOf = (node: ReactTestInstance) => {
        let at: ReactTestInstance | null = node;
        while (at && at.parent !== fieldRow) at = at.parent;
        return at;
      };
      // At rest: the trailing control.
      const avatar = findByTestID(tree.root, 'avatar');
      const trailingSlot = slotOf(avatar)!;
      expect(trailingSlot.props.testID).not.toBe('avatar');
      expect(flattenedStyle(trailingSlot).justifyContent).toBe('center');
      expect(flattenedStyle(trailingSlot).alignSelf).toBeUndefined();
      // Editing: Back.
      act(() => field(tree).props.onFocus());
      const back = findByTestID(tree.root, 'search-back');
      const backSlot = slotOf(back)!;
      expect(flattenedStyle(backSlot).justifyContent).toBe('center');
      expect(
        backSlot.findAll(node => node.props.testID === 'search-back').length,
      ).toBeGreaterThan(0);
      expect(backSlot.props.testID).toBeUndefined();
      expect(flattenedStyle(backSlot).alignSelf).toBeUndefined();
    });
  });

  it('hasAutoFocus: iOS focuses at mount (autoFocus); Android on the next frame (keys typed right after opening search land: they were lost while focus waited), and once settled again only if focus was lost, never while focused', async () => {
    const ios = renderWithTheme(<Controlled hasAutoFocus />);
    expect(field(ios).props.autoFocus).toBe(true);
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    const select = jest
      .spyOn(Platform, 'select')
      .mockImplementation(((spec: Record<string, unknown>) =>
        'android' in spec ? spec.android : spec.default) as never);
    jest.useFakeTimers();
    try {
      const run = async (stillFocused: boolean) => {
        const tree = renderWithTheme(<Controlled hasAutoFocus />);
        const instance = tree.root.findByType(RNTextInput).instance as {
          focus: () => void;
          isFocused: () => boolean;
        };
        const focus = jest
          .spyOn(instance, 'focus')
          .mockImplementation(() => undefined);
        jest
          .spyOn(instance, 'isFocused')
          .mockImplementation(() => stillFocused);
        focus.mockClear();
        // The next frame: one focus.
        await act(async () => {
          jest.advanceTimersByTime(20);
        });
        const early = focus.mock.calls.length;
        for (let i = 0; i < 6; i += 1) {
          await act(async () => {
            jest.advanceTimersByTime(40);
          });
        }
        return {early, total: focus.mock.calls.length, tree, focus};
      };
      const focused = await run(true);
      expect(focused.early).toBe(1);
      // Still focused once settled: no second focus (it could drop letters being typed).
      expect(focused.total).toBe(1);
      const lost = await run(false);
      expect(lost.early).toBe(1);
      // Focus lost in the previous field's teardown: focused again once.
      expect(lost.total).toBe(2);
      // A later render never focuses again (React Native's TextInput mock shares one focus mock: count the change).
      const before = lost.focus.mock.calls.length;
      act(() => field(focused.tree).props.onChangeText('h'));
      for (let i = 0; i < 4; i += 1) {
        await act(async () => {
          jest.runOnlyPendingTimers();
        });
      }
      expect(lost.focus.mock.calls.length).toBe(before);
    } finally {
      select.mockRestore();
      jest.useRealTimers();
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    }
  });

  it("iOS 26+: the way out is the system's 44 pt glass × circle beside the pill (named Cancel, the same press: clears, blurs, onCancel), shown while editing or with hasPersistentCancel, never with hasCancel false; before iOS 26 the word Cancel", () => {
    const version = Platform.Version;
    try {
      withOS('ios', () => {
        Object.defineProperty(Platform, 'Version', {
          value: '26.0',
          configurable: true,
        });
        const events: string[] = [];
        const queries: string[] = [];
        const tree = renderWithTheme(
          <Controlled
            value="pier"
            onQuery={value => queries.push(value)}
            onCancel={() => events.push('cancel')}
          />,
        );
        act(() => field(tree).props.onFocus());
        const close = tree.root.findAll(
          node => node.type === IconButton && node.props.id === 'search-cancel',
        )[0]!;
        // The circle's slot never fades (a glass view created at opacity 0 and faded in never draws its glass on iOS 26):
        // the clip and the slide hide it, at rest and while editing.
        const slotOpacity = (t: ReturnType<typeof renderWithTheme>) => {
          let at: ReactTestInstance | null = t.root.findAll(
            node =>
              node.type === IconButton && node.props.id === 'search-cancel',
          )[0]!;
          const values: unknown[] = [];
          while (at && at.props.testID !== 'search-cancel-clip') {
            if (typeof at.type === 'string')
              values.push(StyleSheet.flatten(at.props.style)?.opacity);
            at = at.parent;
          }
          return values.filter(value => value !== undefined);
        };
        expect(slotOpacity(tree).every(value => value === 1)).toBe(true);
        // At rest the circle is not mounted (nothing to show; its slot is not clipped), and the slot never clips it.
        const atRest = renderWithTheme(<Controlled />);
        expect(
          atRest.root.findAll(
            node =>
              node.type === IconButton && node.props.id === 'search-cancel',
          ),
        ).toHaveLength(0);
        expect(
          StyleSheet.flatten(
            findByTestID(tree.root, 'search-cancel-clip').props.style,
          ).overflow,
        ).toBe('visible');
        // Named "Close", as the system's round glass × (and Swift's); the pre-26 text button stays "Cancel".
        expect(close.props).toMatchObject({
          surface: 'glass',
          icon: 'close',
          label: 'Close',
        });
        // No word Cancel drawn.
        expect(
          findByTestID(tree.root, 'search-cancel-clip').findAll(
            node =>
              typeof node.type === 'string' && node.props.children === 'Cancel',
          ),
        ).toHaveLength(0);
        press(findByTestID(tree.root, 'search-cancel'));
        expect(events).toEqual(['cancel']);
        expect(queries).toEqual(['']);
        const persistent = renderWithTheme(<Controlled hasPersistentCancel />);
        expect(
          persistent.root.findAll(
            node =>
              node.type === IconButton && node.props.id === 'search-cancel',
          ),
        ).toHaveLength(1);
        const none = renderWithTheme(<Controlled hasCancel={false} />);
        act(() => field(none).props.onFocus());
        expect(
          findByTestID(none.root, 'search-cancel-clip').props
            .accessibilityElementsHidden,
        ).toBe(true);
        // Before iOS 26: the word Cancel.
        Object.defineProperty(Platform, 'Version', {
          value: '18.4',
          configurable: true,
        });
        const old = renderWithTheme(<Controlled hasPersistentCancel />);
        expect(
          old.root.findAll(
            node =>
              node.type === IconButton && node.props.id === 'search-cancel',
          ),
        ).toHaveLength(0);
        expect(textContent(findByTestID(old.root, 'search-cancel'))).toBe(
          'Cancel',
        );
        // An app's cancelLabel names either form.
        Object.defineProperty(Platform, 'Version', {
          value: '26.2',
          configurable: true,
        });
        const named = renderWithTheme(
          <Controlled hasPersistentCancel cancelLabel="Done" />,
        );
        expect(
          named.root.findAll(
            node =>
              node.type === IconButton && node.props.id === 'search-cancel',
          )[0]!.props.label,
        ).toBe('Done');
      });
    } finally {
      Object.defineProperty(Platform, 'Version', {
        value: version,
        configurable: true,
      });
    }
  });

  it('Android (Material 3): the magnifier becomes Back while editing; the trailing slot sits inside the bar until there is a query', () => {
    withOS('android', () => {
      const events: string[] = [];
      const tree = renderWithTheme(
        <Controlled
          trailing={trailing}
          onCancel={() => events.push('cancel')}
        />,
      );
      expect(queryByTestID(tree.root, 'search-back')).toBeNull();
      expect(queryByTestID(tree.root, 'avatar')).not.toBeNull();
      expect(queryByTestID(tree.root, 'search-cancel')).toBeNull();
      act(() => field(tree).props.onFocus());
      expect(queryByTestID(tree.root, 'avatar')).toBeNull();
      const back = findByTestID(tree.root, 'search-back');
      expect(back.props.accessibilityLabel).toBe('Cancel');
      press(back);
      expect(events).toEqual(['cancel']);
      expect(queryByTestID(tree.root, 'search-back')).toBeNull();
    });
  });

  it('hasPersistentCancel: Cancel (iOS) and Back (Android) stay while unfocused, in place of trailing; they clear and call onCancel', () => {
    withOS('ios', () => {
      const events: string[] = [];
      const tree = renderWithTheme(
        <Controlled
          trailing={trailing}
          hasPersistentCancel
          value="pier"
          onCancel={() => events.push('cancel')}
          onQuery={q => events.push(`query:${q}`)}
        />,
      );
      const clip = () =>
        tree.root.findAll(
          node =>
            node.props.testID === 'search-cancel-clip' &&
            typeof node.type === 'string',
        )[0]!;
      expect(queryByTestID(tree.root, 'avatar')).toBeNull();
      expect(clip().props.accessibilityElementsHidden).toBe(false);
      expect(clip().props.pointerEvents).toBe('box-none');
      press(findByTestID(tree.root, 'search-cancel'));
      expect(events).toEqual(['query:', 'cancel']);
      // Still shown after Cancel: the way out is persistent; a second Cancel on an empty query reports no change.
      expect(clip().props.accessibilityElementsHidden).toBe(false);
      press(findByTestID(tree.root, 'search-cancel'));
      expect(events).toEqual(['query:', 'cancel', 'cancel']);
      // Drawn at once on mount (no slide-in): the clip already has Cancel's width once measured.
      const measureBox = clip().children[0] as ReactTestInstance;
      const cancelBox = measureBox.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.onLayout === 'function',
      )[0]!;
      act(() =>
        cancelBox.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 64, height: 32}},
        }),
      );
      expect(flattenedStyle(clip()).width).toBe(
        64 + neutralTheme.light.space.s2,
      );
    });
    withOS('android', () => {
      const events: string[] = [];
      const tree = renderWithTheme(
        <Controlled
          trailing={trailing}
          hasPersistentCancel
          onCancel={() => events.push('cancel')}
        />,
      );
      press(findByTestID(tree.root, 'search-back'));
      expect(events).toEqual(['cancel']);
      expect(queryByTestID(tree.root, 'search-back')).not.toBeNull();
    });
  });

  it('autoCapitalize reaches the field (default sentences, as the system search bars); no AutoFill (textContentType none, autoComplete off) unless given; cancelLabel names Cancel (iOS) and Back (Android)', () => {
    withOS('ios', () => {
      const plain = renderWithTheme(<Controlled />);
      expect(findByTestID(plain.root, 'search').props).toMatchObject({
        autoCapitalize: 'sentences',
        textContentType: 'none',
        autoComplete: 'off',
      });
      const given = renderWithTheme(
        <Controlled textContentType="location" autoComplete="street-address" />,
      );
      expect(findByTestID(given.root, 'search').props).toMatchObject({
        textContentType: 'location',
        autoComplete: 'street-address',
      });
      const tree = renderWithTheme(
        <Controlled
          autoCapitalize="words"
          cancelLabel="Done"
          hasPersistentCancel
        />,
      );
      expect(findByTestID(tree.root, 'search').props.autoCapitalize).toBe(
        'words',
      );
      expect(textContent(findByTestID(tree.root, 'search-cancel'))).toBe(
        'Done',
      );
      expect(SEARCH_FIELD_CONTRACT.core.autoCapitalize).toMatchObject({
        kind: 'enum',
        default: 'sentences',
      });
      expect(SEARCH_FIELD_CONTRACT.core.textContentType).toMatchObject({
        kind: 'string',
        default: 'none',
      });
      expect(SEARCH_FIELD_CONTRACT.core.autoComplete).toMatchObject({
        kind: 'string',
        default: 'off',
      });
      expect(SEARCH_FIELD_CONTRACT.core.cancelLabel).toMatchObject({
        kind: 'string',
        required: false,
      });
    });
    withOS('android', () => {
      const tree = renderWithTheme(
        <Controlled cancelLabel="Done" hasPersistentCancel />,
      );
      expect(
        findByTestID(tree.root, 'search-back').props.accessibilityLabel,
      ).toBe('Done');
    });
  });

  it('clear: shown with a query, empties it and keeps focus; disabled: not editable and no clear', () => {
    const queries: string[] = [];
    const tree = renderWithTheme(
      <Controlled value="pier" onQuery={value => queries.push(value)} />,
    );
    const clearButton = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityLabel === 'Clear, Search places' &&
        typeof node.props.onTouchStart === 'function',
    )[0];
    const clearAny =
      clearButton ??
      tree.root.findAll(
        node =>
          typeof node.props.accessibilityLabel === 'string' &&
          node.props.accessibilityLabel.startsWith('Clear') &&
          typeof node.type === 'string',
      )[0]!;
    press(clearAny);
    expect(queries).toEqual(['']);
    const disabled = renderWithTheme(<Controlled value="pier" isDisabled />);
    expect(field(disabled).props.editable).toBe(false);
    expect(
      disabled.root.findAll(
        node =>
          typeof node.props.accessibilityLabel === 'string' &&
          node.props.accessibilityLabel.startsWith('Clear'),
      ),
    ).toHaveLength(0);
  });

  it('onEnter: the Search key submits; blur leaves editing and calls onBlur', () => {
    const events: string[] = [];
    const tree = renderWithTheme(
      <Controlled
        onEnter={() => events.push('enter')}
        onBlur={() => events.push('blur')}
      />,
    );
    act(() => field(tree).props.onSubmitEditing());
    act(() => field(tree).props.onFocus());
    act(() => field(tree).props.onBlur());
    expect(events).toEqual(['enter', 'blur']);
  });

  it('press controller: Cancel is a controlled press; a still tap cancels, travel past the slop does not', () => {
    withOS('ios', () => {
      jest.useFakeTimers();
      try {
        const cancels: string[] = [];
        const tree = renderWithTheme(
          <Controlled onCancel={() => cancels.push('cancel')} />,
        );
        act(() => field(tree).props.onFocus());
        const target = () =>
          pressHostOf(findByTestID(tree.root, 'search-cancel'));
        expect(isPressControlled(target().props.onTouchStart)).toBe(true);
        finger(target(), 10, 10).move(10, 60).release();
        expect(cancels).toEqual([]);
        finger(target(), 10, 10).release();
        expect(cancels).toEqual(['cancel']);
      } finally {
        jest.clearAllTimers();
      }
    });
  });

  it('reads the theme: neutral and y2k differ', () => {
    expectTwoThemes(
      <SearchField id="search" label="Search" value="" />,
      root => [findByTestID(root, 'search').parent!],
    );
  });
});
