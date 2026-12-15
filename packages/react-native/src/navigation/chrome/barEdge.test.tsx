// Copyright (c) Meta Platforms, Inc. and affiliates.

// The stack screen's live bar edge (chrome/barEdge): null until the screen's first onBarEdge event, then an Animated
// value the native event drives; the router hears the event in JavaScript only until then, and forgets a dismissed route.
import React from 'react';
import {Animated, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {themedElement} from '../../../test/render';
import {NavigationRoot, useNavigation} from '../index';
import {createStack} from '../stack/createStack';
import type {ScreenProps} from '../index';
import {deliverBarEdgeForTesting, useBarEdge} from './barEdge';
import type {RouterStackOptions, StackOptions} from '../stack/options';

let hosts: NavigationHostsMock;
beforeEach(() => {
  hosts = mockNavigationHosts();
});
afterEach(() => hosts.restore());

/** Screen options with the router's own header keys (StackHeaderInternalOptions), as the library's chrome passes them. */
const router = (options: RouterStackOptions): StackOptions => options;
const seen: Record<string, Animated.Value | null> = {};
let push: (() => void) | null = null;

function Page({route}: ScreenProps) {
  seen[route.name] = useBarEdge(route.key);
  const navigation = useNavigation();
  push = () => navigation.navigate('Detail' as never);
  return <Text>{route.name}</Text>;
}

type List = {Home: undefined; Detail: undefined};

function mount(): ReactTestRenderer {
  const S = createStack<List>();
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      themedElement(
        <NavigationRoot>
          <S.Navigator render="system">
            <S.Screen
              name="Home"
              component={Page}
              options={router({headerLargeTitleEnabled: true})}
            />
            <S.Screen name="Detail" component={Page} />
          </S.Navigator>
        </NavigationRoot>,
      ),
    );
  });
  return tree!;
}

/** The route keys of the stack's screens, in order (the host views only: their composite wrappers carry the same testID). */
function keyOf(tree: ReactTestRenderer, index: number): string {
  const nodes = tree.root.findAll(
    n =>
      typeof n.type === 'string' &&
      typeof n.props.testID === 'string' &&
      n.props.testID.startsWith('astryx-stack-screen:'),
  );
  return nodes[index]!.props.testID.split(':')[1];
}

const valueOf = (value: Animated.Value | null | undefined): number =>
  (value as unknown as {__getValue: () => number}).__getValue();

describe('the bar edge', () => {
  it("is null until the screen's first onBarEdge event, then the value; the router stops listening in JavaScript after it", () => {
    const tree = mount();
    const key = keyOf(tree, 0);
    expect(seen.Home).toBeNull();
    const handler = hosts.stackScreen(key)?.onBarEdge;
    expect(typeof handler).toBe('function');
    act(() =>
      handler!({nativeEvent: {routeKey: key, barBottom: 168}} as never),
    );
    expect(seen.Home).not.toBeNull();
    expect(valueOf(seen.Home)).toBe(168);
    // Re-rendered: the native mapping carries the value from here (no JavaScript handler).
    act(() => push?.());
    expect(hosts.stackScreen(key)?.onBarEdge).toBeUndefined();
    act(() => tree.unmount());
  });

  it('a test delivers it with deliverBarEdgeForTesting; a dismissed route forgets it', () => {
    const tree = mount();
    act(() => push?.());
    const detail = keyOf(tree, 1);
    expect(seen.Detail).toBeNull();
    act(() => deliverBarEdgeForTesting(detail, 116));
    expect(valueOf(seen.Detail)).toBe(116);
    act(() => deliverBarEdgeForTesting(detail, 120));
    expect(valueOf(seen.Detail)).toBe(120);
    // UIKit's pop: the route leaves and its bar edge with it (a new screen at the same key would start without one).
    act(() => hosts.nativePop([detail]));
    act(() => push?.());
    const again = keyOf(tree, 1);
    if (again === detail) {
      expect(seen.Detail).toBeNull();
    }
    act(() => tree.unmount());
  });
});
