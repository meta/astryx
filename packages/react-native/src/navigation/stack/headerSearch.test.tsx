// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The stack header's search field under `render="system"` (HeaderSearchField): the router draws the library's
 * SearchField under the native bar and sends the native screen no search option. These tests check the view tree and
 * the host props with the platform's JS stand-in hosts, the scroll-linked motion from a scripted source, the inset the
 * content is told to clear, and the option events — not what a device draws.
 */
import React from 'react';
import {Platform, processColor, StyleSheet, Text, View} from 'react-native';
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

describe('the drawn header search field (render="system")', () => {});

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
});

describe("the native field's colours", () => {
  it('cross processed (a colour inside an object prop); a value that is not a colour is left out; none without colours', () => {
    const {toNativeSearchBarOptions} =
      require('./hostProps') as typeof import('./hostProps');
    expect(
      toNativeSearchBarOptions(
        {placeholder: 'Find'},
        {
          textColor: '#e8f1f6',
          placeholderColor: '#96a0ab',
          tintColor: '#e8f1f6',
          fieldColor: '#24292d',
        },
      ),
    ).toMatchObject({
      placeholder: 'Find',
      textColor: processColor('#e8f1f6'),
      placeholderColor: processColor('#96a0ab'),
      tintColor: processColor('#e8f1f6'),
      fieldColor: processColor('#24292d'),
    });
    const partial = toNativeSearchBarOptions(
      {},
      {
        textColor: 'not a colour',
        placeholderColor: '#96a0ab',
        tintColor: '#e8f1f6',
        fieldColor: '#24292d',
      },
    );
    expect(partial).not.toHaveProperty('textColor');
    expect(partial.placeholderColor).toBe(processColor('#96a0ab'));
    const none = toNativeSearchBarOptions({placeholder: 'Find'});
    for (const key of [
      'textColor',
      'placeholderColor',
      'tintColor',
      'fieldColor',
    ]) {
      expect(none).not.toHaveProperty(key);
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
