// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The stack header's search field under `render="system"` (HeaderSearchField): the router draws the library's
 * SearchField under the native bar and sends the native screen no search option. These tests check the view tree and
 * the host props with the platform's JS stand-in hosts, the scroll-linked motion from a scripted source, the inset the
 * content is told to clear, and the option events — not what a device draws.
 */
import React from 'react';
import {Platform, StyleSheet, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts, mockPlatform} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {renderWithTheme, themedElement} from '../../../test/render';
import {useAstryx} from '../../theme/useAstryx';
import {
  findByTestID,
  press,
  queryByTestID,
  textContent,
} from '../../../test/tree';
import {SEARCH_ROW} from '../../AppHeader/AppHeader.styles';
import {peekKeyedChromeScroll} from '../../platform/chromeScroll';
import {deliverBarEdgeForTesting} from '../chrome/barEdge';
import * as glassEngine from '../../platform/capabilities/glassEngine';
import {AstryxPlatformInfo} from '../../../platform/src/index';
import {isSearchActive} from '../chrome/searchActive';
import {
  NavigationRoot,
  ScreenScroll,
  createStack,
  useNavigation,
  useScreenInsets,
} from '../index';
import type {ScreenProps, StackOptions} from '../index';
import {NATIVE_SEARCH_REVISION} from './hostProps';
import {
  LARGE_TITLE_TRAVEL,
  headerSearchMotion,
  headerSearchPin,
  resetHeaderSearchWarnings,
  EDGE_WAIT_MS,
  SOFT_TAIL,
} from './HeaderSearchField';
import {StickyScrollContext} from '../chrome/stickyScroll';
import type {StickyScroll} from '../chrome/stickyScroll';
import {ScreenStickyHeader} from '../chrome/stickyHeader';

let hosts: NavigationHostsMock;
const seen: Record<string, unknown> = {};

beforeEach(() => {
  // Earlier tests' trees stay mounted; their pending unfed-warning timers must not fire into this test.
  jest.clearAllTimers();
  hosts = mockNavigationHosts();
  resetHeaderSearchWarnings();
});
afterEach(() => hosts.restore());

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

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

/** A screen whose main scroll view is a ScreenScroll (it feeds the route's scroll target) and reads its insets. */
function Page({route}: ScreenProps) {
  seen[`${route.name}.insets`] = useScreenInsets();
  return (
    <ScreenScroll testID="page-scroll">
      <Text>rows</Text>
    </ScreenScroll>
  );
}

/** A screen with no scroll view on its scroll target. */
function Static({route}: ScreenProps) {
  seen[`${route.name}.insets`] = useScreenInsets();
  return <Text>static</Text>;
}

type List = {Page: undefined};

function app(
  options: StackOptions,
  component: (props: ScreenProps) => React.JSX.Element = Page,
  render: 'system' | 'drawn' = 'system',
) {
  const S = createStack<List>();
  return themedElement(
    <NavigationRoot>
      <S.Navigator render={render}>
        <S.Screen name="Page" component={component} options={options} />
      </S.Navigator>
    </NavigationRoot>,
  );
}

function routeKeyOf(tree: ReactTestRenderer): string {
  const node = tree.root.findAll(
    n =>
      typeof n.props.testID === 'string' &&
      n.props.testID.startsWith('astryx-stack-screen:'),
  )[0]!;
  return node.props.testID.split(':')[1];
}

function row(tree: ReactTestRenderer, key: string): ReactTestInstance {
  return findByTestID(tree.root, `astryx-header-search:${key}`);
}

function input(tree: ReactTestRenderer, key: string): ReactTestInstance {
  return findByTestID(tree.root, `astryx-header-search-field:${key}`);
}

function styleOf(node: ReactTestInstance): {
  top?: number;
  opacity?: number;
  transform?: Array<{translateY: number}>;
} {
  return StyleSheet.flatten(node.props.style) as never;
}

/**
 * The row's scroll-linked values, read from its Animated nodes: a feeding scroll view makes the source's offset native
 * (Animated.event on the native driver), so the host view's style no longer updates in the test renderer — the nodes do.
 */
function motionOf(
  tree: ReactTestRenderer,
  key: string,
): {translateY: number; opacity: number} {
  const composite = tree.root.findAll(
    n =>
      n.props.testID === `astryx-header-search:${key}` &&
      typeof n.type !== 'string',
  )[0]!;
  const style = StyleSheet.flatten(composite.props.style) as {
    opacity: number | {__getValue(): number};
    transform: Array<{translateY: number | {__getValue(): number}}>;
  };
  const read = (value: number | {__getValue(): number}) =>
    Math.round((typeof value === 'number' ? value : value.__getValue()) * 100) /
    100;
  return {
    translateY: read(style.transform[0]!.translateY),
    opacity: read(style.opacity),
  };
}

/** The row's shrink (its scaleY transform). */
function scaleOf(tree: ReactTestRenderer, key: string): number {
  const composite = tree.root.findAll(
    n =>
      n.props.testID === `astryx-header-search:${key}` &&
      typeof n.type !== 'string',
  )[0]!;
  const style = StyleSheet.flatten(composite.props.style) as {
    transform: Array<{scaleY?: number | {__getValue(): number}}>;
  };
  const value = style.transform[1]!.scaleY!;
  return (
    Math.round((typeof value === 'number' ? value : value.__getValue()) * 100) /
    100
  );
}

describe('headerSearchMotion (pure)', () => {
  it('follows the bar edge over the large title, then hides over its own height; pinned, it only follows', () => {
    expect(headerSearchMotion(0, LARGE_TITLE_TRAVEL, 52, true)).toEqual({
      shift: 0,
      scale: 1,
      opacity: 1,
      collapsed: false,
    });
    // A pull past the top: the row moves down with the content and the stretching large title.
    expect(headerSearchMotion(-30, LARGE_TITLE_TRAVEL, 52, true)).toEqual({
      shift: 30,
      scale: 1,
      opacity: 1,
      collapsed: false,
    });
    expect(headerSearchMotion(-30, LARGE_TITLE_TRAVEL, 52, false)).toEqual({
      shift: 30,
      scale: 1,
      opacity: 1,
      collapsed: false,
    });
    expect(headerSearchMotion(20, LARGE_TITLE_TRAVEL, 52, true)).toEqual({
      shift: -20,
      scale: 1,
      opacity: 1,
      collapsed: false,
    });
    expect(
      headerSearchMotion(LARGE_TITLE_TRAVEL, LARGE_TITLE_TRAVEL, 52, true),
    ).toEqual({shift: -52, scale: 1, opacity: 1, collapsed: false});
    // The shrink: the field flattens about its centre (its top edge stays put: the centre rises by half what it lost), its contents fade over the first half.
    expect(
      headerSearchMotion(LARGE_TITLE_TRAVEL + 13, LARGE_TITLE_TRAVEL, 52, true),
    ).toEqual({shift: -58.5, scale: 0.75, opacity: 0.5, collapsed: false});
    expect(
      headerSearchMotion(LARGE_TITLE_TRAVEL + 26, LARGE_TITLE_TRAVEL, 52, true)
        .collapsed,
    ).toBe(true);
    expect(headerSearchMotion(500, LARGE_TITLE_TRAVEL, 52, true)).toEqual({
      shift: -78,
      scale: 0,
      opacity: 0,
      collapsed: true,
    });
    // An inline bar has no title row to follow: the hide starts at once.
    expect(headerSearchMotion(26, 0, 52, true)).toEqual({
      shift: -13,
      scale: 0.5,
      opacity: 0,
      collapsed: true,
    });
    // Pinned: the row follows the bar's edge and never hides.
    expect(headerSearchMotion(500, LARGE_TITLE_TRAVEL, 52, false)).toEqual({
      shift: -52,
      scale: 1,
      opacity: 1,
      collapsed: false,
    });
    expect(headerSearchMotion(500, 0, 52, false)).toEqual({
      shift: 0,
      scale: 1,
      opacity: 1,
      collapsed: false,
    });
  });
});

describe('headerSearchPin (pure)', () => {
  it('the band the row covers below the bar: its height over the large title, less what rose while hiding; a step at the midpoint under Reduce Motion; pinned or editing its height', () => {
    const L = LARGE_TITLE_TRAVEL;
    expect(headerSearchPin(-30, L, 52, true, false, false)).toBe(52);
    expect(headerSearchPin(0, L, 52, true, false, false)).toBe(52);
    expect(headerSearchPin(L, L, 52, true, false, false)).toBe(52);
    expect(headerSearchPin(L + 13, L, 52, true, false, false)).toBe(39);
    expect(headerSearchPin(L + 52, L, 52, true, false, false)).toBe(0);
    expect(headerSearchPin(500, L, 52, true, false, false)).toBe(0);
    // Reduce Motion: the row does not rise; it swaps just past the midpoint of the hide, as its opacity does.
    expect(headerSearchPin(L + 26, L, 52, true, true, false)).toBe(52);
    expect(headerSearchPin(L + 27, L, 52, true, true, false)).toBe(0);
    expect(headerSearchPin(500, L, 52, false, false, false)).toBe(52);
    expect(headerSearchPin(500, L, 52, true, false, true)).toBe(52);
  });
});

describe('the drawn header search field (render="system")', () => {
  it("the field's fill is the one that differs from the page body (fill auto), so it never reads as a label on the bare page", () => {
    const tree = mount(
      app({
        title: 'Files',
        headerSearchBarOptions: {placeholder: 'Search files'},
      }),
    );
    const key = routeKeyOf(tree);
    const field = tree.root.findAll(
      n =>
        n.props.id === `astryx-header-search-field:${key}` &&
        n.props.fill !== undefined,
    )[0]!;
    expect(field.props.fill).toBe('auto');
  });

  it('draws the SearchField under the bar and sends the native screen no search option or event', () => {
    const tree = mount(
      app({
        title: 'Files',
        headerSearchBarOptions: {
          placeholder: 'Search files',
          autoCapitalize: 'words',
        },
      }),
    );
    const key = routeKeyOf(tree);
    const field = input(tree, key);
    expect(field.props).toMatchObject({
      placeholder: 'Search files',
      accessibilityLabel: 'Search files',
      accessibilityRole: 'search',
      autoCapitalize: 'words',
    });
    const native = hosts.stackScreen(key)!;
    expect(native).not.toHaveProperty('headerSearchBarOptions');
    expect(native).not.toHaveProperty('onSearchChange');
    expect(native).not.toHaveProperty('onSearchCancel');
    expect(native.headerShown).toBe(true);
    // Spoken name and placeholder fall back to "Search" when the screen gives none.
    const bare = mount(app({headerSearchBarOptions: {}}));
    expect(input(bare, routeKeyOf(bare)).props).toMatchObject({
      placeholder: 'Search',
      accessibilityLabel: 'Search',
    });
    // The same defaults as the drawn header's search: sentence capitalization (react-native-screens'), no AutoFill bar.
    expect(input(bare, routeKeyOf(bare)).props).toMatchObject({
      autoCapitalize: 'sentences',
      textContentType: 'none',
      autoComplete: 'off',
    });
  });

  it('is not drawn for a hidden bar, nor under render="drawn" (the drawn header owns its search)', () => {
    const hidden = mount(
      app({headerShown: false, headerSearchBarOptions: {placeholder: 'Find'}}),
    );
    expect(
      queryByTestID(hidden.root, `astryx-header-search:${routeKeyOf(hidden)}`),
    ).toBeNull();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const drawn = mount(
      app({headerSearchBarOptions: {placeholder: 'Find'}}, Page, 'drawn'),
    );
    expect(
      drawn.root.findAll(
        n =>
          typeof n.props.testID === 'string' &&
          n.props.testID.startsWith('astryx-header-search:'),
      ),
    ).toHaveLength(0);
    warn.mockRestore();
  });

  it('its row height reaches useScreenInsets() over the host inset, seeded before layout, and ScreenScroll clears it as top padding on both platforms (never a content inset)', () => {
    const tree = mount(
      app({
        headerLargeTitleEnabled: true,
        headerSearchBarOptions: {placeholder: 'Find'},
      }),
    );
    const key = routeKeyOf(tree);
    const windowTop = (seen['Page.insets'] as {top: number}).top - SEARCH_ROW;
    // Seeded: the window's top plus the bar estimate, plus the row. Then the host's report composes with the row.
    expect(windowTop).toBeGreaterThanOrEqual(44);
    act(() =>
      hosts.screenInsets(key, {top: 165, right: 0, bottom: 0, left: 0}),
    );
    expect(seen['Page.insets']).toEqual({
      top: 165 + SEARCH_ROW,
      right: 0,
      bottom: 0,
      left: 0,
    });
    const scroll = tree.root.findAll(
      n =>
        n.props.testID === 'page-scroll' &&
        typeof n.props.nativeID === 'string',
    )[0]!;
    // The seam: no contentInset.top from the row (UIKit's first-appearance seat), padding instead; the indicator keeps clear.
    expect(scroll.props.contentInset?.top).toBeUndefined();
    expect(
      StyleSheet.flatten(scroll.props.contentContainerStyle),
    ).toMatchObject({paddingTop: SEARCH_ROW});
    expect(scroll.props.scrollIndicatorInsets).toEqual({top: SEARCH_ROW});
    expect(scroll.props.contentInsetAdjustmentBehavior).toBe('automatic');
    // The row sits at the host's inset (the bar's bottom edge) once reported.
    expect(styleOf(row(tree, key)).top).toBe(165);
    // Measured taller (Dynamic Type): the inset follows.
    act(() =>
      row(tree, key).props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 64}},
      }),
    );
    expect((seen['Page.insets'] as {top: number}).top).toBe(165 + 64);
    expect(
      StyleSheet.flatten(scroll.props.contentContainerStyle),
    ).toMatchObject({paddingTop: 64});
    expect(scroll.props.contentInset?.top).toBeUndefined();

    withOS('android', () => {
      const android = mount(
        app({headerSearchBarOptions: {placeholder: 'Find'}}),
      );
      const list = android.root.findAll(
        n =>
          n.props.testID === 'page-scroll' &&
          typeof n.props.nativeID === 'string',
      )[0]!;
      expect(
        StyleSheet.flatten(list.props.contentContainerStyle),
      ).toMatchObject({paddingTop: SEARCH_ROW});
      expect(list.props.contentInset).toBeUndefined();
    });
  });

  it('events: typing, focus, blur, Cancel, the Search key; controlled text; cancelButtonText; autoFocus', () => {
    const log: string[] = [];
    const options: StackOptions = {
      headerSearchBarOptions: {
        placeholder: 'Find',
        cancelButtonText: 'Done',
        autoFocus: true,
        onChangeText: text => log.push(`change:${text}`),
        onFocus: () => log.push('focus'),
        onBlur: () => log.push('blur'),
        onCancelButtonPress: () => log.push('cancel'),
        onSearchButtonPress: text => log.push(`search:${text}`),
      },
    };
    const tree = mount(app(options));
    const key = routeKeyOf(tree);
    const field = () => input(tree, key);
    expect(field().props.autoFocus).toBe(true);
    act(() => field().props.onFocus());
    act(() => field().props.onChangeText('pier'));
    expect(field().props.value).toBe('pier');
    act(() => field().props.onSubmitEditing());
    expect(log).toEqual(['focus', 'change:pier', 'search:pier']);
    // Cancel (named by cancelButtonText) clears the field, ends editing and reports.
    const cancel = findByTestID(
      tree.root,
      `astryx-header-search-field:${key}-cancel`,
    );
    expect(textContent(cancel)).toBe('Done');
    press(cancel);
    expect(log.slice(3)).toEqual(['change:', 'cancel']);
    expect(field().props.value).toBe('');
    act(() => field().props.onBlur());
    expect(log[log.length - 1]).toBe('blur');

    // `text` is applied when it changes (a clear or a fill from JavaScript); typing stays the field's own and reports.
    let setText: (text: string | undefined) => void = () => {};
    function Settable() {
      const navigation = useNavigation();
      const [text, set] = React.useState<string | undefined>('kept');
      setText = set;
      React.useLayoutEffect(() => {
        navigation.setOptions({
          headerSearchBarOptions: {
            placeholder: 'Find',
            ...(text !== undefined ? {text} : null),
            onChangeText: (value: string) => log.push(`c:${value}`),
          },
        });
      }, [navigation, text]);
      return <Text>settable</Text>;
    }
    const settable = mount(app({}, Settable));
    const sKey = routeKeyOf(settable);
    expect(input(settable, sKey).props.value).toBe('kept');
    act(() => input(settable, sKey).props.onChangeText('typed'));
    expect(log[log.length - 1]).toBe('c:typed');
    expect(input(settable, sKey).props.value).toBe('typed');
    // The same `text` again changes nothing (the field keeps what was typed); a new one is applied; '' clears.
    act(() => setText('kept'));
    expect(input(settable, sKey).props.value).toBe('typed');
    act(() => setText('filled'));
    expect(input(settable, sKey).props.value).toBe('filled');
    act(() => setText(''));
    expect(input(settable, sKey).props.value).toBe('');
    act(() => input(settable, sKey).props.onChangeText('again'));
    expect(input(settable, sKey).props.value).toBe('again');
  });

  it("a focused field never hides: focus collapses the large title (the row whole at the inline bar's edge) and holds it while editing; a focus at rest returns to the top on blur", () => {
    const tree = mount(
      app({
        headerLargeTitleEnabled: true,
        headerSearchBarOptions: {
          placeholder: 'Find',
          hideWhenScrolling: true,
          obscureBackground: true,
        },
      }),
    );
    const key = routeKeyOf(tree);
    act(() =>
      hosts.screenInsets(key, {top: 165, right: 0, bottom: 0, left: 0}),
    );
    const source = peekKeyedChromeScroll(key);
    const toTop = jest.spyOn(source, 'scrollToTop');
    // At rest the offset is minus the host's top: the row is the content's top padding, not part of the adjusted inset.
    const rest = -165;
    act(() => source.scrollY.setValue(rest));
    // Scrolled 40 pt (the title collapsing, the row still touchable): focus reveals and holds.
    act(() => source.scrollY.setValue(rest + 40));
    expect(motionOf(tree, key).translateY).toBe(-40);
    act(() => input(tree, key).props.onFocus());
    expect(toTop).toHaveBeenCalledWith(true, rest + LARGE_TITLE_TRAVEL);
    expect(motionOf(tree, key)).toEqual({
      translateY: -LARGE_TITLE_TRAVEL,
      opacity: 1,
    });
    expect(scaleOf(tree, key)).toBe(1);
    // The scrim sits flush under the row at the inline bar's edge.
    expect(
      styleOf(findByTestID(tree.root, `astryx-header-search-scrim:${key}`)).top,
    ).toBe(165 + SEARCH_ROW - LARGE_TITLE_TRAVEL);
    // Scrolling while editing (the content moving under a kept keyboard) does not hide or detach the row.
    act(() => source.scrollY.setValue(rest + LARGE_TITLE_TRAVEL + SEARCH_ROW));
    expect(motionOf(tree, key)).toEqual({
      translateY: -LARGE_TITLE_TRAVEL,
      opacity: 1,
    });
    expect(row(tree, key).props.pointerEvents).toBe('box-none');
    // Blur: the scroll-linked motion is back.
    act(() => input(tree, key).props.onBlur());
    act(() =>
      source.scrollY.setValue(rest + LARGE_TITLE_TRAVEL + SEARCH_ROW + 1),
    );
    expect(motionOf(tree, key).opacity).toBe(0);
    expect(row(tree, key).props.pointerEvents).toBe('none');
    // Focused at rest: the large title collapses, and the blur scrolls back to the top.
    toTop.mockClear();
    act(() => source.scrollY.setValue(rest));
    act(() => input(tree, key).props.onFocus());
    expect(toTop).toHaveBeenLastCalledWith(true, rest + LARGE_TITLE_TRAVEL);
    act(() => input(tree, key).props.onBlur());
    expect(toTop).toHaveBeenLastCalledWith(true, rest);
    // Focused with the title already collapsed (and the row whole): nothing scrolls.
    toTop.mockClear();
    act(() => source.scrollY.setValue(rest + LARGE_TITLE_TRAVEL));
    act(() => input(tree, key).props.onFocus());
    expect(toTop).not.toHaveBeenCalled();
    toTop.mockRestore();
  });

  it('render="drawn" with headerSearchBarOptions but no header says so once in development', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mount(app({headerSearchBarOptions: {placeholder: 'Find'}}, Page, 'drawn'));
    mount(app({headerSearchBarOptions: {placeholder: 'Find'}}, Page, 'drawn'));
    expect(
      warn.mock.calls
        .map(call => String(call[0]))
        .filter(
          message =>
            message.startsWith('Navigation:') &&
            message.includes('render="drawn"') &&
            message.includes('header'),
        ),
    ).toHaveLength(1);
    warn.mockRestore();
  });

  it("hideWhenScrolling true: follows the bar edge over the large title, then shrinks from its top edge as UIKit's search bar does, fades and leaves the tree; back at the top it returns", () => {
    const tree = mount(
      app({
        headerLargeTitleEnabled: true,
        headerSearchBarOptions: {placeholder: 'Find', hideWhenScrolling: true},
      }),
    );
    const key = routeKeyOf(tree);
    act(() =>
      hosts.screenInsets(key, {top: 165, right: 0, bottom: 34, left: 0}),
    );
    const source = peekKeyedChromeScroll(key);
    // At rest the offset is minus the host's top: the row is the content's top padding, not part of the adjusted inset.
    const rest = -165;
    // The first offset arms the travel: at rest nothing moves.
    act(() => source.scrollY.setValue(rest));
    expect(styleOf(row(tree, key)).top).toBe(165);
    expect(motionOf(tree, key)).toEqual({translateY: 0, opacity: 1});
    expect(row(tree, key).props.pointerEvents).toBe('box-none');
    // Over the large title's collapse the row follows the bar's bottom edge (UIKit moves it by the title row).
    act(() => source.scrollY.setValue(rest + 30));
    expect(motionOf(tree, key)).toEqual({translateY: -30, opacity: 1});
    // Past it the row shrinks (its bottom edge keeping with the content) and its contents fade over the first half;
    // past the midpoint it takes no touches and leaves the tree.
    act(() =>
      source.scrollY.setValue(rest + LARGE_TITLE_TRAVEL + SEARCH_ROW / 4),
    );
    expect(motionOf(tree, key)).toEqual({
      translateY: -(LARGE_TITLE_TRAVEL + SEARCH_ROW / 8),
      opacity: 0.5,
    });
    expect(scaleOf(tree, key)).toBe(0.75);
    act(() => source.scrollY.setValue(rest + LARGE_TITLE_TRAVEL + SEARCH_ROW));
    expect(motionOf(tree, key)).toEqual({
      translateY: -(LARGE_TITLE_TRAVEL + SEARCH_ROW / 2),
      opacity: 0,
    });
    expect(scaleOf(tree, key)).toBe(0.01);
    expect(row(tree, key).props).toMatchObject({
      pointerEvents: 'none',
      accessibilityElementsHidden: true,
    });
    // Half-way through the hide the touches and the tree are already gone (the midpoint rule).
    act(() =>
      source.scrollY.setValue(rest + LARGE_TITLE_TRAVEL + SEARCH_ROW / 2 + 1),
    );
    expect(motionOf(tree, key).opacity).toBe(0);
    expect(row(tree, key).props.pointerEvents).toBe('none');
    // Back at the top (not merely scrolling up mid-list): shown again.
    act(() => source.scrollY.setValue(rest + 10));
    expect(motionOf(tree, key)).toEqual({translateY: -10, opacity: 1});
    expect(row(tree, key).props.pointerEvents).toBe('box-none');
    expect(row(tree, key).props.accessibilityElementsHidden).toBeUndefined();
    // Pulled past the top (a bounce): the row moves down with the content and the stretching large title.
    act(() => source.scrollY.setValue(rest - 40));
    expect(motionOf(tree, key)).toEqual({translateY: 40, opacity: 1});
  });

  it("the screen's sticky headers pin under the row (the bar's edge plus the band the row covers); its refresh spinner is offset by the row on Android only", () => {
    const sticky: {value: StickyScroll | null} = {value: null};
    function StickyPage() {
      sticky.value = React.useContext(StickyScrollContext);
      return (
        <ScreenScroll
          testID="page-scroll"
          refresh={{isRefreshing: false, onRefresh: () => undefined}}>
          <Text>rows</Text>
        </ScreenScroll>
      );
    }
    const read = () =>
      Math.round(
        (sticky.value as unknown as {__getValue(): number}).__getValue() * 100,
      ) / 100;
    const tree = mount(
      app(
        {
          headerLargeTitleEnabled: true,
          headerSearchBarOptions: {
            placeholder: 'Find',
            hideWhenScrolling: true,
          },
        },
        StickyPage,
      ),
    );
    const key = routeKeyOf(tree);
    act(() =>
      hosts.screenInsets(key, {top: 165, right: 0, bottom: 34, left: 0}),
    );
    const source = peekKeyedChromeScroll(key);
    const rest = -165;
    act(() => source.scrollY.setValue(rest));
    // At rest the value is the row: a header at the content's top pins where the content starts (under the row).
    expect(read()).toBe(SEARCH_ROW);
    // Over the large title the bar, the row and the content move together: the pin line rides the row's bottom.
    act(() => source.scrollY.setValue(rest + 30));
    expect(read()).toBe(SEARCH_ROW);
    // While the row rises under the bar the header rises with it; once hidden, it pins at the bar.
    act(() => source.scrollY.setValue(rest + LARGE_TITLE_TRAVEL + 13));
    expect(read()).toBe(SEARCH_ROW);
    act(() => source.scrollY.setValue(rest + 500));
    expect(read()).toBe(500 - LARGE_TITLE_TRAVEL);
    // A pull: the value goes below the row (no header pins on a pull).
    act(() => source.scrollY.setValue(rest - 40));
    expect(read()).toBe(SEARCH_ROW - 40);
    const scroll = tree.root.findAll(
      n =>
        n.props.testID === 'page-scroll' &&
        typeof n.props.nativeID === 'string',
    )[0]!;
    expect(scroll.props.StickyHeaderComponent).toBe(ScreenStickyHeader);
    // iOS: the row moves with a pull and UIKit draws the spinner above the large title, so no offset for the row.
    expect(
      scroll.props.refreshControl.props.progressViewOffset,
    ).toBeUndefined();
    withOS('android', () => {
      const android = mount(
        app({headerSearchBarOptions: {placeholder: 'Find'}}, StickyPage),
      );
      const list = android.root.findAll(
        n =>
          n.props.testID === 'page-scroll' &&
          typeof n.props.nativeID === 'string',
      )[0]!;
      expect(list.props.refreshControl.props.progressViewOffset).toBe(
        SEARCH_ROW,
      );
    });
  });

  it("anchored to the bar's live bottom (onBarEdge): the row sits on the bar while UIKit holds the large title, follows its snap, and stays flush at large text sizes", () => {
    const tree = mount(
      app({
        headerLargeTitleEnabled: true,
        headerSearchBarOptions: {placeholder: 'Find', hideWhenScrolling: false},
      }),
    );
    const key = routeKeyOf(tree);
    act(() =>
      hosts.screenInsets(key, {top: 165, right: 0, bottom: 34, left: 0}),
    );
    const source = peekKeyedChromeScroll(key);
    const rest = -165;
    act(() => source.scrollY.setValue(rest));
    act(() => deliverBarEdgeForTesting(key, 165));
    // Anchored, the row is placed at the reported edge itself (style top 0, translated by the edge): at rest the expanded bar's bottom.
    expect(styleOf(row(tree, key)).top).toBe(0);
    expect(motionOf(tree, key)).toEqual({translateY: 165, opacity: 1});
    // Scrolled 15 → 50 pt while UIKit holds the large title expanded: the row stays on the bar (the arithmetic slid it
    // under the bar).
    for (const d of [15, 30, 40, 50]) {
      act(() => source.scrollY.setValue(rest + d));
      expect(motionOf(tree, key).translateY).toBe(165);
    }
    // At 55 pt UIKit snaps the bar closed (165 → 113): the row lands on the collapsed bar, not 13.7 pt below it.
    act(() => source.scrollY.setValue(rest + 55));
    act(() => deliverBarEdgeForTesting(key, 113));
    expect(motionOf(tree, key).translateY).toBe(113);
    // Far down the list it stays on the bar.
    act(() => source.scrollY.setValue(rest + 600));
    expect(motionOf(tree, key).translateY).toBe(113);
    // A larger text size: a taller title row collapses by more (here 78 pt); the row follows the reported edge.
    act(() => deliverBarEdgeForTesting(key, 165 - 78));
    expect(motionOf(tree, key).translateY).toBe(87);
    // Back at the top with the bar expanded again: at rest.
    act(() => source.scrollY.setValue(rest));
    act(() => deliverBarEdgeForTesting(key, 165));
    expect(motionOf(tree, key)).toEqual({translateY: 165, opacity: 1});
  });

  it("with a binary that reports the bar's edge, the row is not shown until the route's first valid edge (a cold launch never draws it over the status bar)", () => {
    const revision = jest
      .spyOn(AstryxPlatformInfo, 'componentRevision')
      .mockImplementation(name => (name === 'AstryxStackScreen' ? 7 : null));
    const version = jest
      .spyOn(AstryxPlatformInfo, 'version')
      .mockReturnValue(3);
    try {
      const tree = mount(
        app({
          headerLargeTitleEnabled: true,
          headerSearchBarOptions: {
            placeholder: 'Find',
            hideWhenScrolling: false,
          },
        }),
      );
      const key = routeKeyOf(tree);
      act(() =>
        hosts.screenInsets(key, {top: 165, right: 0, bottom: 34, left: 0}),
      );
      act(() => peekKeyedChromeScroll(key).scrollY.setValue(-165));
      // No edge yet: hidden, out of VoiceOver, no touches.
      expect(motionOf(tree, key).opacity).toBe(0);
      expect(row(tree, key).props).toMatchObject({
        pointerEvents: 'none',
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
      });
      // The screen's own reports: an edge of 0 (a hidden bar) is not a placement.
      const screen = () =>
        tree.root.findAll(
          n =>
            n.props.routeKey === key && typeof n.props.onBarEdge === 'function',
        )[0];
      act(() => screen()!.props.onBarEdge({nativeEvent: {barBottom: 0}}));
      expect(motionOf(tree, key).opacity).toBe(0);
      // The first valid edge: shown, on the bar.
      act(() => screen()!.props.onBarEdge({nativeEvent: {barBottom: 165}}));
      expect(motionOf(tree, key)).toEqual({translateY: 165, opacity: 1});
      expect(row(tree, key).props.accessibilityElementsHidden).toBeUndefined();
    } finally {
      revision.mockRestore();
      version.mockRestore();
    }
  });

  it("with a binary that reports the bar's edge, autoFocus waits for the row to be placed", () => {
    const revision = jest
      .spyOn(AstryxPlatformInfo, 'componentRevision')
      .mockImplementation(name => (name === 'AstryxStackScreen' ? 7 : null));
    const version = jest
      .spyOn(AstryxPlatformInfo, 'version')
      .mockReturnValue(3);
    try {
      const tree = mount(
        app({headerSearchBarOptions: {placeholder: 'Find', autoFocus: true}}),
      );
      const key = routeKeyOf(tree);
      const fieldProps = () =>
        tree.root.findAll(
          n =>
            n.props.id === `astryx-header-search-field:${key}` &&
            n.props.label !== undefined,
        )[0]!.props;
      expect(fieldProps().hasAutoFocus).toBeUndefined();
      act(() => deliverBarEdgeForTesting(key, 116));
      expect(fieldProps().hasAutoFocus).toBe(true);
    } finally {
      revision.mockRestore();
      version.mockRestore();
    }
  });

  it("with a binary that reports the bar's edge, a screen that never reports one falls back to its insets (with a development warning), never a missing field", () => {
    jest.useFakeTimers();
    const revision = jest
      .spyOn(AstryxPlatformInfo, 'componentRevision')
      .mockImplementation(name => (name === 'AstryxStackScreen' ? 7 : null));
    const version = jest
      .spyOn(AstryxPlatformInfo, 'version')
      .mockReturnValue(3);
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    try {
      const tree = mount(app({headerSearchBarOptions: {placeholder: 'Find'}}));
      const key = routeKeyOf(tree);
      expect(motionOf(tree, key).opacity).toBe(0);
      act(() => jest.advanceTimersByTime(EDGE_WAIT_MS));
      expect(motionOf(tree, key).opacity).toBe(1);
      expect(row(tree, key).props.accessibilityElementsHidden).toBeUndefined();
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('reported no bar edge'),
      );
    } finally {
      warn.mockRestore();
      revision.mockRestore();
      version.mockRestore();
      // Back to the fake timers the Jest configuration gives every test (not real ones: the tests after this one
      // advance the fake clock, which under real timers does nothing).
      jest.useFakeTimers();
    }
  });

  it("revision 10, the router side: with the row in the host's top inset (no row report), ScreenScroll adds no padding or inset for it and a sticky header pins at the row's bottom once (not a row lower)", () => {
    const revision = jest
      .spyOn(AstryxPlatformInfo, 'componentRevision')
      .mockImplementation(name => (name === 'AstryxStackScreen' ? 10 : null));
    const version = jest
      .spyOn(AstryxPlatformInfo, 'version')
      .mockReturnValue(3);
    const sticky: {value: StickyScroll | null} = {value: null};
    function StickyPage() {
      sticky.value = React.useContext(StickyScrollContext);
      return (
        <ScreenScroll testID="page-scroll">
          <Text>rows</Text>
        </ScreenScroll>
      );
    }
    const read = () =>
      Math.round(
        (sticky.value as unknown as {__getValue(): number}).__getValue() * 100,
      ) / 100;
    try {
      const tree = mount(
        app(
          {
            headerLargeTitleEnabled: true,
            headerSearchBarOptions: {
              placeholder: 'Find',
              hideWhenScrolling: true,
            },
          },
          StickyPage,
        ),
      );
      const key = routeKeyOf(tree);
      // The host's top inset includes the row the native screen made room for (the bar's 165 + the row).
      act(() =>
        hosts.screenInsets(key, {
          top: 165 + SEARCH_ROW,
          right: 0,
          bottom: 34,
          left: 0,
        }),
      );
      const scroll = tree.root.findAll(
        n =>
          n.props.testID === 'page-scroll' &&
          typeof n.props.nativeID === 'string',
      )[0]!;
      expect(
        StyleSheet.flatten(scroll.props.contentContainerStyle)?.paddingTop,
      ).toBeUndefined();
      expect(scroll.props.contentInset?.top).toBeUndefined();
      expect(scroll.props.scrollIndicatorInsets?.top).toBeUndefined();
      // At rest (offset minus the whole inset) the pin line is the content's start, the row's bottom: no extra row.
      const source = peekKeyedChromeScroll(key);
      const rest = -(165 + SEARCH_ROW);
      act(() => source.scrollY.setValue(rest));
      expect(read()).toBe(0);
      // Scrolled far (the row hidden under the collapsed bar): the pin line is the bar's, the row's room given back.
      act(() => source.scrollY.setValue(rest + 500));
      expect(read()).toBe(500 - LARGE_TITLE_TRAVEL - SEARCH_ROW);
    } finally {
      revision.mockRestore();
      version.mockRestore();
    }
  });

  it("revision 10: the native screen makes room for the row (searchRowInset); no padding, and the hide reads the bar's own rest", () => {
    const revision = jest
      .spyOn(AstryxPlatformInfo, 'componentRevision')
      .mockImplementation(name => (name === 'AstryxStackScreen' ? 10 : null));
    const version = jest
      .spyOn(AstryxPlatformInfo, 'version')
      .mockReturnValue(3);
    try {
      const tree = mount(
        app({
          headerLargeTitleEnabled: true,
          headerSearchBarOptions: {
            placeholder: 'Find',
            hideWhenScrolling: true,
          },
        }),
      );
      const key = routeKeyOf(tree);
      const screen = () =>
        tree.root.findAll(
          n => n.props.routeKey === key && n.props.estimatedWidth !== undefined,
        )[0]!;
      expect(screen().props.searchRowInset).toBe(SEARCH_ROW);
      // The screen's top edge is soft explicitly (native Settings); no drawn band of ours.
      expect(screen().props.scrollEdgeEffects).toMatchObject({top: 'soft'});
      expect(
        queryByTestID(tree.root, `astryx-header-search-band:${key}`),
      ).toBeNull();
      // The host's top inset now includes the row (the bar's 165 + the row): the content is not padded for it again.
      act(() =>
        hosts.screenInsets(key, {
          top: 165 + SEARCH_ROW,
          right: 0,
          bottom: 34,
          left: 0,
        }),
      );
      expect(seen['Page.insets']).toEqual({
        top: 165 + SEARCH_ROW,
        right: 0,
        bottom: 34,
        left: 0,
      });
      const source = peekKeyedChromeScroll(key);
      const rest = -(165 + SEARCH_ROW);
      act(() => source.scrollY.setValue(rest));
      act(() => screen().props.onBarEdge?.({nativeEvent: {barBottom: 165}}));
      act(() => deliverBarEdgeForTesting(key, 165));
      expect(motionOf(tree, key)).toEqual({translateY: 165, opacity: 1});
      // 13 pt of content under the row: a quarter of it has shrunk (the rest is the bar's 165, not the inset's 217).
      act(() => source.scrollY.setValue(rest + 13));
      expect(scaleOf(tree, key)).toBe(0.75);
    } finally {
      revision.mockRestore();
      version.mockRestore();
    }
  });

  it("revision 10: the row is still the scroll view's top-edge element (UIKit's soft edge covers bars and element containers, not the inset)", () => {
    const revision = jest
      .spyOn(AstryxPlatformInfo, 'componentRevision')
      .mockImplementation(name => (name === 'AstryxStackScreen' ? 10 : null));
    const version = jest
      .spyOn(AstryxPlatformInfo, 'version')
      .mockReturnValue(3);
    function EdgeStub({
      children,
      ...props
    }: {
      children?: React.ReactNode;
      edge: string;
      effect: string;
    }) {
      return React.createElement(
        View,
        {...props, testID: 'scroll-edge-stub'},
        children,
      );
    }
    const edge = jest
      .spyOn(glassEngine, 'useScrollEdge')
      .mockReturnValue(EdgeStub as never);
    try {
      const tree = mount(
        app({
          headerLargeTitleEnabled: true,
          headerSearchBarOptions: {
            placeholder: 'Find',
            hideWhenScrolling: false,
          },
        }),
      );
      const key = routeKeyOf(tree);
      act(() =>
        hosts.screenInsets(key, {
          top: 165 + SEARCH_ROW,
          right: 0,
          bottom: 34,
          left: 0,
        }),
      );
      act(() =>
        peekKeyedChromeScroll(key).scrollY.setValue(-(165 + SEARCH_ROW)),
      );
      act(() => deliverBarEdgeForTesting(key, 165));
      const stub = row(tree, key).findAll(
        node => node.props.testID === 'scroll-edge-stub',
      )[0];
      expect(stub?.props).toMatchObject({edge: 'top', effect: 'soft'});
      expect(
        queryByTestID(tree.root, `astryx-header-search-band:${key}`),
      ).toBeNull();
      // With UIKit's edge, the row's margins take the soft backing (and no drawn fallback band).
      expect(
        queryByTestID(tree.root, `astryx-header-search-backing:${key}`),
      ).not.toBeNull();
    } finally {
      edge.mockRestore();
      revision.mockRestore();
      version.mockRestore();
    }
  });

  it('the field takes muted over a surface-coloured page (contentStyle), auto over the body', () => {
    const fieldFill = (tree: ReactTestRenderer, key: string) =>
      tree.root.findAll(
        n =>
          n.props.id === `astryx-header-search-field:${key}` &&
          n.props.fill !== undefined,
      )[0]!.props.fill;
    const plain = mount(app({headerSearchBarOptions: {placeholder: 'Find'}}));
    expect(fieldFill(plain, routeKeyOf(plain))).toBe('auto');
    // The test theme (Neutral light) paints its surface white and its body grey.
    let color:
      {backgroundSurface: unknown; backgroundBody: unknown} | undefined;
    function Probe() {
      color = useAstryx().tokens.color;
      return null;
    }
    renderWithTheme(<Probe />);
    const white = mount(
      app({
        contentStyle: {backgroundColor: String(color!.backgroundSurface)},
        headerSearchBarOptions: {placeholder: 'Find'},
      }),
    );
    expect(String(color!.backgroundSurface)).not.toBe(
      String(color!.backgroundBody),
    );
    expect(fieldFill(white, routeKeyOf(white))).toBe('muted');
  });

  it("focused from a collapsed list, the active row's band still covers the row itself and the status bar above it", () => {
    const tree = mount(
      app({
        headerLargeTitleEnabled: true,
        headerSearchBarOptions: {placeholder: 'Find', hideWhenScrolling: false},
      }),
    );
    const key = routeKeyOf(tree);
    act(() =>
      hosts.screenInsets(key, {top: 165, right: 0, bottom: 34, left: 0}),
    );
    act(() => peekKeyedChromeScroll(key).scrollY.setValue(-165 + 400));
    act(() => deliverBarEdgeForTesting(key, 113));
    act(() => input(tree, key).props.onFocus());
    act(() => deliverBarEdgeForTesting(key, 0));
    const band = StyleSheet.flatten(
      findByTestID(tree.root, `astryx-header-search-status-band:${key}`).props
        .style,
    );
    // Anchored to the row's bottom and taller than the row plus everything above it (the bar's rest + the row): no gap
    // around the field or behind the clock.
    expect(band).toMatchObject({
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
    });
    expect(band.height).toBeGreaterThanOrEqual(165 + 2 * SEARCH_ROW);
    act(() => input(tree, key).props.onBlur());
  });

  it("the band above an active row takes the screen's page fill (contentStyle), not always the theme body", () => {
    const tree = mount(
      app({
        headerLargeTitleEnabled: true,
        contentStyle: {backgroundColor: '#123456'},
        headerSearchBarOptions: {placeholder: 'Find', hideWhenScrolling: false},
      }),
    );
    const key = routeKeyOf(tree);
    act(() =>
      hosts.screenInsets(key, {top: 165, right: 0, bottom: 34, left: 0}),
    );
    act(() => peekKeyedChromeScroll(key).scrollY.setValue(-165));
    act(() => deliverBarEdgeForTesting(key, 165));
    act(() => input(tree, key).props.onFocus());
    expect(
      StyleSheet.flatten(
        findByTestID(tree.root, `astryx-header-search-status-band:${key}`).props
          .style,
      ).backgroundColor,
    ).toBe('#123456');
    act(() => input(tree, key).props.onBlur());
  });

  it("a drawn soft tail fades under the row (SOFT_TAIL, in steps) at rest and while searching; a soft backing behind the row's margins at rest", () => {
    const tree = mount(
      app({
        headerLargeTitleEnabled: true,
        headerSearchBarOptions: {placeholder: 'Find', hideWhenScrolling: false},
      }),
    );
    const key = routeKeyOf(tree);
    act(() =>
      hosts.screenInsets(key, {top: 165, right: 0, bottom: 34, left: 0}),
    );
    act(() => peekKeyedChromeScroll(key).scrollY.setValue(-165 + 200));
    const tail = findByTestID(tree.root, `astryx-header-search-tail:${key}`);
    expect(StyleSheet.flatten(tail.props.style)).toMatchObject({
      position: 'absolute',
      top: '100%',
      height: SOFT_TAIL,
    });
    // Without the platform's scroll-edge view (this test's environment) the drawn band backs the row, and no second backing.
    expect(
      queryByTestID(tree.root, `astryx-header-search-band:${key}`),
    ).not.toBeNull();
    expect(
      queryByTestID(tree.root, `astryx-header-search-backing:${key}`),
    ).toBeNull();
    act(() => input(tree, key).props.onFocus());
    // Searching: the tail stays (results scroll up to the row).
    expect(
      StyleSheet.flatten(
        findByTestID(tree.root, `astryx-header-search-tail:${key}`).props.style,
      ).opacity,
    ).toBe(1);
    act(() => input(tree, key).props.onBlur());
  });

  it('anchored, editing asks the screen to hide its bar (searchActive) and the row follows the edge up to the status bar; blur restores', () => {
    const tree = mount(
      app({
        headerLargeTitleEnabled: true,
        headerSearchBarOptions: {placeholder: 'Find', hideWhenScrolling: false},
      }),
    );
    const key = routeKeyOf(tree);
    act(() =>
      hosts.screenInsets(key, {top: 165, right: 0, bottom: 34, left: 0}),
    );
    const source = peekKeyedChromeScroll(key);
    const toTop = jest.spyOn(source, 'scrollToTop');
    act(() => source.scrollY.setValue(-165));
    act(() => deliverBarEdgeForTesting(key, 165));
    expect(isSearchActive(key)).toBe(false);
    act(() => input(tree, key).props.onFocus());
    expect(isSearchActive(key)).toBe(true);
    // The native screen hides its bar instead of the content scrolling the title away.
    expect(toTop).not.toHaveBeenCalled();
    // The bar animates out (its edge reported per frame, 0 once hidden): the row rides it up and stops at the window's top inset.
    act(() => deliverBarEdgeForTesting(key, 80));
    expect(motionOf(tree, key).translateY).toBe(80);
    act(() => deliverBarEdgeForTesting(key, 0));
    const atTop = motionOf(tree, key).translateY;
    expect(atTop).toBeGreaterThanOrEqual(0);
    expect(atTop).toBeLessThanOrEqual(80);
    // While active the band above the row is the page's fill (nothing shows behind the status bar).
    expect(
      queryByTestID(tree.root, `astryx-header-search-status-band:${key}`),
    ).not.toBeNull();
    // It takes the screen's page fill (contentStyle) when the screen sets one, else the theme's body.
    expect(
      StyleSheet.flatten(
        findByTestID(tree.root, `astryx-header-search-status-band:${key}`).props
          .style,
      ).backgroundColor,
    ).toBeTruthy();
    act(() => input(tree, key).props.onBlur());
    expect(isSearchActive(key)).toBe(false);
    expect(
      queryByTestID(tree.root, `astryx-header-search-status-band:${key}`),
    ).toBeNull();
    toTop.mockRestore();
  });

  it("anchored, a hiding row shrinks by what the content travels past the bar's real edge (the field first while UIKit holds the title)", () => {
    const tree = mount(
      app({
        headerLargeTitleEnabled: true,
        headerSearchBarOptions: {placeholder: 'Find', hideWhenScrolling: true},
      }),
    );
    const key = routeKeyOf(tree);
    act(() =>
      hosts.screenInsets(key, {top: 165, right: 0, bottom: 34, left: 0}),
    );
    const source = peekKeyedChromeScroll(key);
    const rest = -165;
    act(() => source.scrollY.setValue(rest));
    act(() => deliverBarEdgeForTesting(key, 165));
    // 40 pt in, UIKit holding the large title expanded: the content has moved 40 pt up under the row, so the row has shrunk
    // by 40 on the bar's (unmoved) edge: the field hides first, as UISearchController's does (the arithmetic slid it 40 pt
    // up under the bar instead).
    act(() => source.scrollY.setValue(rest + 40));
    expect(motionOf(tree, key)).toEqual({translateY: 165 - 20, opacity: 0});
    // (The shrink's floor is 0.01, so 40 of 52 leaves 1 − 40/52 × 0.99.)
    expect(scaleOf(tree, key)).toBe(0.24);
    // The snap (52) at 65 pt of travel: 13 pt past the collapse, so a quarter of the row's 52 has shrunk.
    act(() => source.scrollY.setValue(rest + 65));
    act(() => deliverBarEdgeForTesting(key, 113));
    expect(motionOf(tree, key)).toEqual({
      translateY: 113 - SEARCH_ROW / 8,
      opacity: 0.5,
    });
    expect(scaleOf(tree, key)).toBe(0.75);
  });

  it("a row that stays below the bar takes the bar's scrolled material: without the platform's scroll edge view, a band in the soft edge's colour fades in as content scrolls under it", () => {
    const tree = mount(
      app({
        headerLargeTitleEnabled: true,
        headerSearchBarOptions: {placeholder: 'Find', hideWhenScrolling: false},
      }),
    );
    const key = routeKeyOf(tree);
    act(() =>
      hosts.screenInsets(key, {top: 165, right: 0, bottom: 34, left: 0}),
    );
    const source = peekKeyedChromeScroll(key);
    const rest = -165;
    act(() => source.scrollY.setValue(rest));
    const bandOpacity = () => {
      const band = tree.root.findAll(
        n =>
          n.props.testID === `astryx-header-search-band:${key}` &&
          typeof n.type !== 'string',
      )[0]!;
      const style = StyleSheet.flatten(band.props.style) as {
        opacity: {__getValue(): number};
        backgroundColor: unknown;
      };
      expect(style.backgroundColor).toBeDefined();
      return Math.round(style.opacity.__getValue() * 100) / 100;
    };
    // At rest nothing lies under the row: no band.
    expect(bandOpacity()).toBe(0);
    // Content under it (here a collapsed title with the row pinned below the bar): the band is in.
    act(() => source.scrollY.setValue(rest + LARGE_TITLE_TRAVEL + 200));
    expect(bandOpacity()).toBe(1);
    expect(motionOf(tree, key)).toEqual({
      translateY: -LARGE_TITLE_TRAVEL,
      opacity: 1,
    });
  });

  // Regression (Android): the pinned row showed the card through its edges. Material has no soft edge: the band
  // is the page fill, opaque, and there is no soft tail.
  it('a Light/Dark flip keeps the field mounted (the same text input, no remount), on iOS and Android', () => {
    type Fiber = {
      return: Fiber | null;
      alternate: Fiber | null;
      type: unknown;
      key: string | null;
    };
    for (const os of ['ios', 'android'] as const) {
      withOS(os, () => {
        const S = createStack<List>();
        const at = (mode: 'light' | 'dark') =>
          themedElement(
            <NavigationRoot>
              <S.Navigator render="system">
                <S.Screen
                  name="Page"
                  component={Page}
                  options={{
                    headerLargeTitleEnabled: true,
                    headerSearchBarOptions: {
                      placeholder: 'Find',
                      hideWhenScrolling: false,
                    },
                  }}
                />
              </S.Navigator>
            </NavigationRoot>,
            {mode},
          );
        const tree = mount(at('light'));
        const key = routeKeyOf(tree);
        act(() =>
          hosts.screenInsets(key, {top: 165, right: 0, bottom: 34, left: 0}),
        );
        act(() => peekKeyedChromeScroll(key).scrollY.setValue(-165));
        // Every element from the root down to the field's text input (the test renderer's fibers: an update keeps each one
        // or its alternate; a remount puts a new one in its place).
        const path = (): Fiber[] => {
          const host = tree.root.findAll(
            n =>
              typeof n.type === 'string' &&
              n.props.testID === `astryx-header-search-field:${key}`,
          )[0] as unknown as {_fiber: Fiber};
          const out: Fiber[] = [];
          for (let f: Fiber | null = host._fiber; f !== null; f = f.return)
            out.unshift(f);
          return out;
        };
        const kept = (before: Fiber[], after: Fiber[]) =>
          before.length === after.length &&
          before.every((f, i) => after[i] === f || after[i] === f.alternate);
        const light = path();
        act(() => tree.update(at('dark')));
        const dark = path();
        expect(kept(light, dark)).toBe(true);
        act(() => tree.update(at('light')));
        expect(kept(dark, path())).toBe(true);
        act(() => tree.unmount());
      });
    }
  });

  it('Android: the band behind a pinned row is the page fill, opaque, with no soft tail', () => {
    withOS('android', () => {
      const tree = mount(
        app({
          headerLargeTitleEnabled: true,
          contentStyle: {backgroundColor: '#fffcf7'},
          headerSearchBarOptions: {
            placeholder: 'Find',
            hideWhenScrolling: false,
          },
        }),
      );
      const key = routeKeyOf(tree);
      act(() =>
        hosts.screenInsets(key, {top: 165, right: 0, bottom: 34, left: 0}),
      );
      const source = peekKeyedChromeScroll(key);
      act(() => source.scrollY.setValue(400));
      const band = tree.root.findAll(
        n =>
          n.props.testID === `astryx-header-search-band:${key}` &&
          typeof n.type !== 'string',
      )[0]!;
      const style = StyleSheet.flatten(band.props.style) as {
        opacity: {__getValue(): number};
        backgroundColor: unknown;
      };
      expect(style.backgroundColor).toBe('#fffcf7');
      expect(style.opacity.__getValue()).toBe(1);
      expect(
        queryByTestID(tree.root, `astryx-header-search-tail:${key}`),
      ).toBeNull();
      act(() => tree.unmount());
    });
  });

  it('hideWhenScrolling: false keeps the row below the bar; without a feeding scroll view the row sits at the reported inset, and a row that would hide says so once', () => {
    const tree = mount(
      app({
        headerLargeTitleEnabled: true,
        headerSearchBarOptions: {placeholder: 'Find', hideWhenScrolling: false},
      }),
    );
    const key = routeKeyOf(tree);
    act(() =>
      hosts.screenInsets(key, {top: 165, right: 0, bottom: 34, left: 0}),
    );
    const source = peekKeyedChromeScroll(key);
    act(() => source.scrollY.setValue(-165));
    act(() => source.scrollY.setValue(-165 + 500));
    expect(motionOf(tree, key)).toEqual({
      translateY: -LARGE_TITLE_TRAVEL,
      opacity: 1,
    });
    expect(row(tree, key).props.pointerEvents).toBe('box-none');

    // The default (no hideWhenScrolling) is the same pinned row.
    const plain = mount(
      app({
        headerLargeTitleEnabled: true,
        headerSearchBarOptions: {placeholder: 'Find'},
      }),
    );
    const pKey = routeKeyOf(plain);
    act(() =>
      hosts.screenInsets(pKey, {top: 165, right: 0, bottom: 34, left: 0}),
    );
    const pSource = peekKeyedChromeScroll(pKey);
    act(() => pSource.scrollY.setValue(-165));
    act(() => pSource.scrollY.setValue(-165 + 500));
    expect(motionOf(plain, pKey)).toEqual({
      translateY: -LARGE_TITLE_TRAVEL,
      opacity: 1,
    });

    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const unfed = mount(
      app({headerSearchBarOptions: {placeholder: 'Find'}}, Static),
    );
    const uKey = routeKeyOf(unfed);
    act(() =>
      hosts.screenInsets(uKey, {top: 113, right: 0, bottom: 34, left: 0}),
    );
    expect(styleOf(row(unfed, uKey)).top).toBe(113);
    // The bar collapsed (a shorter inset reported): unfed, the row follows the report itself.
    act(() =>
      hosts.screenInsets(uKey, {top: 100, right: 0, bottom: 34, left: 0}),
    );
    expect(styleOf(row(unfed, uKey)).top).toBe(100);
    // The warning by its own opening words: a message that merely quotes them (Jest's own notes carry a code frame of
    // the test's lines) is not it.
    const cannotFollow = () =>
      warn.mock.calls
        .map(call => String(call[0]))
        .filter(message =>
          message.startsWith(
            'Navigation: the header search field cannot follow',
          ),
        );
    act(() => {
      jest.advanceTimersByTime(1100);
    });
    // A pinned row (the default) has no scroll to follow: nothing to say.
    expect(cannotFollow()).toHaveLength(0);
    // A row that hides when scrolling cannot hide without a feeding scroll view: it stays at the reported inset and
    // says so once, a second after it is placed.
    const hiding = mount(
      app(
        {
          headerSearchBarOptions: {
            placeholder: 'Find',
            hideWhenScrolling: true,
          },
        },
        Static,
      ),
    );
    const hKey = routeKeyOf(hiding);
    act(() =>
      hosts.screenInsets(hKey, {top: 113, right: 0, bottom: 34, left: 0}),
    );
    expect(styleOf(row(hiding, hKey)).top).toBe(113);
    act(() => {
      jest.advanceTimersByTime(900);
    });
    expect(cannotFollow()).toHaveLength(0);
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(cannotFollow()).toHaveLength(1);
    warn.mockRestore();
  });

  it("placement 'integrated' draws the row and says so once in development", () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const tree = mount(
      app({
        headerSearchBarOptions: {placeholder: 'Find', placement: 'integrated'},
      }),
    );
    expect(row(tree, routeKeyOf(tree))).toBeTruthy();
    mount(
      app({
        headerSearchBarOptions: {placeholder: 'Find', placement: 'integrated'},
      }),
    );
    expect(
      warn.mock.calls
        .map(call => String(call[0]))
        .filter(
          message =>
            message.startsWith('Navigation:') &&
            message.includes("'integrated'"),
        ),
    ).toHaveLength(1);
    warn.mockRestore();
  });

  it('obscureBackground (default true) dims the content while editing an empty field (never over results being typed); a tap on the dim cancels; false never dims', () => {
    const log: string[] = [];
    const tree = mount(
      app({
        headerSearchBarOptions: {
          placeholder: 'Find',
          onCancelButtonPress: () => log.push('cancel'),
          onChangeText: text => log.push(`change:${text}`),
        },
      }),
    );
    const key = routeKeyOf(tree);
    expect(
      queryByTestID(tree.root, `astryx-header-search-scrim:${key}`),
    ).toBeNull();
    act(() => input(tree, key).props.onFocus());
    const scrim = findByTestID(tree.root, `astryx-header-search-scrim:${key}`);
    expect(scrim.props.importantForAccessibility).toBe('no');
    // Typing lifts the dim: the content under it is the filtered results, which must read at full contrast.
    act(() => input(tree, key).props.onChangeText('q'));
    expect(
      queryByTestID(tree.root, `astryx-header-search-scrim:${key}`),
    ).toBeNull();
    act(() => input(tree, key).props.onChangeText(''));
    press(findByTestID(tree.root, `astryx-header-search-scrim:${key}`));
    expect(log).toEqual(['change:q', 'change:', 'cancel']);
    expect(
      queryByTestID(tree.root, `astryx-header-search-scrim:${key}`),
    ).toBeNull();
    const plain = mount(
      app({
        headerSearchBarOptions: {placeholder: 'Find', obscureBackground: false},
      }),
    );
    const pKey = routeKeyOf(plain);
    act(() => input(plain, pKey).props.onFocus());
    expect(
      queryByTestID(plain.root, `astryx-header-search-scrim:${pKey}`),
    ).toBeNull();
  });
});

describe('the native search field (iOS, render="system", StackScreen at NATIVE_SEARCH_REVISION)', () => {
  /** A binary whose StackScreen reports `revision`. */
  function binaryAt(revision: number) {
    return mockPlatform({
      platformInfo: {
        getConstants: () => ({
          version: 3,
          app: {version: '0.0.0', build: '1', identifier: 'org.example.test'},
          capabilities: 'navigation',
          components: [{name: 'AstryxStackScreen', revision}],
        }),
      },
    });
  }

  it('the options cross to the native screen (library defaults filled: pinned, dimmed; scopes included), the drawn row is not rendered and the content has no row padding', () => {
    const platform = binaryAt(NATIVE_SEARCH_REVISION);
    try {
      const tree = mount(
        app({
          headerLargeTitleEnabled: true,
          headerSearchBarOptions: {
            placeholder: 'Find',
            placement: 'integrated',
            text: 'pier',
            cancelButtonText: 'Done',
            autoFocus: true,
            scopeTitles: ['All', 'Current'],
            selectedScopeIndex: 1,
          },
        }),
      );
      const key = routeKeyOf(tree);
      expect(hosts.stackScreen(key)?.headerSearchBarOptions).toEqual({
        enabled: true,
        hidesWhenScrolling: false,
        obscuresBackground: true,
        autoCapitalize: 'sentences',
        placement: 'integrated',
        placeholder: 'Find',
        text: 'pier',
        cancelButtonText: 'Done',
        autoFocus: true,
        scopeTitles: ['All', 'Current'],
        selectedScopeIndex: 1,
      });
      expect(
        queryByTestID(tree.root, `astryx-header-search:${key}`),
      ).toBeNull();
      const scroll = tree.root.findAll(
        n =>
          n.props.testID === 'page-scroll' &&
          typeof n.props.nativeID === 'string',
      )[0]!;
      expect(
        StyleSheet.flatten(scroll.props.contentContainerStyle)?.paddingTop,
      ).toBeUndefined();
      // hideWhenScrolling true / obscureBackground false cross as the native names; an empty scope list crosses as none.
      const shrinking = mount(
        app({
          headerSearchBarOptions: {
            hideWhenScrolling: true,
            obscureBackground: false,
            scopeTitles: [],
          },
        }),
      );
      const pinnedOptions = hosts.stackScreen(
        routeKeyOf(shrinking),
      )?.headerSearchBarOptions;
      expect(pinnedOptions).toMatchObject({
        hidesWhenScrolling: true,
        obscuresBackground: false,
      });
      expect(pinnedOptions).not.toHaveProperty('scopeTitles');
    } finally {
      platform.restore();
    }
  });

  it("the native field's events reach the options' callbacks", () => {
    const platform = binaryAt(NATIVE_SEARCH_REVISION);
    try {
      const log: string[] = [];
      const tree = mount(
        app({
          headerSearchBarOptions: {
            onChangeText: text => log.push(`change:${text}`),
            onFocus: () => log.push('focus'),
            onBlur: () => log.push('blur'),
            onCancelButtonPress: () => log.push('cancel'),
            onSearchButtonPress: text => log.push(`search:${text}`),
            onScopeChange: index => log.push(`scope:${index}`),
          },
        }),
      );
      const key = routeKeyOf(tree);
      const screen = hosts.stackScreen(key)!;
      const event = <T,>(nativeEvent: T) => ({nativeEvent}) as never;
      act(() => {
        screen.onSearchFocus?.(event({routeKey: key}));
        screen.onSearchChange?.(event({routeKey: key, text: 'pier'}));
        screen.onScopeChange?.(event({routeKey: key, index: 1}));
        screen.onSearchButtonPress?.(event({routeKey: key, text: 'pier'}));
        screen.onSearchCancel?.(event({routeKey: key}));
        screen.onSearchBlur?.(event({routeKey: key}));
      });
      expect(log).toEqual([
        'focus',
        'change:pier',
        'scope:1',
        'search:pier',
        'cancel',
        'blur',
      ]);
    } finally {
      platform.restore();
    }
  });

  it('an older binary (a revision below or unknown), Android, or a hidden header: no native option; the drawn row where it applies', () => {
    const platform = binaryAt(NATIVE_SEARCH_REVISION - 1);
    try {
      const old = mount(app({headerSearchBarOptions: {placeholder: 'Find'}}));
      const oldKey = routeKeyOf(old);
      expect(hosts.stackScreen(oldKey)?.headerSearchBarOptions).toBeUndefined();
      expect(row(old, oldKey)).toBeTruthy();
    } finally {
      platform.restore();
    }
    hosts.restore();
    hosts = mockNavigationHosts();
    const unknown = mount(app({headerSearchBarOptions: {placeholder: 'Find'}}));
    expect(
      hosts.stackScreen(routeKeyOf(unknown))?.headerSearchBarOptions,
    ).toBeUndefined();
    const current = binaryAt(NATIVE_SEARCH_REVISION);
    try {
      withOS('android', () => {
        const android = mount(
          app({headerSearchBarOptions: {placeholder: 'Find'}}),
        );
        const key = routeKeyOf(android);
        expect(hosts.stackScreen(key)?.headerSearchBarOptions).toBeUndefined();
        expect(row(android, key)).toBeTruthy();
      });
      const hidden = mount(
        app({
          headerShown: false,
          headerSearchBarOptions: {placeholder: 'Find'},
        }),
      );
      expect(
        hosts.stackScreen(routeKeyOf(hidden))?.headerSearchBarOptions,
      ).toBeUndefined();
    } finally {
      current.restore();
    }
  });
});

describe('textRevision: the same text applied again', () => {
  function Revisable({
    onReady,
  }: {
    onReady: (
      set: (next: {text: string; textRevision: number}) => void,
    ) => void;
  }) {
    const navigation = useNavigation();
    const [state, set] = React.useState({text: 'pier', textRevision: 0});
    onReady(set);
    React.useLayoutEffect(() => {
      navigation.setOptions({
        headerSearchBarOptions: {
          placeholder: 'Find',
          text: state.text,
          textRevision: state.textRevision,
        },
      });
    }, [navigation, state]);
    return <Text>revisable</Text>;
  }

  it('the drawn row re-applies an unchanged text when the revision changes (not when it stays)', () => {
    let set: ((next: {text: string; textRevision: number}) => void) | undefined;
    const tree = mount(app({}, () => <Revisable onReady={s => (set = s)} />));
    const key = routeKeyOf(tree);
    expect(input(tree, key).props.value).toBe('pier');
    act(() => input(tree, key).props.onChangeText('typed'));
    act(() => set!({text: 'pier', textRevision: 0}));
    expect(input(tree, key).props.value).toBe('typed');
    act(() => set!({text: 'pier', textRevision: 1}));
    expect(input(tree, key).props.value).toBe('pier');
  });

  it('the native field gets textRevision with its options', () => {
    const platform = mockPlatform({
      platformInfo: {
        getConstants: () => ({
          version: 3,
          app: {version: '0.0.0', build: '1', identifier: 'org.example.test'},
          capabilities: 'navigation',
          components: [{name: 'AstryxStackScreen', revision: 14}],
        }),
      },
    });
    try {
      const tree = mount(
        app({headerSearchBarOptions: {text: 'pier', textRevision: 3}}),
      );
      expect(
        hosts.stackScreen(routeKeyOf(tree))?.headerSearchBarOptions,
      ).toMatchObject({text: 'pier', textRevision: 3});
      const plain = mount(app({headerSearchBarOptions: {text: 'pier'}}));
      expect(
        hosts.stackScreen(routeKeyOf(plain))?.headerSearchBarOptions,
      ).not.toHaveProperty('textRevision');
    } finally {
      platform.restore();
    }
  });
});

describe('integratedButton placement (StackScreen revision 15)', () => {
  it('crosses as integrated + integratedAsButton (an older binary ignores the flag and shows integrated)', () => {
    const {toNativeSearchBarOptions} =
      require('./hostProps') as typeof import('./hostProps');
    expect(
      toNativeSearchBarOptions({placement: 'integratedButton'}),
    ).toMatchObject({placement: 'integrated', integratedAsButton: true});
    expect(
      toNativeSearchBarOptions({placement: 'integrated'}),
    ).not.toHaveProperty('integratedAsButton');
    expect(toNativeSearchBarOptions({placement: 'stacked'}).placement).toBe(
      'stacked',
    );
  });
});
