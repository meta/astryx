// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A modal route in the drawn sheet (no native presentation host: Android, Jest): the route owns its scrolling, as in
 * the native sheet. The route renders in a body bounded to the sheet's settled visible height with no ScrollView above
 * it, and the keyboard lifts the panel. Wrapped in the drawn BottomSheet's own body ScrollView (ModalPage flex 1 inside a
 * `flexGrow: 1` content container) the route would never be bounded to the sheet: its inner ScrollView would grow to its
 * full content, the SHEET's ScrollView would become the scrollable one, and an autofocused field's scroll-into-view (and
 * the IME's) would move the sheet's ScrollView, carrying the route's pinned bar (Cancel · New Event · Add) above the
 * sheet's top, where it would stay after the keyboard hid (a New Event form, Android).
 * Render-model facts (the views, their ancestry and the styles they set), not device frames.
 */
import React from 'react';
import {
  Dimensions,
  Keyboard,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import type {KeyboardEvent} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {flattenedStyle} from '../../../test/render';
import {SHEET_HEIGHT_FRACTION} from '../../BottomSheet/BottomSheet.styles';
import {findByTestID} from '../../../test/tree';
import {NavigationRoot, createNavigationRef} from '../index';
import {createStack} from './createStack';
import type {StackOptions} from './options';

let hosts: NavigationHostsMock;
const original = Platform.OS;
const mounted: ReactTestRenderer[] = [];
let keyboardListeners: Map<string, Set<(event: KeyboardEvent) => void>>;
beforeEach(() => {
  hosts = mockNavigationHosts();
  Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true});
  keyboardListeners = new Map();
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((
    name: string,
    listener: (event: KeyboardEvent) => void,
  ) => {
    const set = keyboardListeners.get(name) ?? new Set();
    set.add(listener);
    keyboardListeners.set(name, set);
    return {remove: () => set.delete(listener)};
  }) as unknown as typeof Keyboard.addListener);
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  Object.defineProperty(Platform, 'OS', {value: original, configurable: true});
  hosts.restore();
  jest.restoreAllMocks();
});

const emit = (name: string, event: Partial<KeyboardEvent>) =>
  act(() =>
    keyboardListeners
      .get(name)
      ?.forEach(listener => listener(event as KeyboardEvent)),
  );

/** Calendar's New Event shape: a pinned bar, then the form in the route's own ScrollView, its first field autofocused. */
function NewEvent() {
  return (
    <View style={{flex: 1}}>
      <View testID="bar" style={{height: 56, flexDirection: 'row'}}>
        <Text>Cancel</Text>
        <Text>New Event</Text>
        <Text>Add</Text>
      </View>
      <ScrollView testID="route-scroll" style={{flex: 1}}>
        <TextInput testID="title-field" autoFocus placeholder="Title" />
        {Array.from({length: 30}, (_, index) => (
          <Text key={index}>row {index}</Text>
        ))}
      </ScrollView>
    </View>
  );
}

function present(options: StackOptions) {
  const ref = createNavigationRef<{Main: undefined; New: undefined}>();
  const S = createStack<{Main: undefined; New: undefined}>();
  const Main = () => <Text>calendar</Text>;
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <NavigationRoot ref={ref}>
        <S.Navigator>
          <S.Screen name="Main" component={Main} />
          <S.Screen
            name="New"
            component={NewEvent}
            options={{headerShown: false, ...options}}
          />
        </S.Navigator>
      </NavigationRoot>,
    );
  });
  mounted.push(tree);
  act(() => ref.navigate('New'));
  act(() => jest.runAllTimers());
  return tree;
}

const isScrollView = (node: ReactTestInstance) =>
  node.type === ScrollView || node.type === ('RCTScrollView' as unknown);
function ancestors(node: ReactTestInstance): ReactTestInstance[] {
  const out: ReactTestInstance[] = [];
  for (let at = node.parent; at !== null; at = at.parent) {
    out.push(at);
  }
  return out;
}
/** The route's page (ModalPage) and the sheet body it sits in: the first host view above it that sets a bottom padding. */
function bodyOf(tree: ReactTestRenderer): ReactTestInstance {
  const page = tree.root.find(
    node =>
      typeof node.props.testID === 'string' &&
      node.props.testID.startsWith('astryx-modal-page:') &&
      typeof node.type === 'string',
  );
  const body = ancestors(page).find(
    node =>
      typeof node.type === 'string' &&
      flattenedStyle(node).paddingBottom !== undefined,
  );
  if (!body) {
    throw new Error('no sheet body above the route page');
  }
  return body;
}

describe('drawn formSheet route: the route owns its scrolling (Android, no native host)', () => {
  it('no ScrollView wraps the route: the pinned bar has none above it, and the focused field scrolls in the route’s own', () => {
    const tree = present({presentation: 'formSheet'});
    const bar = findByTestID(tree.root, 'bar');
    expect(ancestors(bar).filter(isScrollView)).toEqual([]);
    const field = findByTestID(tree.root, 'title-field');
    const scrollers = ancestors(field).filter(
      node => isScrollView(node) && typeof node.type !== 'string',
    );
    // Exactly one scroll view between the field and the root: the route's. A focus or IME scroll moves only it.
    expect(scrollers.map(node => node.props.testID)).toEqual(['route-scroll']);
    // The body fills the panel (bounded by it), not a content container that grows to the route's content.
    expect(flattenedStyle(bodyOf(tree)).flex).toBe(1);
  });

  it('after the IME shows and after it hides the bar still has no scroll view above it; the keyboard lifts the panel, not the route', () => {
    const tree = present({presentation: 'formSheet'});
    const H = Dimensions.get('window').height;
    const keyboard = 300;
    emit('keyboardWillShow', {
      endCoordinates: {
        screenX: 0,
        screenY: H - keyboard,
        width: 400,
        height: keyboard,
      },
      duration: 250,
    });
    act(() => jest.runAllTimers());
    const bar = findByTestID(tree.root, 'bar');
    expect(ancestors(bar).filter(isScrollView)).toEqual([]);
    // The lift is the panel's window padding (BottomSheet's host), an ancestor of the route's body.
    const lifted = ancestors(bodyOf(tree)).some(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).paddingBottom === keyboard,
    );
    expect(lifted).toBe(true);
    emit('keyboardWillHide', {duration: 250});
    act(() => jest.runAllTimers());
    expect(
      ancestors(findByTestID(tree.root, 'bar')).filter(isScrollView),
    ).toEqual([]);
    expect(
      ancestors(bodyOf(tree)).some(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).paddingBottom === keyboard,
      ),
    ).toBe(false);
  });

  it('at a lower stop the body ends at the window’s bottom (the part of the panel below it is padding), at the top stop it does not', () => {
    // Detents 0.3 and 1 (the full detent caps at the capped sheet's height): two stops, index 0 the lowest.
    // One tree at a time (each its own NavigationRoot and drawn sheet).
    const padAt = (index: number) => {
      const tree = present({
        presentation: 'formSheet',
        sheetAllowedDetents: [0.3, 1],
        sheetInitialDetentIndex: index,
      });
      const pad = flattenedStyle(bodyOf(tree)).paddingBottom as number;
      act(() => mounted.splice(0).forEach(each => each.unmount()));
      return pad;
    };
    const topPad = padAt(0);
    const lowPad = padAt(1);
    const H = Dimensions.get('window').height;
    // The difference is the two stops' visible heights apart: the capped sheet's and 0.3 of the window.
    expect(Math.abs(lowPad - topPad)).toBeCloseTo(
      Math.min(H, SHEET_HEIGHT_FRACTION.capped * H) - 0.3 * H,
      0,
    );
  });

  it('sheetInitialDetentIndex counts from the smallest stop, as the native sheet does (index 0 = the lowest)', () => {
    const padFor = (options: StackOptions) => {
      const tree = present(options);
      const pad = flattenedStyle(bodyOf(tree)).paddingBottom as number;
      act(() => mounted.splice(0).forEach(each => each.unmount()));
      return pad;
    };
    const H = Dimensions.get('window').height;
    const smallest = padFor({
      presentation: 'formSheet',
      sheetAllowedDetents: [0.3, 0.5],
      sheetInitialDetentIndex: 0,
    });
    const next = padFor({
      presentation: 'formSheet',
      sheetAllowedDetents: [0.3, 0.5],
      sheetInitialDetentIndex: 1,
    });
    // Index 0 opens at 0.3 of the window (the lowest stop: the most panel below the window's bottom), index 1 at 0.5.
    expect(smallest - next).toBeCloseTo(0.2 * H, 0);
    // The option's order does not matter, and no index means the smallest (NativeModal sorts the detents).
    expect(
      padFor({presentation: 'formSheet', sheetAllowedDetents: [0.5, 0.3]}),
    ).toBeCloseTo(smallest, 0);
    expect(
      padFor({
        presentation: 'formSheet',
        sheetAllowedDetents: [0.5, 0.3],
        sheetInitialDetentIndex: 1,
      }),
    ).toBeCloseTo(next, 0);
  });

  it('a modal (non-form) route takes the same body', () => {
    const tree = present({presentation: 'modal'});
    expect(
      ancestors(findByTestID(tree.root, 'bar')).filter(isScrollView),
    ).toEqual([]);
  });
});
