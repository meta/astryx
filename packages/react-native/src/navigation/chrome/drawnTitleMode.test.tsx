// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The default drawn header's title display mode follows the screen's `headerLargeTitleEnabled`: false draws the inline
 * title, true the large title, and no value the drawn header's default (large). The header gets it as AppHeader's
 * `titleDisplayMode`, as `AppHeader.ForNavigation` gets the chrome's header `large` / `inline`.
 */
import React, {useEffect} from 'react';
import {Platform} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {themedElement} from '../../../test/render';
import {AppHeader} from '../../AppHeader/AppHeader';
import {defineChrome} from '../../platform/chromeConfig';
import {ChromeScrollProvider} from '../../platform/chromeScroll';
import {InsetsProvider} from '../../platform/insets';
import {NavigationRoot, createStack} from '../index';
import {headerPropsFromOptions} from './drawnDefaults';
import {
  inlineTitleOptions,
  largeTitleOptions,
} from '../../../platform/shell/templates/create/chat/src/nav';

// The create templates' nav imports the package by name, as a created app does: here, this checkout's sources (the
// root entry's `useAstryx` is all it takes from the root; babel-jest hoists these above the imports).
jest.mock('@astryxdesign/react-native/navigation', () =>
  jest.requireActual('../index'),
);
jest.mock('@astryxdesign/react-native', () =>
  jest.requireActual('../../theme/useAstryx'),
);

let hosts: NavigationHostsMock;
let warn: jest.SpyInstance;
beforeEach(() => {
  hosts = mockNavigationHosts();
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  hosts.restore();
});

/** A drawn stack (no `render` prop) with one screen whose `headerLargeTitleEnabled` is `large`. */
function mountScreen(large: boolean | undefined): ReactTestRenderer {
  const Stack = createStack<{Inbox: undefined}>();
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      themedElement(
        <NavigationRoot>
          <Stack.Navigator>
            <Stack.Screen
              name="Inbox"
              component={() => null}
              options={{
                title: 'Inbox',
                ...(large !== undefined
                  ? {headerLargeTitleEnabled: large}
                  : null),
              }}
            />
          </Stack.Navigator>
        </NavigationRoot>,
      ),
    );
  });
  return tree!;
}

/**
 * Whether the drawn header draws a large title: a second heading with the screen's title words under the bar, the one
 * that measures itself (AppHeader's large row; the inline bar draws only the bar's heading).
 */
const drawsLargeTitle = (tree: ReactTestRenderer, words = 'Inbox'): boolean =>
  tree.root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.accessibilityRole === 'header' &&
      typeof node.props.onLayout === 'function' &&
      node.children.length === 1 &&
      node.children[0] === words,
  ).length > 0;

/** `AppHeader.ForNavigation` under a drawn chrome whose header variant is `variant`. */
function mountForNavigation(variant: 'large' | 'inline'): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      themedElement(
        <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
          <ChromeScrollProvider>
            <AppHeader.ForNavigation
              navigation={{goBack: () => {}}}
              route={{key: 'library-1', name: 'Library'}}
              options={{title: 'Library'}}
              chrome={defineChrome({render: 'drawn', header: {variant}})}
            />
          </ChromeScrollProvider>
        </InsetsProvider>,
      ),
    );
  });
  return tree!;
}

describe('drawn header title display mode', () => {
  it('headerLargeTitleEnabled false draws the inline title', () => {
    expect(drawsLargeTitle(mountScreen(false))).toBe(false);
  });

  it('headerLargeTitleEnabled true draws the large title', () => {
    expect(drawsLargeTitle(mountScreen(true))).toBe(true);
  });

  it('no headerLargeTitleEnabled draws the drawn default (large)', () => {
    expect(drawsLargeTitle(mountScreen(undefined))).toBe(true);
  });

  it('reaches the header as titleDisplayMode', () => {
    const word = 'Search';
    expect(
      headerPropsFromOptions({headerLargeTitleEnabled: false}, undefined, word),
    ).toEqual({titleDisplayMode: 'inline'});
    expect(
      headerPropsFromOptions({headerLargeTitleEnabled: true}, undefined, word),
    ).toEqual({titleDisplayMode: 'large'});
    expect(headerPropsFromOptions({}, undefined, word)).toEqual({});
  });
});

describe('AppHeader.ForNavigation title display mode', () => {
  it("the chrome's header variant inline draws the inline title, large the large title", () => {
    expect(drawsLargeTitle(mountForNavigation('inline'), 'Library')).toBe(
      false,
    );
    expect(drawsLargeTitle(mountForNavigation('large'), 'Library')).toBe(true);
  });
});

describe("a create template's pushed screen", () => {
  it('inlineTitleOptions draws the inline title on the drawn Android chrome', () => {
    const restore = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      const Stack = createStack<{Home: undefined; Detail: undefined}>();
      function Home({
        navigation,
      }: {
        navigation: {push: (name: 'Detail') => void};
      }): null {
        useEffect(() => navigation.push('Detail'), [navigation]);
        return null;
      }
      let tree: ReactTestRenderer | undefined;
      act(() => {
        tree = renderer.create(
          themedElement(
            <NavigationRoot>
              <Stack.Navigator>
                <Stack.Screen
                  name="Home"
                  component={Home as never}
                  options={largeTitleOptions('Home')}
                />
                <Stack.Screen
                  name="Detail"
                  component={() => null}
                  options={inlineTitleOptions('Detail')}
                />
              </Stack.Navigator>
            </NavigationRoot>,
          ),
        );
      });
      const headings = tree!.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === 'header' &&
          node.children.length === 1 &&
          node.children[0] === 'Detail',
      );
      expect(headings.length).toBeGreaterThan(0);
      expect(drawsLargeTitle(tree!, 'Detail')).toBe(false);
    } finally {
      restore.restore();
    }
  });
});
