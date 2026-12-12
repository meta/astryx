// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Android: the stack header's search row (HeaderSearchField under render="system") on the app bar's live edge. The
 * Android stack screen reports the bar's bottom (`onBarEdge`) at layout and on each frame of the large title's collapse,
 * which translates the bar by its own amount (not the 52 dp the offset arithmetic assumes). The row sits on that edge;
 * focus moves nothing and keeps the bar (Back and the bar items stay), from rest and from a collapsed list. Its own file:
 * the main header search suite keeps earlier tests' trees mounted under iOS, and an Android render must not reach them.
 * Not what a device does: the emulator rows are the device-side evidence.
 */
import React from 'react';
import {Platform, StyleSheet, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {themedElement} from '../../../test/render';
import {findByTestID, queryByTestID} from '../../../test/tree';
import {peekKeyedChromeScroll} from '../../platform/chromeScroll';
import {deliverBarEdgeForTesting} from '../chrome/barEdge';
import {isSearchActive} from '../chrome/searchActive';
import {NavigationRoot} from '../index';
import {ScreenScroll} from '../chrome/screen';
import {createStack} from './createStack';
import {resetHeaderSearchWarnings} from './HeaderSearchField';
import type {RouterStackOptions} from './options';

type List = {Inbox: undefined};

let hosts: NavigationHostsMock;
const originalOS = Platform.OS;
let restoreSelect: (() => void) | null = null;

beforeEach(() => {
  jest.clearAllTimers();
  hosts = mockNavigationHosts();
  resetHeaderSearchWarnings();
  Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true});
  const select = jest
    .spyOn(Platform, 'select')
    .mockImplementation(((spec: Record<string, unknown>) =>
      'android' in spec ? spec.android : spec.default) as never);
  restoreSelect = () => select.mockRestore();
});
afterEach(() => {
  restoreSelect?.();
  hosts.restore();
  Object.defineProperty(Platform, 'OS', {
    value: originalOS,
    configurable: true,
  });
});

function Inbox() {
  return (
    <ScreenScroll testID="inbox-scroll">
      <Text>rows</Text>
    </ScreenScroll>
  );
}

function mount(options: RouterStackOptions): ReactTestRenderer {
  const S = createStack<List>();
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      themedElement(
        <NavigationRoot>
          <S.Navigator render="system">
            <S.Screen name="Inbox" component={Inbox} options={options} />
          </S.Navigator>
        </NavigationRoot>,
      ),
    );
  });
  return tree!;
}

function routeKeyOf(tree: ReactTestRenderer): string {
  const node = tree.root.findAll(
    n =>
      typeof n.props.testID === 'string' &&
      n.props.testID.startsWith('astryx-stack-screen:'),
  )[0]!;
  return node.props.testID.split(':')[1];
}

function input(tree: ReactTestRenderer, key: string): ReactTestInstance {
  return findByTestID(tree.root, `astryx-header-search-field:${key}`);
}

/** The row's translateY, read from its Animated nodes (the native driver keeps the host style still in the renderer). */
function rowY(tree: ReactTestRenderer, key: string): number {
  const composite = tree.root.findAll(
    n =>
      n.props.testID === `astryx-header-search:${key}` &&
      typeof n.type !== 'string',
  )[0]!;
  const style = StyleSheet.flatten(composite.props.style) as {
    transform: Array<{translateY: number | {__getValue(): number}}>;
  };
  const value = style.transform[0]!.translateY;
  return (
    Math.round((typeof value === 'number' ? value : value.__getValue()) * 100) /
    100
  );
}

describe("Android: the header search row on the app bar's live edge", () => {
  it('sits on the edge at rest and after a collapse; focus moves nothing, keeps the bar (no searchActive, no status band) and dims below the row', () => {
    const tree = mount({
      headerLargeTitleEnabled: true,
      headerSearchBarOptions: {placeholder: 'Find', hideWhenScrolling: false},
    });
    const key = routeKeyOf(tree);
    // Pixel 7 (density 2.625): the expanded bar's bottom is 430 px = 163.8 dp, collapsed 304 px = 115.8 dp.
    act(() =>
      hosts.screenInsets(key, {top: 163.8, right: 0, bottom: 24, left: 0}),
    );
    const source = peekKeyedChromeScroll(key);
    const toTop = jest.spyOn(source, 'scrollToTop');
    act(() => source.scrollY.setValue(0));
    act(() => deliverBarEdgeForTesting(key, 163.8));
    expect(rowY(tree, key)).toBeCloseTo(163.8, 1);
    // Focus from rest: the bar stays expanded and the row stays on it (no band), nothing scrolls.
    act(() => input(tree, key).props.onFocus());
    expect(toTop).not.toHaveBeenCalled();
    expect(isSearchActive(key)).toBe(false);
    expect(
      queryByTestID(tree.root, `astryx-header-search-status-band:${key}`),
    ).toBeNull();
    expect(rowY(tree, key)).toBeCloseTo(163.8, 1);
    // The dim starts under the row, which rides the edge.
    expect(
      StyleSheet.flatten(
        findByTestID(tree.root, `astryx-header-search-scrim:${key}`).props
          .style,
      ).top,
    ).toBeGreaterThan(0);
    act(() => input(tree, key).props.onBlur());
    // Scrolled: the bar collapses by its own translation; the row follows it exactly (no overlap), and focus there does
    // not scroll the content back down.
    act(() => source.scrollY.setValue(150));
    act(() => deliverBarEdgeForTesting(key, 115.8));
    expect(rowY(tree, key)).toBeCloseTo(115.8, 1);
    act(() => input(tree, key).props.onFocus());
    expect(toTop).not.toHaveBeenCalled();
    expect(rowY(tree, key)).toBeCloseTo(115.8, 1);
    act(() => input(tree, key).props.onBlur());
    expect(toTop).not.toHaveBeenCalled();
    toTop.mockRestore();
    act(() => tree.unmount());
  });
});
