// Copyright (c) Meta Platforms, Inc. and affiliates.

// The package's Jest setup and an app's template test ("renders correctly") of a screen tree built with createStack:
// the setup installs the navigation hosts' stand-ins, and without them the navigator names them instead of a rebuild.
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {Text} from 'react-native';
import {resetJestSetup} from '../../platform/src/testing/jest-setup';
import {
  mockNavigationHosts,
  resetPlatformForTesting,
} from '../../platform/src/testing';
import {NavigationRoot} from './index';
import {createStack} from './stack/createStack';

type Params = {Home: undefined};
const Stack = createStack<Params>();

function Home(): React.JSX.Element {
  return <Text>Home screen</Text>;
}

function App(): React.JSX.Element {
  return (
    <NavigationRoot>
      <Stack.Navigator>
        <Stack.Screen name="Home" component={Home} />
      </Stack.Navigator>
    </NavigationRoot>
  );
}

function renderApp(): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(<App />);
  });
  return tree!;
}

describe('the Jest setup and a navigator', () => {
  it("renders an app's screen tree (the template's \"renders correctly\") with the setup's navigation stand-ins", () => {
    resetJestSetup();
    const tree = renderApp();
    expect(
      tree.root.findAll(node => node.props.children === 'Home screen').length,
    ).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it("a suite's own stand-ins restore to what they replaced: the setup's defaults (also nested installs), not nothing", () => {
    resetJestSetup();
    const outer = mockNavigationHosts();
    const inner = mockNavigationHosts();
    inner.restore();
    // The outer stand-ins are back: a stack renders and the outer controller sees its host.
    const first = renderApp();
    expect(outer.stack()).toBeDefined();
    act(() => first.unmount());
    outer.restore();
    // The setup's defaults are back: a later test relying on them renders.
    const second = renderApp();
    expect(
      second.root.findAll(node => node.props.children === 'Home screen').length,
    ).toBeGreaterThan(0);
    act(() => second.unmount());
  });

  it('ASTRYX_NAVIGATION_DOUBLES accepts off, false, 0 and no (any case)', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const saved = process.env.ASTRYX_NAVIGATION_DOUBLES;
    try {
      for (const value of ['off', 'FALSE', '0', 'No']) {
        process.env.ASTRYX_NAVIGATION_DOUBLES = value;
        resetJestSetup();
        expect(renderApp).toThrow(/under Jest there is no native app/);
      }
      process.env.ASTRYX_NAVIGATION_DOUBLES = 'on';
      resetJestSetup();
      act(() => renderApp().unmount());
    } finally {
      if (saved === undefined) {
        delete process.env.ASTRYX_NAVIGATION_DOUBLES;
      } else {
        process.env.ASTRYX_NAVIGATION_DOUBLES = saved;
      }
      resetJestSetup();
      error.mockRestore();
    }
  });

  it('without the stand-ins (a reset, or ASTRYX_NAVIGATION_DOUBLES=off) the error names mockNavigationHosts() from ./testing', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const saved = process.env.ASTRYX_NAVIGATION_DOUBLES;
    try {
      resetPlatformForTesting();
      expect(renderApp).toThrow(
        /mockNavigationHosts\(\) from '@astryxdesign\/react-native\/testing'/,
      );
      process.env.ASTRYX_NAVIGATION_DOUBLES = 'off';
      resetJestSetup();
      expect(renderApp).toThrow(/under Jest there is no native app/);
    } finally {
      if (saved === undefined) {
        delete process.env.ASTRYX_NAVIGATION_DOUBLES;
      } else {
        process.env.ASTRYX_NAVIGATION_DOUBLES = saved;
      }
      resetJestSetup();
      error.mockRestore();
    }
  });
});
