// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * A create template's pushed screen draws an inline title on the drawn Android chrome: the shared template nav (as every
 * template's src/nav carries it; the chat template's copy here) gives a pushed screen `inlineTitleOptions` and the root
 * `largeTitleOptions`, and the default drawn header passes the title display mode to AppHeader as `titleDisplayMode`.
 */
import React, {useEffect} from 'react';
import {Platform} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../platform/src/testing';
import type {NavigationHostsMock} from '../platform/src/testing';
import {themedElement} from '../test/render';
import {NavigationRoot, createStack} from '../src/navigation';
import {
  inlineTitleOptions,
  largeTitleOptions,
} from '../platform/shell/templates/create/chat/src/nav';

// The template nav imports the package by name, as a created app does: here, this checkout's sources (the root entry's
// `useAstryx` is all it takes from the root; babel-jest hoists these above the imports).
jest.mock('@astryxdesign/react-native/navigation', () =>
  jest.requireActual('../src/navigation'),
);
jest.mock('@astryxdesign/react-native', () =>
  jest.requireActual('../src/theme/useAstryx'),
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

/** Whether the header draws a large title with `words`: the heading under the bar that measures itself. */
const drawsLargeTitle = (tree: ReactTestRenderer, words: string): boolean =>
  tree.root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.accessibilityRole === 'header' &&
      typeof node.props.onLayout === 'function' &&
      node.children.length === 1 &&
      node.children[0] === words,
  ).length > 0;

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
