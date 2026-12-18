// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Toast at large text sizes, on a 402 pt window (an iPhone 17 Pro in portrait). Jest has no layout engine, so the
 * frames here come from the styles the tree sets: the region's frame from its edge offset, width and maximum width;
 * the card's inner box from its padding (and the native drag view's padding); the body's smallest frame from its
 * minimum width at the inner box's start. These are the frames Yoga gives those styles in a left-to-right layout. They
 * are not device frames.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {createRecordingGestures} from '../../test/nativeGestures';
import {restoreCapabilityPackages} from '../../test/platformPackages';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {findByTestID, queryByTestID} from '../../test/tree';
import {Button} from '../Button/Button';
import {LayerProvider} from '../Layer/LayerProvider';
import type {LayerToastConfig} from '../Layer/LayerProvider.contract';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Toast} from './Toast';

const WINDOW = {width: 402, height: 874};
/** iOS's largest accessibility text size (AX5) as React Native reports it. */
const LARGEST = 3.571;
const mockWindow = {fontScale: 1};
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({
    width: 402,
    height: 874,
    scale: 3,
    fontScale: mockWindow.fontScale,
  }),
}));

const space = neutralTheme.light.space;
const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  restoreCapabilityPackages();
  mockWindow.fontScale = 1;
});

function mount(fontScale: number, toast?: LayerToastConfig) {
  mockWindow.fontScale = fontScale;
  const tree = renderWithTheme(
    <LayerProvider {...(toast ? {toast} : null)}>
      <Toast
        id="t"
        body="Your post is shared with everyone who follows you"
        isAutoHide={false}
        endContent={
          <Button
            label="View"
            variant="secondary"
            size="sm"
            onClick={() => undefined}
          />
        }
        onDismiss={() => undefined}
      />
    </LayerProvider>,
    {textScale: fontScale},
  );
  mounted.push(tree);
  return tree;
}

const num = (value: unknown) => (typeof value === 'number' ? value : 0);
const region = (tree: ReactTestRenderer) =>
  findByTestID(tree.root, 'astryx-toast-region');
const body = (tree: ReactTestRenderer) =>
  findByTestID(tree.root, 't').findAll(
    node =>
      typeof node.type === 'string' && flattenedStyle(node).flexBasis === 0,
  )[0]!;

/** The region's frame in the window (x from its start or end offset; width capped by its maximum width). */
function regionFrame(node: ReactTestInstance): {x: number; width: number} {
  const style = flattenedStyle(node);
  const width = Math.min(
    num(style.width),
    style.maxWidth === undefined ? Infinity : num(style.maxWidth),
  );
  const x =
    style.start !== undefined
      ? num(style.start)
      : WINDOW.width - num(style.end) - width;
  return {x, width};
}

/** The card's horizontal padding on one side: its own, plus the native drag view's when the face sits in one. */
function cardPadding(tree: ReactTestRenderer): number {
  const card = findByTestID(tree.root, 't');
  const drag = queryByTestID(tree.root, 't-drag');
  return (
    num(flattenedStyle(card).padding) +
    (drag ? num(flattenedStyle(drag).padding) : 0)
  );
}

/** The body's smallest frame: its minimum width from the start of the card's inner box. */
function bodyFrame(tree: ReactTestRenderer): {x: number; right: number} {
  const frame = regionFrame(region(tree));
  const x = frame.x + cardPadding(tree);
  return {x, right: x + num(flattenedStyle(body(tree)).minWidth)};
}

describe('Toast at large text sizes', () => {
  it('at the largest text size the card body stays within the screen width and inside the card', () => {
    const tree = mount(LARGEST);
    const frame = regionFrame(region(tree));
    const inner = frame.width - 2 * cardPadding(tree);
    const words = bodyFrame(tree);
    expect(words.x).toBeGreaterThanOrEqual(0);
    expect(words.right).toBeLessThanOrEqual(WINDOW.width);
    expect(words.right).toBeLessThanOrEqual(frame.x + frame.width);
    expect(num(flattenedStyle(body(tree)).minWidth)).toBeLessThanOrEqual(inner);
  });

  it('when the scaled content needs more than the widest toast, the region takes the full safe width between the gutters', () => {
    const tree = mount(LARGEST);
    expect(regionFrame(region(tree))).toEqual({
      x: space.s4,
      width: WINDOW.width - 2 * space.s4,
    });
    const centred = mount(LARGEST, {position: 'bottom'});
    expect(regionFrame(region(centred))).toEqual({
      x: space.s4,
      width: WINDOW.width - 2 * space.s4,
    });
  });

  it('the words keep their scaled minimum width when it fits: a text size where it fits the full width', () => {
    // 2.8 × 96 = 268.8 dp of words: over the widest toast's inner box (288 − 32), inside the full width's (370 − 32).
    const tree = mount(2.8);
    expect(regionFrame(region(tree)).width).toBe(WINDOW.width - 2 * space.s4);
    expect(flattenedStyle(body(tree)).minWidth).toBe(268.8);
    expect(bodyFrame(tree).right).toBeLessThanOrEqual(
      WINDOW.width - 2 * space.s4,
    );
  });

  it('on the native drag view too, the body stays within the screen width at the largest text size', () => {
    createRecordingGestures();
    const tree = mount(LARGEST);
    expect(queryByTestID(tree.root, 't-drag')).not.toBeNull();
    const words = bodyFrame(tree);
    expect(words.x).toBeGreaterThanOrEqual(0);
    expect(words.right).toBeLessThanOrEqual(WINDOW.width);
  });

  it('at the default text size the region and the body are unchanged: 288 dp at the end edge, words at least 96 dp', () => {
    const tree = mount(1);
    expect(flattenedStyle(region(tree))).toEqual({
      position: 'absolute',
      gap: space.s2,
      pointerEvents: 'box-none',
      bottom: space.s4,
      end: space.s4,
      width: WINDOW.width - 2 * space.s4,
      maxWidth: space.s12 * 6,
    });
    expect(regionFrame(region(tree))).toEqual({x: 98, width: 288});
    expect(flattenedStyle(body(tree))).toEqual({
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 0,
      minWidth: space.s12 * 2,
    });
    expect(bodyFrame(tree)).toEqual({x: 114, right: 210});
    const centred = mount(1, {position: 'bottom'});
    expect(flattenedStyle(region(centred))).toEqual({
      position: 'absolute',
      gap: space.s2,
      pointerEvents: 'box-none',
      bottom: space.s4,
      start: space.s4 + (WINDOW.width - 2 * space.s4 - space.s12 * 6) / 2,
      width: space.s12 * 6,
      maxWidth: space.s12 * 6,
    });
  });
});
