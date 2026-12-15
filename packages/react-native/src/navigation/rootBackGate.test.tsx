// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The root back gate's router side (Android 16 back): JavaScript can consume a back press at the root exactly while a
 * screen can go back (a push above the root; a removal a usePreventRemove guard holds counts, so back reaches the
 * guard), or a sheet, drawer or other consumer is registered. At the root with nothing registered it cannot, and the
 * Android shell lets the system play its back-to-home animation. A root nested in another root's screen counts only
 * while that screen is focused. (The gate's publishing to the activity is Android-only: backRegistry.test.ts.)
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {canConsumeBack, useBackHandler} from '../platform/backRegistry';
import {NavigationRoot, createNavigationRef, usePreventRemove} from './index';
import {createStack} from './stack/createStack';
import type {ParamListBase, ScreenProps} from './index';
import type {StackNavigationProp} from './core/types';

let hosts: NavigationHostsMock;
const mounted: ReactTestRenderer[] = [];
let nav: Record<string, StackNavigationProp<ParamListBase>> = {};
beforeEach(() => {
  hosts = mockNavigationHosts();
  nav = {};
});
afterEach(() => {
  for (const tree of mounted.splice(0)) {
    act(() => tree.unmount());
  }
  hosts.restore();
});

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  mounted.push(tree!);
  return tree!;
}

function screen(name: string) {
  return function Screen({navigation}: ScreenProps) {
    nav[name] = navigation as StackNavigationProp<ParamListBase>;
    return <Text>{name}</Text>;
  };
}

let setSheetOpen: ((open: boolean) => void) | undefined;
function WithSheet({navigation}: ScreenProps) {
  nav.WithSheet = navigation as StackNavigationProp<ParamListBase>;
  const [open, setOpen] = React.useState(false);
  setSheetOpen = setOpen;
  // A sheet or drawer: the library's overlays register through useBackHandler (useBackDismiss).
  useBackHandler(() => true, open);
  return <Text>{open ? 'sheet open' : 'sheet closed'}</Text>;
}

function Guarded({navigation}: ScreenProps) {
  nav.Guarded = navigation as StackNavigationProp<ParamListBase>;
  usePreventRemove(true, () => {});
  return <Text>guarded</Text>;
}

type Routes = {
  Home: undefined;
  Detail: undefined;
  Guarded: undefined;
  WithSheet: undefined;
  Nested: undefined;
};

describe('root back gate: the router’s own state', () => {
  it('push: on above the root, off back at the root', () => {
    const Stack = createStack<Routes>();
    mount(
      <NavigationRoot>
        <Stack.Navigator>
          <Stack.Screen name="Home" component={screen('Home')} />
          <Stack.Screen name="Detail" component={screen('Detail')} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    expect(canConsumeBack()).toBe(false);
    act(() => nav.Home!.push('Detail'));
    expect(canConsumeBack()).toBe(true);
    act(() => nav.Detail!.goBack());
    expect(canConsumeBack()).toBe(false);
  });

  it('a guarded screen at depth 2 keeps it on (back reaches the guard, never back-to-home)', () => {
    const Stack = createStack<Routes>();
    const ref = createNavigationRef();
    mount(
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen name="Home" component={screen('Home')} />
          <Stack.Screen name="Guarded" component={Guarded} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => nav.Home!.push('Guarded'));
    expect(canConsumeBack()).toBe(true);
    // The guard holds the removal: still at depth 2, still on.
    act(() => nav.Guarded!.goBack());
    expect(ref.getRootState()!.routes.map(route => route.name)).toEqual([
      'Home',
      'Guarded',
    ]);
    expect(canConsumeBack()).toBe(true);
  });

  it('a sheet or drawer at the root keeps it on while open', () => {
    const Stack = createStack<Routes>();
    mount(
      <NavigationRoot>
        <Stack.Navigator>
          <Stack.Screen name="WithSheet" component={WithSheet} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    expect(canConsumeBack()).toBe(false);
    act(() => setSheetOpen!(true));
    expect(canConsumeBack()).toBe(true);
    act(() => setSheetOpen!(false));
    expect(canConsumeBack()).toBe(false);
  });

  it('a root nested in a screen counts only while that screen is focused', () => {
    const Outer = createStack<Routes>();
    const Inner = createStack<{InnerHome: undefined; InnerDetail: undefined}>();
    function Nested({navigation}: ScreenProps) {
      nav.Nested = navigation as StackNavigationProp<ParamListBase>;
      return (
        <NavigationRoot>
          <Inner.Navigator>
            <Inner.Screen name="InnerHome" component={screen('InnerHome')} />
            <Inner.Screen
              name="InnerDetail"
              component={screen('InnerDetail')}
            />
          </Inner.Navigator>
        </NavigationRoot>
      );
    }
    mount(
      <NavigationRoot>
        <Outer.Navigator>
          <Outer.Screen name="Nested" component={Nested} />
          <Outer.Screen name="Detail" component={screen('Detail')} />
        </Outer.Navigator>
      </NavigationRoot>,
    );
    expect(canConsumeBack()).toBe(false);
    act(() => nav.InnerHome!.push('InnerDetail'));
    expect(canConsumeBack()).toBe(true);
    // The outer stack covers the nested root's screen: it no longer answers back; the outer root can go back.
    act(() => nav.Nested!.push('Detail'));
    expect(canConsumeBack()).toBe(true);
    act(() => nav.Detail!.goBack());
    expect(canConsumeBack()).toBe(true);
    act(() => nav.InnerDetail!.goBack());
    expect(canConsumeBack()).toBe(false);
  });
});
