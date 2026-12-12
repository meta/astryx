// Copyright (c) Meta Platforms, Inc. and affiliates.
/** useOptionalNavigation / useOptionalRoute: the strict hooks' values where they exist, null where they would throw. */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {
  NavigationRoot,
  useNavigation,
  useOptionalNavigation,
  useOptionalRoute,
  useRoute,
} from './index';
import {createStack} from './stack/createStack';

let hosts: NavigationHostsMock;
beforeEach(() => {
  hosts = mockNavigationHosts();
});
afterEach(() => hosts.restore());

type Seen = {navigation: unknown; route: unknown};

function Probe({into}: {into: Seen[]}) {
  into.push({navigation: useOptionalNavigation(), route: useOptionalRoute()});
  return null;
}

const Stack = createStack<{Home: undefined}>();

function Empty() {
  return null;
}

describe('optional navigation hooks', () => {
  it('outside every NavigationRoot: null (where useNavigation / useRoute throw)', () => {
    const seen: Seen[] = [];
    act(() => {
      renderer.create(<Probe into={seen} />);
    });
    expect(seen.at(-1)).toEqual({navigation: null, route: null});
    function Strict() {
      useNavigation();
      return null;
    }
    function StrictRoute() {
      useRoute();
      return null;
    }
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      act(() => {
        renderer.create(<Strict />);
      }),
    ).toThrow(
      /useNavigation must be called inside a screen or a NavigationRoot/,
    );
    expect(() =>
      act(() => {
        renderer.create(<StrictRoute />);
      }),
    ).toThrow(/useRoute must be called inside a screen/);
    error.mockRestore();
  });

  it('inside a screen: the same navigation and route as the strict hooks', () => {
    const seen: Seen[] = [];
    let strict: Seen | undefined;
    function Home() {
      strict = {navigation: useNavigation(), route: useRoute()};
      return (
        <>
          <Text>home</Text>
          <Probe into={seen} />
        </>
      );
    }
    act(() => {
      renderer.create(
        <NavigationRoot>
          <Stack.Navigator>
            <Stack.Screen name="Home" component={Home} />
          </Stack.Navigator>
        </NavigationRoot>,
      );
    });
    expect(seen.at(-1)!.navigation).toBe(strict!.navigation);
    expect(seen.at(-1)!.route).toBe(strict!.route);
    expect((seen.at(-1)!.route as {name: string}).name).toBe('Home');
  });

  it('inside a NavigationRoot but outside a screen: the root navigation, no route', () => {
    const seen: Seen[] = [];
    act(() => {
      renderer.create(
        <NavigationRoot>
          <Probe into={seen} />
          <Stack.Navigator>
            <Stack.Screen name="Home" component={Empty} />
          </Stack.Navigator>
        </NavigationRoot>,
      );
    });
    const last = seen.at(-1)!;
    expect(last.navigation).not.toBeNull();
    expect(typeof (last.navigation as {navigate: unknown}).navigate).toBe(
      'function',
    );
    expect(last.route).toBeNull();
  });
});
