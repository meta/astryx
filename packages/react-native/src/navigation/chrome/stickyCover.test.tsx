// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The cover a pinned sticky header puts over list rows, for assistive technology (chrome/stickyCover): the edge the
 * screen's headers publish and the rows that leave the accessibility order under it.
 */
import React from 'react';
import {Platform, Text} from 'react-native';
import {AstryxPlatform} from '../../../platform/src/platform';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {
  ScreenCell,
  StickyCoverContext,
  StickyHeaderRowContext,
  createStickyCover,
  crossingEdge,
  isCoveredRow,
} from './stickyCover';

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

const cellHost = (tree: ReactTestRenderer, label: string): ReactTestInstance =>
  tree.root.find(
    n =>
      (n.type as unknown) === 'View' &&
      n.findAll(t => t.props.children === label).length > 0 &&
      typeof n.props.onLayout === 'function',
  );
const hidden = (node: ReactTestInstance) =>
  node.props.importantForAccessibility === 'no-hide-descendants' &&
  node.props.accessibilityElementsHidden === true;

describe('isCoveredRow (pure)', () => {
  it('a row is covered only when it ends at or above the pinned edge; a partly covered row and an unpinned header cover nothing', () => {
    expect(isCoveredRow(0, 100, 100)).toBe(true);
    expect(isCoveredRow(0, 100, 99)).toBe(false);
    expect(isCoveredRow(0, 100, null)).toBe(false);
    expect(isCoveredRow(50, 0, 100)).toBe(false);
  });

  it('the edge crosses a row when the row starts above it and ends below it: the edge in the row', () => {
    expect(crossingEdge(0, 572, 280)).toBe(280);
    expect(crossingEdge(200, 400, 280)).toBe(80);
    expect(crossingEdge(280, 400, 280)).toBe(-1); // starts at the edge: in view
    expect(crossingEdge(0, 280, 280)).toBe(-1); // ends at the edge: covered whole
    expect(crossingEdge(0, 572, null)).toBe(-1);
  });
});

describe('createStickyCover', () => {
  it('holds the edge furthest down among pinned headers and its header, and drops a header that unpins', () => {
    const cover = createStickyCover();
    const seen: Array<number | null> = [];
    const off = cover.subscribe(() => seen.push(cover.bottom()));
    const a = {};
    const b = {};
    cover.publish(a, 300);
    expect(cover.pinned()).toBe(a);
    cover.publish(b, 500);
    expect(cover.pinned()).toBe(b);
    cover.publish(b, 500); // unchanged: no notice
    cover.publish(b, null);
    expect(cover.pinned()).toBe(a);
    cover.publish(a, null);
    expect(cover.pinned()).toBeNull();
    expect(seen).toEqual([300, 500, 300, null]);
    off();
  });

  it('keeps whether the scroll rests, with one notice per change', () => {
    const cover = createStickyCover();
    const seen: boolean[] = [];
    const off = cover.subscribe(() => seen.push(cover.atRest()));
    cover.setAtRest(true);
    cover.setAtRest(true);
    cover.setAtRest(false);
    expect(seen).toEqual([true, false]);
    off();
  });
});

describe('ScreenCell', () => {
  it('leaves the order while a pinned header covers the whole row, comes back when it unpins, and passes the layout on', () => {
    const cover = createStickyCover();
    const onLayout = jest.fn();
    const tree = mount(
      <StickyCoverContext.Provider value={cover}>
        <ScreenCell style={{}} onLayout={onLayout}>
          <Text>row</Text>
        </ScreenCell>
      </StickyCoverContext.Provider>,
    );
    act(() =>
      cellHost(tree, 'row').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 100, width: 390, height: 80}},
      }),
    );
    expect(onLayout).toHaveBeenCalledTimes(1);
    expect(hidden(cellHost(tree, 'row'))).toBe(false);
    act(() => cover.publish({}, 179)); // covers part of it
    expect(hidden(cellHost(tree, 'row'))).toBe(false);
    const header = {};
    act(() => cover.publish(header, 180));
    expect(hidden(cellHost(tree, 'row'))).toBe(true);
    act(() => cover.publish(header, null));
  });

  it("the pinned header's own row is never hidden, a header it pushed off is, and outside a stack screen nothing is", () => {
    const cover = createStickyCover();
    const pinned = {};
    const pushedOff = {};
    const tree = mount(
      <>
        <StickyCoverContext.Provider value={cover}>
          <StickyHeaderRowContext.Provider value={pushedOff}>
            <ScreenCell style={{}}>
              <Text>earlier section</Text>
            </ScreenCell>
          </StickyHeaderRowContext.Provider>
          <StickyHeaderRowContext.Provider value={pinned}>
            <ScreenCell style={{}}>
              <Text>section</Text>
            </ScreenCell>
          </StickyHeaderRowContext.Provider>
        </StickyCoverContext.Provider>
        <ScreenCell style={{}}>
          <Text>plain</Text>
        </ScreenCell>
      </>,
    );
    for (const label of ['earlier section', 'section', 'plain']) {
      act(() =>
        cellHost(tree, label).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 40}},
        }),
      );
    }
    act(() => cover.publish(pushedOff, 40));
    act(() => cover.publish(pinned, 1000));
    expect(hidden(cellHost(tree, 'section'))).toBe(false);
    expect(hidden(cellHost(tree, 'earlier section'))).toBe(true);
    expect(hidden(cellHost(tree, 'plain'))).toBe(false);
  });
});

describe('ScreenCell on Android: the row the edge crosses', () => {
  let os: typeof Platform.OS;
  beforeEach(() => {
    os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    jest
      .spyOn(AstryxPlatform, 'isRegistered')
      .mockImplementation(name => name === 'AstryxCoverRowView');
  });
  afterEach(() => {
    jest.restoreAllMocks();
    Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  });
  const nativeRow = (tree: ReactTestRenderer) =>
    tree.root.find(n => (n.type as unknown) === 'AstryxCoverRowView');

  it('gives the native row the edge in its own coordinates only while the scroll rests; the first move takes it back', () => {
    const cover = createStickyCover();
    const tree = mount(
      <StickyCoverContext.Provider value={cover}>
        <ScreenCell style={{}}>
          <Text>row</Text>
        </ScreenCell>
      </StickyCoverContext.Provider>,
    );
    act(() =>
      nativeRow(tree).props.onLayout({
        nativeEvent: {layout: {x: 0, y: 200, width: 390, height: 572}},
      }),
    );
    expect(nativeRow(tree).props.coverBottom).toBe(-1);
    act(() => cover.publish({}, 480));
    // Pinned, but the scroll moves: nothing inside the row is covered.
    expect(nativeRow(tree).props.coverBottom).toBe(-1);
    act(() => cover.setAtRest(true));
    expect(nativeRow(tree).props.coverBottom).toBe(280);
    expect(hidden(nativeRow(tree))).toBe(false);
    act(() => cover.setAtRest(false));
    expect(nativeRow(tree).props.coverBottom).toBe(-1);
    // A row the edge covers whole is hidden whole, and the native row covers nothing inside it.
    act(() => cover.setAtRest(true));
    act(() => cover.publish({}, 900));
    expect(hidden(nativeRow(tree))).toBe(true);
    expect(nativeRow(tree).props.coverBottom).toBe(-1);
  });
});
