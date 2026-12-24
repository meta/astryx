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
    // A pushed-off header (below the furthest edge) that stops holding one: the edge stays, its own row needs a notice.
    const c = {};
    cover.publish(c, 100);
    expect(cover.holds(c)).toBe(true);
    cover.publish(c, null);
    expect(cover.holds(c)).toBe(false);
    cover.publish(a, null);
    expect(cover.pinned()).toBeNull();
    expect(seen).toEqual([300, 500, 300, 300, 300, null]);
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
    expect(hidden(cellHost(tree, 'row'))).toBe(false);
  });

  it("the pinned header's own row is never hidden, a header it pushed off is, a header below it is not, and outside a stack screen nothing is", () => {
    const cover = createStickyCover();
    const pinned = {};
    const pushedOff = {};
    const below = {};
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
          <StickyHeaderRowContext.Provider value={below}>
            <ScreenCell style={{}}>
              <Text>later section</Text>
            </ScreenCell>
          </StickyHeaderRowContext.Provider>
        </StickyCoverContext.Provider>
        <ScreenCell style={{}}>
          <Text>plain</Text>
        </ScreenCell>
      </>,
    );
    // A sticky cell lies inside its header: React Native reports it at the header's top (0), whatever its list position.
    for (const label of [
      'earlier section',
      'section',
      'later section',
      'plain',
    ]) {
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
    // Below the pin line: it publishes no edge, so it stays although its cell reports y 0.
    expect(hidden(cellHost(tree, 'later section'))).toBe(false);
    expect(hidden(cellHost(tree, 'plain'))).toBe(false);
    // The pushed-off header scrolls back below the pinned one: it publishes no edge and comes back.
    act(() => cover.publish(pushedOff, null));
    expect(hidden(cellHost(tree, 'earlier section'))).toBe(false);
  });
});

describe('ScreenCell on Android: the native row takes the cover', () => {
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
  const nativeRow = (tree: ReactTestRenderer, label = 'row') =>
    tree.root.find(
      n =>
        (n.type as unknown) === 'AstryxCoverRowView' &&
        n.findAll(c => c.props.children === label).length > 0,
    );

  it('gives the native row the edge only at rest: inside the row, past its bottom for a row covered in full, and −2 on an unfocused screen', () => {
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
    // Pinned, but the scroll moves: the native row covers nothing.
    expect(nativeRow(tree).props.coverBottom).toBe(-1);
    act(() => cover.setAtRest(true));
    expect(nativeRow(tree).props.coverBottom).toBe(280);
    // The native row hides itself: no accessibility props of the cell's own.
    expect(hidden(nativeRow(tree))).toBe(false);
    act(() => cover.setAtRest(false));
    expect(nativeRow(tree).props.coverBottom).toBe(-1);
    act(() => cover.setAtRest(true));
    act(() => cover.publish({}, 900));
    expect(nativeRow(tree).props.coverBottom).toBeGreaterThanOrEqual(572);
    expect(hidden(nativeRow(tree))).toBe(false);
    act(() => cover.setFocused(false));
    expect(nativeRow(tree).props.coverBottom).toBe(-2);
  });

  it('a header the pinned one pushed off is covered in full; the pinned one and a header below it are not', () => {
    const cover = createStickyCover();
    const pinned = {};
    const pushedOff = {};
    const below = {};
    const tree = mount(
      <StickyCoverContext.Provider value={cover}>
        {[
          ['earlier', pushedOff],
          ['current', pinned],
          ['later', below],
        ].map(([label, token]) => (
          <StickyHeaderRowContext.Provider
            key={label as string}
            value={token as object}>
            <ScreenCell style={{}}>
              <Text>{label as string}</Text>
            </ScreenCell>
          </StickyHeaderRowContext.Provider>
        ))}
      </StickyCoverContext.Provider>,
    );
    for (const label of ['earlier', 'current', 'later']) {
      act(() =>
        nativeRow(tree, label).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 40}},
        }),
      );
    }
    act(() => cover.setAtRest(true));
    act(() => cover.publish(pushedOff, 40));
    act(() => cover.publish(pinned, 1000));
    expect(nativeRow(tree, 'earlier').props.coverBottom).toBeGreaterThanOrEqual(
      40,
    );
    expect(nativeRow(tree, 'current').props.coverBottom).toBe(-1);
    expect(nativeRow(tree, 'later').props.coverBottom).toBe(-1);
  });
});
