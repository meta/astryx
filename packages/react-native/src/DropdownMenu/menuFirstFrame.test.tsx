// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A drawn menu in a layer holds its first frame transparent until the panel and its rows have both laid out (its rows'
 * room is provisional before that), then shows; a new opening holds again until it has measured.
 */
import React from 'react';
import {StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {useMenuLook} from '../../test/platform';
import {renderWithTheme} from '../../test/render';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {LayerProvider} from '../Layer/LayerProvider';
import {DropdownMenu} from './DropdownMenu';
import {MENU_HOLD_MAX_MS} from './internal/MenuSurface';
import {FloatingSurface} from '../Popover/internal/anchored';

jest.mock('../internal/nativeDriver', () => ({
  ...jest.requireActual('../internal/nativeDriver'),
  USE_NATIVE_DRIVER: false,
}));

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;
const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

const ITEMS = [
  {label: 'Rename'},
  {label: 'Duplicate'},
  {label: 'Move to folder'},
  {label: 'Delete'},
];

function open(tree: ReactTestRenderer): void {
  const anchor = findByTestID(tree.root, 'm-anchor');
  const owner = anchor.instance ? anchor : anchor.parent;
  (owner?.instance as {measureInWindow: Measure}).measureInWindow = callback =>
    callback(40, 300, 120, 44);
  press(findByTestID(tree.root, 'm'));
  // The surface measures itself before it is placed (until then it is the invisible measuring state).
  const surface = tree.root.findAll(
    node =>
      node.props.testID === 'm-menu-surface' &&
      typeof node.props.onLayout === 'function',
  )[0];
  if (surface) {
    act(() =>
      surface.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 250, height: 200}},
      }),
    );
  }
}
/**
 * Whether the placed surface is held (the HELD style: opacity 0 and no touches). Read from `pointerEvents`, which only
 * the hold sets: the appear motion's own opacity also starts at 0 in a test, so opacity alone cannot tell them apart.
 */
const isHeld = (tree: ReactTestRenderer) => {
  const surface = queryByTestID(tree.root, 'm-menu-surface');
  const style = surface ? StyleSheet.flatten(surface.props.style) : undefined;
  return style?.pointerEvents === 'none' && style.opacity === 0;
};
function layOut(tree: ReactTestRenderer, panel: number, rows: number): void {
  const width = tree.root.findAll(
    node =>
      node.props.testID === 'm-menu-width' &&
      typeof node.props.onLayout === 'function',
  )[0] as ReactTestInstance;
  const scroll = tree.root.findAll(
    node =>
      node.props.testID === 'm-menu-scroll' &&
      typeof node.props.onContentSizeChange === 'function',
  )[0] as ReactTestInstance;
  act(() =>
    width.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 250, height: panel}},
    }),
  );
  act(() => scroll.props.onContentSizeChange(250, rows));
}

describe('a drawn menu (iOS look) in a layer', () => {
  useMenuLook('ios');

  it('held transparent until the panel and its rows have laid out; then shown; held again on the next opening', () => {
    const tree = renderWithTheme(
      <LayerProvider id="layers">
        <DropdownMenu id="m" button={{label: 'Actions'}} items={ITEMS} />
      </LayerProvider>,
    );
    mounted.push(tree);
    open(tree);
    expect(isHeld(tree)).toBe(true);
    layOut(tree, 200, 176);
    expect(isHeld(tree)).toBe(false);
    // Close, open again: a new opening waits for its own layouts.
    press(findByTestID(tree.root, 'm'));
    open(tree);
    expect(isHeld(tree)).toBe(true);
  });

  it('bounded: a hold that never releases (the rows never report) shows the panel after MENU_HOLD_MAX_MS; held, it takes no touches', () => {
    jest.useFakeTimers();
    try {
      const tree = renderWithTheme(
        <LayerProvider id="layers">
          <DropdownMenu id="m" button={{label: 'Actions'}} items={ITEMS} />
        </LayerProvider>,
      );
      mounted.push(tree);
      open(tree);
      const held = queryByTestID(tree.root, 'm-menu-surface')!;
      expect(StyleSheet.flatten(held.props.style)).toMatchObject({
        opacity: 0,
        pointerEvents: 'none',
      });
      // Not hidden from screen readers (the open focus lands while held).
      expect(held.props.accessibilityElementsHidden).not.toBe(true);
      act(() => jest.advanceTimersByTime(MENU_HOLD_MAX_MS + 10));
      expect(isHeld(tree)).toBe(false);
    } finally {
      act(() => mounted.splice(0).forEach(tree => tree.unmount()));
      jest.useRealTimers();
    }
  });

  it('open focus reaches the first row while the menu is held (the held surface stays in the accessibility tree)', () => {
    jest.useFakeTimers();
    try {
      fakeAccessibilityInfo.reset();
      const tree = renderWithTheme(
        <LayerProvider id="layers">
          <DropdownMenu id="m" button={{label: 'Actions'}} items={ITEMS} />
        </LayerProvider>,
      );
      mounted.push(tree);
      open(tree);
      expect(isHeld(tree)).toBe(true);
      act(() => jest.advanceTimersByTime(1));
      const labels = fakeAccessibilityInfo.focused.map(
        node =>
          (node as {props?: {accessibilityLabel?: string}}).props
            ?.accessibilityLabel,
      );
      expect(labels).toContain('Rename');
      expect(isHeld(tree)).toBe(true);
    } finally {
      act(() => mounted.splice(0).forEach(tree => tree.unmount()));
      jest.useRealTimers();
    }
  });

  it('a layered menu caps its panel to the roomier side instead of being clamped over its trigger (capsContent)', () => {
    const tree = renderWithTheme(
      <LayerProvider id="layers">
        <DropdownMenu id="m" button={{label: 'Actions'}} items={ITEMS} />
      </LayerProvider>,
    );
    mounted.push(tree);
    open(tree);
    const surface = tree.root.findAll(
      node =>
        node.type === FloatingSurface && node.props.testID === 'm-menu-surface',
    )[0];
    expect(surface).toBeDefined();
    expect(surface!.props.capsContent).toBe(true);
  });

  it('a menu whose rows are not sized to the room (menuMaxHeight) is not capped: every row stays reachable', () => {
    const tree = renderWithTheme(
      <LayerProvider id="layers">
        <DropdownMenu
          id="m"
          button={{label: 'Actions'}}
          items={ITEMS}
          menuMaxHeight={2000}
        />
      </LayerProvider>,
    );
    mounted.push(tree);
    open(tree);
    const surface = tree.root.findAll(
      node =>
        node.type === FloatingSurface && node.props.testID === 'm-menu-surface',
    )[0];
    expect(surface).toBeDefined();
    expect(surface!.props.capsContent).toBe(false);
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === 'menuitem',
      ),
    ).toHaveLength(ITEMS.length);
  });
});
