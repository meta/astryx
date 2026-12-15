// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drag of a modal route in the drawn sheet (no native presentation host: Android, Jest) on the native
 * drag-and-snap view. The route's sheet is a `form` sheet (escape, back and a scrim tap ask the route), but its swipe
 * follows the route's `gestureEnabled` and `usePreventRemove`, as the native sheet's does (NativeModal: `canDismiss`
 * = not prevented and `gestureEnabled` not false). A drawn sheet that took its swipe from its purpose alone would
 * leave every route sheet undismissable by swipe: the native view would rubber-band it below its smallest stop (it
 * moves ~0.48 → 0.40 of the finger on Android) and a release past the line would only report an attempt.
 * A swipe-dismissible route tracks the finger 1:1 below its smallest stop down to dismissal (Material's hideable
 * sheet), and a route that keeps its swipe off still rubber-bands. Render-model facts with a recording host
 * (test/nativeGestures); the native view's own motion is device evidence.
 */
import React from 'react';
import {Dimensions, Platform, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {
  createRecordingGestures,
  RECORDED_DRAG_SNAP,
} from '../../../test/nativeGestures';
import {restoreCapabilityPackages} from '../../../test/platformPackages';
import {
  DRAG_SNAP_FREE,
  DRAG_SNAP_UNBOUNDED,
} from '../../platform/gestures/dragSnap';
import {NavigationRoot, createNavigationRef, usePreventRemove} from '../index';
import {createStack} from './createStack';
import type {StackOptions} from './options';

jest.mock('../../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

type List = {Main: undefined; Compose: undefined};

let hosts: NavigationHostsMock;
let gestures: ReturnType<typeof createRecordingGestures>;
const original = Platform.OS;
const mounted: ReactTestRenderer[] = [];
beforeEach(() => {
  hosts = mockNavigationHosts();
  gestures = createRecordingGestures();
  Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true});
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  Object.defineProperty(Platform, 'OS', {value: original, configurable: true});
  gestures.restore();
  restoreCapabilityPackages();
  hosts.restore();
  jest.restoreAllMocks();
});

function present(options: StackOptions, guarded = false) {
  const ref = createNavigationRef<List>();
  const S = createStack<List>();
  const prevented: unknown[] = [];
  const Main = () => <Text>feed</Text>;
  const Compose = () => {
    usePreventRemove(guarded, ({data}) => {
      prevented.push(data.action);
    });
    return <Text>composer</Text>;
  };
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <NavigationRoot ref={ref}>
        <S.Navigator>
          <S.Screen name="Main" component={Main} />
          <S.Screen
            name="Compose"
            component={Compose}
            options={{headerShown: false, ...options}}
          />
        </S.Navigator>
      </NavigationRoot>,
    );
  });
  mounted.push(tree);
  act(() => ref.navigate('Compose'));
  act(() => jest.runAllTimers());
  return {tree, ref, prevented};
}

const dragHost = (tree: ReactTestRenderer): ReactTestInstance => {
  const found = tree.root.findAll(
    node =>
      (node.type as {displayName?: string}).displayName === RECORDED_DRAG_SNAP,
  );
  if (found.length !== 1) {
    throw new Error(`expected one drag-and-snap view, found ${found.length}`);
  }
  return found[0]!;
};
// The recording component's own props: what the drawn sheet hands the native view.
const hostProps = (tree: ReactTestRenderer) =>
  dragHost(tree).props as {
    canDismiss: boolean;
    detents: number[];
    vertical: {
      before: number;
      after: number;
      dismissBefore: number;
      dismissAfter: number;
    };
  };

describe('drawn formSheet route on the native drag-and-snap view (Android, no native host)', () => {
  it('a swipe-dismissible route moves freely below its smallest stop (no rubber band) and a dismissal pops it', () => {
    const {tree, ref} = present({presentation: 'formSheet'});
    const props = hostProps(tree);
    expect(props.canDismiss).toBe(true);
    expect(props.vertical.after).toBe(DRAG_SNAP_FREE);
    // The dismiss line sits below the smallest stop, inside the window.
    const lowest = props.detents[props.detents.length - 1]!;
    expect(props.vertical.dismissAfter).toBeGreaterThan(lowest);
    expect(props.vertical.dismissAfter).toBeLessThan(
      Dimensions.get('window').height,
    );
    act(() => (dragHost(tree).props.onDismiss as () => void)());
    act(() => jest.runAllTimers());
    expect(ref.getCurrentRoute()!.name).toBe('Main');
  });

  it('every detent set takes the same free edge (one stop and several)', () => {
    const {tree} = present({
      presentation: 'formSheet',
      sheetAllowedDetents: [0.3, 0.6, 1],
    });
    expect(hostProps(tree)).toMatchObject({
      canDismiss: true,
      vertical: {after: DRAG_SNAP_FREE},
    });
  });

  it('a modal (page) route in the drawn sheet swipes the same way', () => {
    const {tree} = present({presentation: 'modal'});
    expect(hostProps(tree)).toMatchObject({
      canDismiss: true,
      vertical: {after: DRAG_SNAP_FREE},
    });
  });

  it('gestureEnabled: false keeps the rubber band and a resisted swipe does not leave the route', () => {
    const {tree, ref} = present({
      presentation: 'formSheet',
      gestureEnabled: false,
    });
    expect(hostProps(tree)).toMatchObject({
      canDismiss: false,
      vertical: {after: DRAG_SNAP_UNBOUNDED},
    });
    act(() => (dragHost(tree).props.onDismissAttempt as () => void)());
    act(() => jest.runAllTimers());
    expect(ref.getCurrentRoute()!.name).toBe('Compose');
  });

  it('usePreventRemove keeps the rubber band; a swipe past the line asks the route instead of popping it', () => {
    const {tree, ref, prevented} = present({presentation: 'formSheet'}, true);
    expect(hostProps(tree)).toMatchObject({
      canDismiss: false,
      vertical: {after: DRAG_SNAP_UNBOUNDED},
    });
    act(() => (dragHost(tree).props.onDismissAttempt as () => void)());
    act(() => jest.runAllTimers());
    expect(ref.getCurrentRoute()!.name).toBe('Compose');
    expect(prevented).toHaveLength(1);
  });
});
