// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Touches inside an Android full-screen modal route (`fullScreenModal`, `transparentModal` without a native host),
 * with React Native's real `Modal` (not the preset's mock). React Native's Modal renders its native host view with
 * `onStartShouldSetResponder` returning true (Libraries/Modal/Modal.js), so a touch nothing inside claims on start made
 * that host the responder; move negotiation then starts at the lowest common ancestor of the responder and the target —
 * the host itself — and skips it, so a view inside that claims on its first moves (`onMoveShouldSetResponderCapture`:
 * a map's pan and pinch, a draggable card) was never asked. The route's window now negotiates as a normal screen does
 * (as the native presentation host on iOS does). Responder-level facts through test/responder's negotiation model, not
 * gesture or device evidence.
 */
import React from 'react';
import {Platform, Pressable, Text, View} from 'react-native';
import type {GestureResponderEvent} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {finger} from '../../../test/responder';
import {findByTestID} from '../../../test/tree';
import {NavigationRoot, createNavigationRef} from '../index';
import {createStack} from './createStack';

// The real Modal: its host view claims every touch on start that nothing inside claims.
jest.mock('react-native/Libraries/Modal/Modal', () =>
  jest.requireActual('react-native/Libraries/Modal/Modal'),
);

let hosts: NavigationHostsMock;
const original = Platform.OS;
const mounted: ReactTestRenderer[] = [];
beforeEach(() => {
  hosts = mockNavigationHosts();
  Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true});
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  Object.defineProperty(Platform, 'OS', {value: original, configurable: true});
  hosts.restore();
});

const who = (node: ReactTestInstance | null) =>
  node === null ? 'nobody' : String(node.props.testID ?? node.type);

/** A map-like canvas: claims a touch only once it moves (MapCanvas's pan and pinch, an inspector card's drag). */
function Canvas({onMove}: {onMove: (event: GestureResponderEvent) => void}) {
  return (
    <View
      testID="canvas"
      onMoveShouldSetResponderCapture={() => true}
      onResponderMove={onMove}
      onResponderTerminationRequest={() => false}>
      <View testID="tile">
        <Text>tile</Text>
      </View>
      <Pressable testID="pin" onPress={() => undefined}>
        <Text>pin</Text>
      </Pressable>
    </View>
  );
}

function present(presentation: 'fullScreenModal' | 'transparentModal') {
  const onMove = jest.fn();
  const ref = createNavigationRef<{Main: undefined; Map: undefined}>();
  const S = createStack<{Main: undefined; Map: undefined}>();
  const Main = () => <Text>main</Text>;
  const MapRoute = () => <Canvas onMove={onMove} />;
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <NavigationRoot ref={ref}>
        <S.Navigator>
          <S.Screen name="Main" component={Main} />
          <S.Screen
            name="Map"
            component={MapRoute}
            options={{presentation, headerShown: false}}
          />
        </S.Navigator>
      </NavigationRoot>,
    );
  });
  mounted.push(tree);
  act(() => ref.navigate('Map'));
  act(() => jest.runAllTimers());
  return {tree, ref, onMove};
}

describe.each(['fullScreenModal', 'transparentModal'] as const)(
  'Android %s route: standard responder negotiation inside its window',
  presentation => {
    it('a view that claims on its first move (a map pan) takes the touch, and its moves reach it', () => {
      const {tree, onMove} = present(presentation);
      const touch = finger(findByTestID(tree.root, 'tile'), 100, 100, 0);
      touch.move(140, 100).move(180, 100);
      expect(who(touch.responder())).toBe('canvas');
      expect(onMove).toHaveBeenCalled();
      touch.release();
    });

    it('a control that claims on start inside the route still takes the touch first', () => {
      const {tree} = present(presentation);
      const pin = tree.root.findAll(
        node => typeof node.type === 'string' && node.props.testID === 'pin',
      )[0]!;
      const touch = finger(pin, 100, 100, 0);
      expect(who(touch.responder())).toBe('pin');
      touch.release();
    });

    it("the window itself never claims a touch on start (nothing above the route's content takes it)", () => {
      const {tree} = present(presentation);
      const touch = finger(findByTestID(tree.root, 'tile'), 100, 100, 0);
      expect(who(touch.responder())).toBe('nobody');
      touch.release();
    });
  },
);
