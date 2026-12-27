// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn sheet's windows on iOS: with sibling windows (the platform's modal host — here `/testing`'s stand-in), each
 * presented drawn sheet draws its own window at its own place in the tree, so it reads the providers where it was opened;
 * without them (Android, older binaries) the sheets of a tree share one window drawn at the first sheet's place. Render
 * facts only, not window or device evidence.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act, type ReactTestRenderer} from 'react-test-renderer';
import {themedElement} from '../../test/render';
import {mockPresentationHost} from '../../platform/src/testing';
import type {PresentationHostMock} from '../../platform/src/testing';
import {BottomSheet} from './BottomSheet';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const Place = React.createContext('root');

function ReadPlace({id}: {id: string}) {
  const place = React.useContext(Place);
  return <Text testID={`${id}-place`}>{place}</Text>;
}

const onOpenChangeA = jest.fn();

function app(open: {a: boolean; b: boolean}) {
  return themedElement(
    <>
      <Place.Provider value="branch-a">
        <BottomSheet
          id="a"
          label="A"
          isOpen={open.a}
          onOpenChange={onOpenChangeA}
          purpose="required">
          <ReadPlace id="a" />
        </BottomSheet>
      </Place.Provider>
      <Place.Provider value="branch-b">
        <BottomSheet id="b" label="B" isOpen={open.b} onOpenChange={() => {}}>
          <ReadPlace id="b" />
        </BottomSheet>
      </Place.Provider>
    </>,
  );
}

let presentation: PresentationHostMock | undefined;
let tree: ReactTestRenderer | undefined;
afterEach(() => {
  act(() => tree?.unmount());
  tree = undefined;
  presentation?.restore();
  presentation = undefined;
});

function render(open: {a: boolean; b: boolean}) {
  act(() => {
    if (tree) {
      tree.update(app(open));
    } else {
      tree = renderer.create(app(open));
    }
  });
  act(() => jest.runAllTimers());
}

const texts = (id: string) =>
  tree!.root
    .findAll(node => node.props.testID === id && typeof node.type === 'string')
    .map(node => node.props.children);
const windows = () =>
  tree!.root.findAll(
    node =>
      node.props.testID === 'astryx-modal-window' &&
      typeof node.type === 'string',
  );

describe('drawn sheet windows', () => {
  it('sibling windows: two open sheets draw two windows, each at its own place (its providers)', () => {
    presentation = mockPresentationHost({kinds: [], siblingWindows: true});
    render({a: true, b: false});
    render({a: true, b: true});
    expect(windows()).toHaveLength(2);
    expect(texts('a-place')).toEqual(['branch-a']);
    expect(texts('b-place')).toEqual(['branch-b']);
    // Closing the lower one leaves the upper one's window in place.
    render({a: false, b: true});
    expect(windows()).toHaveLength(1);
    expect(texts('b-place')).toEqual(['branch-b']);
  });

  it('sibling windows: a window the system took away closes its sheet through the owner (even a required sheet)', () => {
    presentation = mockPresentationHost({kinds: [], siblingWindows: true});
    onOpenChangeA.mockClear();
    render({a: true, b: false});
    expect(texts('a-place')).toEqual(['branch-a']);
    act(() => presentation!.systemDismissWindow());
    expect(onOpenChangeA.mock.calls).toEqual([[false]]);
    render({a: false, b: false});
    expect(texts('a-place')).toEqual([]);
    expect(windows()).toHaveLength(0);
  });

  it('sibling windows: no open sheet leaves the accessibility tree (each window is its own; VoiceOver follows the top one)', () => {
    presentation = mockPresentationHost({kinds: [], siblingWindows: true});
    render({a: true, b: false});
    render({a: true, b: true});
    const hidden = (id: string) =>
      tree!.root
        .findAll(
          node => node.props.testID === id && typeof node.type === 'string',
        )
        .map(node => node.props.accessibilityElementsHidden === true);
    expect([...hidden('a'), ...hidden('b')]).toEqual([false, false]);
  });

  it('one shared window (no sibling windows): the second sheet renders at the first sheet\u2019s place', () => {
    render({a: true, b: false});
    render({a: true, b: true});
    expect(windows()).toHaveLength(0);
    expect(texts('a-place')).toEqual(['branch-a']);
    // The known gap the sibling windows close: the shared window draws B under A's providers.
    expect(texts('b-place')).toEqual(['branch-a']);
  });
});
