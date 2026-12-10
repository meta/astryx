// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Contract tests for the `./navigation` value exports no other test pinned (audit round 5, item 3): the token option
 * helpers and their constants, the screen helpers, the docked band, the linking context and `getPathFromState`.
 * Every name is imported from the entry (`./index`), so a rename or removal there fails here. `npm run check:source`
 * keeps every value export of the entry named in at least one test.
 */
import React, {useContext} from 'react';
import {Platform, RefreshControl, StyleSheet, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {
  DEFAULT_LARGE_TITLE_TYPE,
  DockedBarBand,
  LinkingContext,
  NO_SCROLL_EDGE_EFFECTS,
  NavigationRoot,
  SCROLL_EDGE_EFFECTS,
  SHEET_DETENTS,
  ScreenFill,
  TAB_BAR_MINIMIZE_BEHAVIOR,
  chatScreenOptions,
  createStack,
  getPathFromState,
  getStateFromPath,
  largeTitleFont,
  searchBarOptions,
  sheetOptions,
  stackOptions,
  tabOptions,
  titleMenuOptions,
  useLinkBuilder,
  useNavigationOptions,
  useScreenInsets,
  useScreenContentStyle,
  useScreenScrollProps,
} from './index';
import {LARGE_TITLE_MAX_TEXT_SCALE} from './chrome/options';
import type {
  DockedBarBandProps,
  LinkingConfig,
  LinkingContextValue,
  LinkingOptions,
  NavigationOptionsSet,
  ScreenRefresh,
  ScreenScrollProps,
  StackOptions,
} from './index';
import {ScreenInsetsProvider} from './core/insets';
import {mergeScreenContentStyle} from './chrome/screen';
import {InsetsProvider, ZERO_INSETS} from '../platform/insets';
import type {Insets4} from '../platform/insets';
import {DockedBarView} from '../BottomAccessory/internal/dockedBar';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {createFontResolver} from '../theme/fonts';
import {flattenedStyle, themedElement} from '../../test/render';
import type {RenderWithThemeOptions} from '../../test/render';

const original = {OS: Platform.OS, Version: Platform.Version};
function setPlatform(os: string, version: string | number): void {
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  Object.defineProperty(Platform, 'Version', {
    value: version,
    configurable: true,
  });
}
afterEach(() => setPlatform(original.OS, original.Version));

/** Mounts without StrictMode. */
function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

function astryxFor(options: RenderWithThemeOptions = {}): Astryx {
  let value: Astryx | undefined;
  function Probe() {
    value = useAstryx();
    return null;
  }
  mount(themedElement(<Probe />, options));
  return value!;
}

/** The host view carrying `testID` (the composite above it carries the same props). */
function hostByTestID(
  tree: ReactTestRenderer,
  testID: string,
): ReactTestInstance {
  const found = tree.root.findAll(
    node => node.props.testID === testID && typeof node.type === 'string',
  );
  expect(found.length).toBeGreaterThan(0);
  return found[0]!;
}

function backgroundOf(options: StackOptions): unknown {
  return (options.contentStyle as {backgroundColor?: unknown}).backgroundColor;
}

/** A tree with pinned window insets and, when `screen` is given, a screen whose host reported those insets. */
function insetsTree(
  child: React.ReactElement,
  {
    window = ZERO_INSETS,
    screen,
    theme,
  }: {window?: Insets4; screen?: Insets4; theme?: RenderWithThemeOptions} = {},
): React.ReactElement {
  const inner = screen ? (
    <ScreenInsetsProvider base={screen}>{child}</ScreenInsetsProvider>
  ) : (
    child
  );
  return themedElement(
    <InsetsProvider insets={window}>{inner}</InsetsProvider>,
    theme,
  );
}

describe('option constants', () => {
  it('DEFAULT_LARGE_TITLE_TYPE is display-2: the large title stackOptions uses unless largeTitleType overrides it', () => {
    const a = astryxFor();
    expect(DEFAULT_LARGE_TITLE_TYPE).toBe('display-2');
    expect(largeTitleFont(a)).toEqual(
      largeTitleFont(a, DEFAULT_LARGE_TITLE_TYPE),
    );
    expect(stackOptions(a).headerLargeTitleStyle).toMatchObject(
      largeTitleFont(a),
    );
    const stepped = stackOptions(a, {largeTitleType: 'display-3'});
    expect(stepped.headerLargeTitleStyle).toMatchObject(
      largeTitleFont(a, 'display-3'),
    );
    // The override is read, not passed on as a screen option.
    expect(stepped).not.toHaveProperty('largeTitleType');
  });

  it('the large title grows with the text size up to xxxLarge (LARGE_TITLE_MAX_TEXT_SCALE) and stops there, as UIKit does (AX5 truncated "Comp…" and opened pushed pages collapsed)', () => {
    const base = astryxFor();
    const at = (textScale: number) =>
      largeTitleFont({...base, textScale} as Astryx).fontSize as number;
    const token = at(1);
    expect(at(1.2)).toBeCloseTo(token * 1.2, 1);
    expect(at(LARGE_TITLE_MAX_TEXT_SCALE)).toBeCloseTo(
      token * LARGE_TITLE_MAX_TEXT_SCALE,
      1,
    );
    for (const textScale of [1.6, 2.35, 3.12])
      expect(at(textScale)).toBe(at(LARGE_TITLE_MAX_TEXT_SCALE));
    expect(
      stackOptions({...base, textScale: 3.12} as Astryx).headerLargeTitleStyle,
    ).toMatchObject({fontSize: at(LARGE_TITLE_MAX_TEXT_SCALE)});
    // The inline title is UIKit's (it keeps growing); only the large title is held.
  });

  it("the bar's titles take the theme's family at UIKit's weights: the large title bold, the inline title semibold (the registry's nearest face; Bold Text one step heavier); the size stays the type's", () => {
    const base = astryxFor();
    const registry = {
      Figtree: {
        400: 'Figtree-Regular',
        600: 'Figtree-SemiBold',
        700: 'Figtree-Bold',
        800: 'Figtree-ExtraBold',
      },
    };
    const a = {...base, fonts: createFontResolver(registry)} as Astryx;
    expect(largeTitleFont(a)).toMatchObject({
      fontFamily: 'Figtree-Bold',
      fontWeight: '700',
    });
    expect(largeTitleFont(a).fontSize).toBe(largeTitleFont(base).fontSize);
    expect(stackOptions(a).headerLargeTitleStyle).toMatchObject({
      fontFamily: 'Figtree-Bold',
      fontWeight: '700',
    });
    expect(stackOptions(a).headerTitleStyle).toMatchObject({
      fontFamily: 'Figtree-SemiBold',
      fontWeight: '600',
    });
    expect(largeTitleFont({...a, isBoldText: true} as Astryx)).toMatchObject({
      fontFamily: 'Figtree-ExtraBold',
      fontWeight: '800',
    });
    // No registered face (the system font): the weight alone.
    expect(largeTitleFont(base).fontWeight).toBe('700');
    expect(largeTitleFont(base).fontFamily).toBeUndefined();
  });

  // Regression: the Android top bar showed Material's default surface (a lavender tint) instead of the theme's
  // page colour, status-bar band included. iOS keeps its transparent bar (the system's material).
  it("stackOptions on Android paints the bar with the theme's page colour (the surface once scrolled); iOS keeps the transparent system bar", () => {
    const a = astryxFor();
    setPlatform('android', 36);
    const page = StyleSheet.flatten(
      stackOptions(a).contentStyle,
    )?.backgroundColor;
    // Scrolled (StackScreen revision 18): the theme's surface, as Material's lifted bar is a surface container; a theme
    // whose surface differs from its page gets no hairline.
    expect(stackOptions(a).headerStyle).toEqual({
      backgroundColor: page,
      scrolledBackgroundColor: expect.stringMatching(/^#/),
    });
    expect(stackOptions(a).headerStyle?.scrolledBackgroundColor).not.toBe(page);
    // A surface equal to the page (Chocolate light): the theme's border as a hairline once scrolled, or the lift would not show.
    const flat = {
      ...a,
      tokens: {
        ...a.tokens,
        color: {
          ...a.tokens.color,
          backgroundSurface: a.tokens.color.backgroundBody,
        },
      },
    } as Astryx;
    expect(stackOptions(flat).headerStyle).toEqual({
      backgroundColor: page,
      scrolledBackgroundColor: page,
      scrolledBorderColor: expect.stringMatching(/^#/),
    });
    // An app's own headerStyle wins.
    expect(
      stackOptions(a, {headerStyle: {backgroundColor: '#123456'}}).headerStyle,
    ).toEqual({backgroundColor: '#123456'});
    setPlatform('ios', '26.0');
    expect(stackOptions(a)).not.toHaveProperty('headerStyle');
  });

  it('SCROLL_EDGE_EFFECTS / NO_SCROLL_EDGE_EFFECTS: soft vs hidden; stackOptions / chatScreenOptions set copies on iOS 26+ only', () => {
    expect(SCROLL_EDGE_EFFECTS).toEqual({top: 'soft', bottom: 'soft'});
    expect(NO_SCROLL_EDGE_EFFECTS).toEqual({top: 'hidden', bottom: 'hidden'});
    const a = astryxFor();
    setPlatform('ios', '26.0');
    const stack = stackOptions(a);
    const chat = chatScreenOptions(a);
    expect(stack.scrollEdgeEffects).toEqual(SCROLL_EDGE_EFFECTS);
    expect(stack.scrollEdgeEffects).not.toBe(SCROLL_EDGE_EFFECTS);
    // A chat thread: the soft top edge under the bar; the bottom hidden (the transcript ends at the docked composer).
    expect(chat.scrollEdgeEffects).toEqual({top: 'soft', bottom: 'hidden'});
    expect(
      stackOptions(a, {scrollEdgeEffects: {...NO_SCROLL_EDGE_EFFECTS}})
        .scrollEdgeEffects,
    ).toEqual(NO_SCROLL_EDGE_EFFECTS);
    setPlatform('ios', '18.4');
    expect(stackOptions(a)).not.toHaveProperty('scrollEdgeEffects');
    expect(chatScreenOptions(a)).not.toHaveProperty('scrollEdgeEffects');
    setPlatform('android', 36);
    expect(stackOptions(a)).not.toHaveProperty('scrollEdgeEffects');
    expect(chatScreenOptions(a)).not.toHaveProperty('scrollEdgeEffects');
  });

  it("SHEET_DETENTS: UIKit's medium and large; sheetOptions takes a copy, and an override replaces it", () => {
    const a = astryxFor();
    expect(SHEET_DETENTS).toEqual([0.5, 1]);
    const sheet = sheetOptions(a);
    expect(sheet.sheetAllowedDetents).toEqual([...SHEET_DETENTS]);
    expect(sheet.sheetAllowedDetents).not.toBe(SHEET_DETENTS);
    expect(
      sheetOptions(a, {sheetAllowedDetents: [0.3]}).sheetAllowedDetents,
    ).toEqual([0.3]);
  });

  it('TAB_BAR_MINIMIZE_BEHAVIOR: onScrollDown, the tabOptions default; an override wins', () => {
    const a = astryxFor();
    expect(TAB_BAR_MINIMIZE_BEHAVIOR).toBe('onScrollDown');
    expect(tabOptions(a).tabBarMinimizeBehavior).toBe(
      TAB_BAR_MINIMIZE_BEHAVIOR,
    );
    expect(
      tabOptions(a, {tabBarMinimizeBehavior: 'never'}).tabBarMinimizeBehavior,
    ).toBe('never');
  });
});

describe('largeTitleFont', () => {
  it('the registry face at token size × text scale (rounded to 0.01; the scale held at xxxLarge, pinned above); a bigger display type is bigger', () => {
    const base = largeTitleFont(astryxFor({textScale: 1}));
    const scaled = largeTitleFont(astryxFor({textScale: 1.25}));
    expect(typeof base.fontSize).toBe('number');
    expect(base.fontSize).toBeGreaterThan(0);
    expect(typeof base.fontWeight).toBe('string');
    expect(scaled.fontSize!).toBeCloseTo(base.fontSize! * 1.25, 1);
    expect(scaled.fontWeight).toBe(base.fontWeight);
    expect(scaled.fontFamily).toBe(base.fontFamily);
    const a = astryxFor();
    expect(largeTitleFont(a, 'display-1').fontSize!).toBeGreaterThan(
      largeTitleFont(a, 'display-3').fontSize!,
    );
  });
});

describe('searchBarOptions', () => {
  it("without onQueryChange: hideWhenScrolling false unless overridden; the app's callbacks pass through untouched", () => {
    const a = astryxFor();
    const onChangeText = jest.fn();
    const onBlur = jest.fn();
    expect(searchBarOptions(a)).toEqual({hideWhenScrolling: false});
    const options = searchBarOptions(a, {
      placeholder: 'Find',
      onChangeText,
      onBlur,
    });
    expect(options).toEqual({
      hideWhenScrolling: false,
      placeholder: 'Find',
      onChangeText,
      onBlur,
    });
    expect(options.onChangeText).toBe(onChangeText);
    expect(options.onBlur).toBe(onBlur);
    expect(
      searchBarOptions(a, {hideWhenScrolling: true}).hideWhenScrolling,
    ).toBe(true);
  });

  it("with onQueryChange: reports the text, clears on cancel and on a blur with an empty field, and still calls the app's callbacks", () => {
    const a = astryxFor();
    const queries: string[] = [];
    const own = {
      onChangeText: jest.fn(),
      onCancelButtonPress: jest.fn(),
      onBlur: jest.fn(),
    };
    const options = searchBarOptions(a, {
      ...own,
      onQueryChange: query => queries.push(query),
    });
    expect(options).not.toHaveProperty('onQueryChange');
    expect(options.hideWhenScrolling).toBe(false);
    // A blur before any text has nothing to clear.
    options.onBlur!();
    expect(queries).toEqual([]);
    expect(own.onBlur).toHaveBeenCalledTimes(1);
    options.onChangeText!('ca');
    options.onChangeText!('cat');
    expect(queries).toEqual(['ca', 'cat']);
    expect(own.onChangeText).toHaveBeenLastCalledWith('cat');
    // Text left in the field: the filter stays.
    options.onBlur!();
    expect(queries).toEqual(['ca', 'cat']);
    expect(own.onBlur).toHaveBeenCalledTimes(2);
    // Only spaces counts as empty.
    options.onChangeText!('  ');
    options.onBlur!();
    expect(queries).toEqual(['ca', 'cat', '  ', '']);
    options.onChangeText!('dog');
    options.onCancelButtonPress!();
    expect(queries.at(-1)).toBe('');
    expect(own.onCancelButtonPress).toHaveBeenCalledTimes(1);
    // Each call keeps its own field state.
    const other: string[] = [];
    searchBarOptions(a, {onQueryChange: query => other.push(query)}).onBlur!();
    expect(other).toEqual([]);
  });
});

describe('titleMenuOptions', () => {
  it("a title that opens the library's DropdownMenu in its title look, large titles off; the menu's own props pass through", () => {
    const a = astryxFor();
    const items = [{label: 'Archive', onClick: jest.fn()}];
    const onOpenChange = jest.fn();
    const options = titleMenuOptions({title: 'Inbox', items, onOpenChange});
    expect(Object.keys(options).sort()).toEqual([
      'headerLargeTitleEnabled',
      'headerTitle',
      'title',
    ]);
    // `title` stays: the back button of the next screen reads it.
    expect(options.title).toBe('Inbox');
    expect(options.headerLargeTitleEnabled).toBe(false);
    expect(typeof options.headerTitle).toBe('function');
    const element = (
      options.headerTitle as () => React.ReactElement<Record<string, unknown>>
    )();
    expect(element.type).toBe(DropdownMenu);
    expect(element.props).toMatchObject({
      alignment: 'center',
      triggerLook: 'title',
      button: {label: 'Inbox'},
      items,
      onOpenChange,
    });
    // No items: an empty menu; an app alignment wins over the centred default.
    const bare = (
      titleMenuOptions({title: 'Mail', alignment: 'end'})
        .headerTitle as () => React.ReactElement<Record<string, unknown>>
    )();
    expect(bare.props).toMatchObject({
      items: [],
      alignment: 'end',
      button: {label: 'Mail'},
      triggerLook: 'title',
    });
    // Spread after the stack's options, it turns the large title off.
    expect({...stackOptions(a), ...options}.headerLargeTitleEnabled).toBe(
      false,
    );
  });
});

describe('useNavigationOptions', () => {
  it('the theme, stack, tab and sheet options for the current Astryx value, memoised on it', () => {
    const results: NavigationOptionsSet[] = [];
    function Probe() {
      results.push(useNavigationOptions());
      return null;
    }
    const a = astryxFor();
    const tree = mount(themedElement(<Probe />));
    const light = results.at(-1)!;
    expect(light.stack).toEqual(stackOptions(a));
    expect(light.tabs).toEqual(tabOptions(a));
    expect(light.sheet).toEqual(sheetOptions(a));
    expect(light.theme).toEqual({
      dark: false,
      colors: {
        primary: light.stack.headerTintColor,
        background: backgroundOf(light.stack),
        card: backgroundOf(light.sheet),
        text: light.stack.headerTitleStyle!.color,
        border: expect.any(String),
        notification: expect.any(String),
      },
    });
    act(() => tree.update(themedElement(<Probe />)));
    expect(results.at(-1)).toBe(light);
    act(() => tree.update(themedElement(<Probe />, {mode: 'dark'})));
    const dark = results.at(-1)!;
    expect(dark).not.toBe(light);
    expect(dark.theme.dark).toBe(true);
    expect(dark.theme.colors.background).not.toBe(
      light.theme.colors.background,
    );
    expect(dark.stack).toEqual(stackOptions(astryxFor({mode: 'dark'})));
  });
});

describe('ScreenFill', () => {
  it('fills the screen with the page colour and keeps its children inside it (collapsable false by default)', () => {
    const a = astryxFor();
    const tree = mount(
      themedElement(
        <ScreenFill testID="fill">
          <Text>inside</Text>
        </ScreenFill>,
      ),
    );
    const fill = hostByTestID(tree, 'fill');
    expect(fill.props.collapsable).toBe(false);
    expect(flattenedStyle(fill)).toMatchObject({
      flex: 1,
      backgroundColor: backgroundOf(stackOptions(a)),
    });
    expect(JSON.stringify(tree.toJSON())).toContain('inside');
    const dark = mount(
      themedElement(<ScreenFill testID="fill" collapsable />, {mode: 'dark'}),
    );
    const darkFill = hostByTestID(dark, 'fill');
    expect(darkFill.props.collapsable).toBe(true);
    expect(flattenedStyle(darkFill).backgroundColor).toBe(
      backgroundOf(stackOptions(astryxFor({mode: 'dark'}))),
    );
    expect(flattenedStyle(darkFill).backgroundColor).not.toBe(
      flattenedStyle(fill).backgroundColor,
    );
  });
});

describe('useScreenScrollProps', () => {
  let props: ScreenScrollProps | undefined;
  function ScrollProbe({refresh}: {refresh?: ScreenRefresh}) {
    props = useScreenScrollProps(refresh);
    return null;
  }
  beforeEach(() => {
    props = undefined;
  });

  it("iOS, outside a screen: the scroll target plus UIKit's automatic insets and keyboard handling; no refresh, no drawn inset", () => {
    mount(insetsTree(<ScrollProbe />));
    expect(props!.nativeID).toMatch(/^astryx-/);
    expect(typeof props!.ref).toBe('function');
    expect(props).toMatchObject({
      contentInsetAdjustmentBehavior: 'automatic',
      automaticallyAdjustKeyboardInsets: true,
      scrollToOverflowEnabled: true,
      keyboardDismissMode: 'on-drag',
    });
    for (const key of [
      'refreshControl',
      'contentInset',
      'scrollIndicatorInsets',
      'contentContainerStyle',
    ])
      expect(props).not.toHaveProperty(key);
  });

  it('refresh: a RefreshControl tinted with the accent over the surface fill, following isRefreshing', () => {
    const a = astryxFor();
    const onRefresh = jest.fn();
    const tree = mount(
      insetsTree(<ScrollProbe refresh={{isRefreshing: false, onRefresh}} />),
    );
    const control = props!.refreshControl as React.ReactElement<
      Record<string, unknown>
    >;
    expect(control.type).toBe(RefreshControl);
    const accent = stackOptions(a).headerTintColor;
    expect(control.props).toMatchObject({
      refreshing: false,
      onRefresh,
      tintColor: accent,
      colors: [accent],
      progressBackgroundColor: backgroundOf(sheetOptions(a)),
    });
    act(() =>
      tree.update(
        insetsTree(<ScrollProbe refresh={{isRefreshing: true, onRefresh}} />),
      ),
    );
    expect(
      (props!.refreshControl as React.ReactElement<Record<string, unknown>>)
        .props.refreshing,
    ).toBe(true);
  });

  it('drawn chrome beyond the window (a drawn tab bar, a docked band): a content inset on iOS, bottom padding on Android', () => {
    const screen = {top: 0, right: 0, bottom: 70, left: 0};
    mount(insetsTree(<ScrollProbe />, {screen}));
    expect(props!.contentInset).toEqual({bottom: 70});
    expect(props!.scrollIndicatorInsets).toEqual({bottom: 70});
    expect(props).not.toHaveProperty('contentContainerStyle');
    setPlatform('android', 36);
    mount(insetsTree(<ScrollProbe />, {screen}));
    expect(props!.contentContainerStyle).toEqual({paddingBottom: 70});
    expect(props).not.toHaveProperty('contentInset');
    expect(props).not.toHaveProperty('scrollIndicatorInsets');
    expect(props).not.toHaveProperty('scrollToOverflowEnabled');
    expect(props).toMatchObject({
      contentInsetAdjustmentBehavior: 'automatic',
      keyboardDismissMode: 'on-drag',
    });
  });

  it("the window's own insets (status bar, home indicator) are not drawn chrome: nothing is added", () => {
    const window = {top: 47, right: 0, bottom: 34, left: 0};
    mount(insetsTree(<ScrollProbe />, {window, screen: window}));
    expect(props).not.toHaveProperty('contentInset');
    expect(props).not.toHaveProperty('contentContainerStyle');
  });
});

describe('useScreenContentStyle', () => {
  let style: object | undefined;
  let scroll: ScreenScrollProps | undefined;
  function ContentProbe({yours}: {yours?: object}) {
    scroll = useScreenScrollProps();
    style = useScreenContentStyle(yours);
    return null;
  }
  beforeEach(() => {
    style = undefined;
    scroll = undefined;
  });

  it('with no screen padding: your style, flattened, and the same object while the inputs stay the same', () => {
    const yours = {flexGrow: 1, paddingHorizontal: 16};
    const tree = mount(insetsTree(<ContentProbe yours={yours} />));
    expect(style).toEqual({flexGrow: 1, paddingHorizontal: 16});
    const first = style;
    act(() => tree.update(insetsTree(<ContentProbe yours={yours} />)));
    expect(style).toBe(first);
  });

  it('landscape side insets ADD to your horizontal padding (a gutter stays inside the cleared area); other keys are yours', () => {
    const screen = {top: 0, right: 44, bottom: 0, left: 44};
    mount(
      insetsTree(
        <ContentProbe yours={{flexGrow: 1, paddingHorizontal: 16}} />,
        {screen},
      ),
    );
    expect(scroll!.contentContainerStyle).toEqual({
      paddingLeft: 44,
      paddingRight: 44,
    });
    expect(style).toEqual({
      flexGrow: 1,
      paddingHorizontal: 16,
      paddingLeft: 60,
      paddingRight: 60,
    });
  });

  it("Android: a drawn tab bar's bottom padding adds to yours", () => {
    setPlatform('android', 36);
    mount(
      insetsTree(<ContentProbe yours={{paddingBottom: 12}} />, {
        screen: {top: 0, right: 0, bottom: 70, left: 0},
      }),
    );
    expect(style).toEqual({paddingBottom: 82});
  });

  it('the merge (internal): top and bottom add to padding*/paddingVertical/padding, sides follow the direction onto start/end', () => {
    expect(
      mergeScreenContentStyle(
        {paddingTop: 52},
        {paddingVertical: 8, flexGrow: 1},
        false,
      ),
    ).toEqual({paddingVertical: 8, flexGrow: 1, paddingTop: 60});
    expect(
      mergeScreenContentStyle({paddingBottom: 70}, {padding: 4}, false),
    ).toEqual({padding: 4, paddingBottom: 74});
    expect(
      mergeScreenContentStyle({paddingLeft: 44}, {paddingStart: 8}, false),
    ).toEqual({paddingStart: 52, paddingLeft: 44});
    expect(
      mergeScreenContentStyle({paddingLeft: 44}, {paddingEnd: 8}, true),
    ).toEqual({paddingEnd: 52, paddingLeft: 44});
    expect(
      mergeScreenContentStyle(
        undefined,
        [{flexGrow: 1}, {paddingTop: 2}],
        false,
      ),
    ).toEqual({flexGrow: 1, paddingTop: 2});
    // Only numbers add: a percentage on a side the screen pads is replaced; on a side it does not pad it stays.
    expect(
      mergeScreenContentStyle(
        {paddingTop: 52},
        {paddingTop: '5%', paddingBottom: '10%'},
        false,
      ),
    ).toEqual({paddingTop: 52, paddingBottom: '10%'});
    expect(
      mergeScreenContentStyle(
        {paddingLeft: 44},
        {paddingHorizontal: '4%'},
        false,
      ),
    ).toEqual({paddingHorizontal: '4%', paddingLeft: 44});
  });
});

describe('DockedBarBand', () => {
  let seen: Insets4 | undefined;
  function InsetProbe() {
    seen = useScreenInsets();
    return null;
  }
  const screen = {top: 0, right: 0, bottom: 34, left: 10};
  const band = (overrides: Partial<DockedBarBandProps> = {}) =>
    insetsTree(
      <>
        <DockedBarBand label="Player" testID="band" {...overrides}>
          <Text>Now playing</Text>
        </DockedBarBand>
        <InsetProbe />
      </>,
      {screen},
    );
  beforeEach(() => {
    seen = undefined;
  });

  it("iOS: the library's floating DockedBar over the bottom edge, inset by the theme's spacing, reporting its height + gap", () => {
    const a = astryxFor();
    const gap = a.tokens.space.s2;
    const side = a.tokens.space.s3;
    const tree = mount(band());
    const bar = tree.root.findByType(DockedBarView);
    expect(bar.props).toMatchObject({label: 'Player', placement: 'floating'});
    expect(JSON.stringify(tree.toJSON())).toContain('Now playing');
    expect(flattenedStyle(hostByTestID(tree, 'band'))).toMatchObject({
      position: 'absolute',
      left: 10 + side,
      right: side,
      bottom: 34 + gap,
    });
    // Nothing is reported before the bar measures.
    expect(seen).toEqual(screen);
    act(() => bar.props.onHeightChange(56));
    expect(seen).toEqual({...screen, bottom: 34 + 56 + gap});
    // Placed above what else covers the bottom, not above its own report.
    expect(flattenedStyle(hostByTestID(tree, 'band')).bottom).toBe(34 + gap);
  });

  it('isHidden: renders nothing and gives its inset back', () => {
    const tree = mount(band());
    act(() => tree.root.findByType(DockedBarView).props.onHeightChange(56));
    expect(seen!.bottom).toBeGreaterThan(34 + 56 - 1);
    act(() => tree.update(band({isHidden: true})));
    expect(tree.root.findAllByType(DockedBarView)).toHaveLength(0);
    expect(JSON.stringify(tree.toJSON())).not.toContain('Now playing');
    expect(seen).toEqual(screen);
  });

  it('Android: flush with the screen edges, no gap', () => {
    setPlatform('android', 36);
    const tree = mount(band());
    expect(flattenedStyle(hostByTestID(tree, 'band'))).toMatchObject({
      position: 'absolute',
      left: 10,
      right: 0,
      bottom: 34,
    });
    act(() => tree.root.findByType(DockedBarView).props.onHeightChange(56));
    expect(seen).toEqual({...screen, bottom: 34 + 56});
  });
});

describe('LinkingContext', () => {
  type Root = {Home: undefined; Detail: {id: number}};
  const Stack = createStack<Root>();
  let hosts: NavigationHostsMock;
  let seen: LinkingContextValue | undefined;
  let href: string | undefined;
  function Home() {
    seen = useContext(LinkingContext);
    href = useLinkBuilder<Root>().buildHref('Detail', {id: 7});
    return null;
  }
  const quiet = {getInitialURL: () => null, subscribe: () => () => undefined};
  const app = (
    linking?: LinkingOptions<Root>,
    home: React.ComponentType = Home,
  ) =>
    themedElement(
      <NavigationRoot {...(linking ? {linking} : null)}>
        <Stack.Navigator render="system">
          <Stack.Screen name="Home" component={home} />
          <Stack.Screen name="Detail" component={Home} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
  beforeEach(() => {
    hosts = mockNavigationHosts();
    seen = undefined;
    href = undefined;
  });
  afterEach(() => hosts.restore());

  it('outside every NavigationRoot it holds no options', () => {
    function Loose() {
      seen = useContext(LinkingContext);
      return null;
    }
    mount(<Loose />);
    expect(seen).toEqual({options: undefined});
  });

  it("a NavigationRoot provides its linking prop (follows a new one; undefined without one), and the root's links read it", () => {
    const linking: LinkingOptions<Root> = {
      prefixes: ['astryx-contract://'],
      config: {screens: {Detail: 'detail/:id'}},
      ...quiet,
    };
    const tree = mount(app(linking));
    expect(seen!.options).toBe(linking);
    expect(href).toBe('/detail/7');
    const next: LinkingOptions<Root> = {
      ...linking,
      config: {screens: {Detail: 'd/:id'}},
    };
    act(() => tree.update(app(next)));
    expect(seen!.options).toBe(next);
    expect(href).toBe('/d/7');
    act(() => tree.unmount());
    mount(app());
    expect(seen!.options).toBeUndefined();
    expect(href).toBeUndefined();
  });

  it('an app-supplied provider is what the links inside it read', () => {
    function Scoped() {
      return (
        <LinkingContext.Provider
          value={{
            options: {prefixes: [], config: {screens: {Detail: 'item/:id'}}},
          }}>
          <Home />
        </LinkingContext.Provider>
      );
    }
    mount(app(undefined, Scoped));
    expect(seen!.options!.prefixes).toEqual([]);
    expect(href).toBe('/item/7');
  });
});

describe('getPathFromState', () => {
  const CONFIG: LinkingConfig = {
    screens: {
      Main: {path: '', screens: {Feed: 'feed', Activity: 'activity/:filter?'}},
      Viewer: {path: 'a/:id', stringify: {id: (id: number) => `v${id}`}},
      Item: 'item/:id',
      Docs: 'docs/*',
    },
  };

  it("the focused route's pattern filled from its params (stringify, encoding, wildcard); leftover scalar params become the query", () => {
    expect(
      getPathFromState(
        {routes: [{name: 'Viewer', params: {id: 42, mode: 'full'}}]},
        CONFIG,
      ),
    ).toBe('/a/v42?mode=full');
    expect(
      getPathFromState(
        {
          routes: [
            {
              name: 'Item',
              params: {id: 'a b/c', q: 'x&y', nested: {deep: 1}, none: null},
            },
          ],
        },
        CONFIG,
      ),
    ).toBe('/item/a%20b%2Fc?q=x%26y');
    expect(
      getPathFromState(
        {routes: [{name: 'Docs', params: {'*': 'guides/start'}}]},
        CONFIG,
      ),
    ).toBe('/docs/guides/start');
  });

  it('follows the focused chain through nested state and nested-navigate params; an optional param may be absent', () => {
    const nested = {
      index: 0,
      routes: [
        {
          name: 'Main',
          state: {
            index: 1,
            routes: [
              {name: 'Feed'},
              {name: 'Activity', params: {filter: 'unread'}},
            ],
          },
        },
      ],
    };
    expect(getPathFromState(nested, CONFIG)).toBe('/activity/unread');
    expect(
      getPathFromState(
        {routes: [{name: 'Main', state: {routes: [{name: 'Activity'}]}}]},
        CONFIG,
      ),
    ).toBe('/activity');
    expect(
      getPathFromState(
        {routes: [{name: 'Main', params: {screen: 'Feed'}}]},
        CONFIG,
      ),
    ).toBe('/feed');
    // No index: the last route is focused; an index picks its route.
    const two = [
      {name: 'Item', params: {id: 1}},
      {name: 'Viewer', params: {id: 2}},
    ];
    expect(getPathFromState({routes: two}, CONFIG)).toBe('/a/v2');
    expect(getPathFromState({index: 0, routes: two}, CONFIG)).toBe('/item/1');
  });

  it('round-trips with getStateFromPath; a route with no pattern is the root path; no config throws', () => {
    const path = getPathFromState(
      {routes: [{name: 'Item', params: {id: '7'}}]},
      CONFIG,
    );
    expect(path).toBe('/item/7');
    expect(getStateFromPath(path, CONFIG)!.routes[0]).toMatchObject({
      name: 'Item',
      params: {id: '7'},
    });
    expect(getPathFromState({routes: [{name: 'Unknown'}]}, CONFIG)).toBe('/');
    expect(() =>
      getPathFromState({routes: [{name: 'Item'}]}, undefined),
    ).toThrow(/needs a linking config/);
  });
});
