// Copyright (c) Meta Platforms, Inc. and affiliates.

// FloatingSurface's vertical fit in a layer when the surface fits on neither side of its anchor: a picker's list
// (`capsContent`) is capped to the roomier side and scrolls inside; any other surface (Popover, HoverCard, a menu) keeps
// its whole height, clamped inside the bounds as without the keyboard fit, because a cap would clip content that cannot
// scroll. Render-model facts (layout events are driven by hand).
import React from 'react';
import {StyleSheet, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {themedElement} from '../../../test/render';
import {LayerFrameContext} from '../../Layer/internal/context';
import {FloatingSurface} from './anchored';

const FRAME = {
  window: {x: 0, y: 0, width: 400, height: 800},
  safe: {x: 0, y: 0, width: 400, height: 800},
};
// Mid-screen: under 400 dp of room on each side.
const ANCHOR = {x: 16, y: 380, width: 200, height: 40};

function surfaceStyle(capsContent: boolean, naturalHeight: number) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      themedElement(
        <LayerFrameContext.Provider value={FRAME}>
          <FloatingSurface
            anchor={ANCHOR}
            inLayer
            placement="below"
            alignment="start"
            padding={8}
            testID="surface"
            capsContent={capsContent}
            a11y={{}}
            onTouchStart={() => undefined}>
            <Text>Content</Text>
          </FloatingSurface>
        </LayerFrameContext.Provider>,
      ),
    );
  });
  const host = () =>
    tree.root.findAll(
      node => typeof node.type === 'string' && node.props.testID === 'surface',
    )[0]!;
  act(() =>
    host().props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 200, height: naturalHeight}},
    }),
  );
  const style = StyleSheet.flatten(host().props.style);
  act(() => tree.unmount());
  return style;
}

describe('FloatingSurface fit on neither side', () => {
  it('caps a picker list (capsContent) to the roomier side, below the anchor', () => {
    const style = surfaceStyle(true, 500);
    expect(style.maxHeight).toBeGreaterThan(0);
    expect(style.maxHeight).toBeLessThan(500);
    expect(style.top).toBeGreaterThanOrEqual(ANCHOR.y + ANCHOR.height);
  });

  it('keeps any other surface whole, clamped inside the bounds (no clip of content that cannot scroll)', () => {
    const style = surfaceStyle(false, 500);
    expect(style.maxHeight).toBeUndefined();
    expect(style.top).toBeGreaterThanOrEqual(0);
    expect((style.top as number) + 500).toBeLessThanOrEqual(800);
  });

  it('places both the same way when the surface fits on a side', () => {
    const capped = surfaceStyle(true, 200);
    const plain = surfaceStyle(false, 200);
    expect([capped.top, capped.maxHeight]).toEqual([plain.top, undefined]);
  });
});

// The Typeahead case (iOS, keyboard up): a picker's list capped above its field shrinks as the search narrows. Under
// React Native's layout errata the capped box can keep the cap's height after its content shrank, so the natural height
// comes from the content wrapper; the panel is then fitted again at its size (below, where it now fits). Numbers from
// a device capture: field 62,424.3 278×32, layer bounds from the bars' bottom (168) to the keyboard's top (583).
describe('FloatingSurface refit when a capped list shrinks (capsContent)', () => {
  const WINDOW = {x: 0, y: 0, width: 402, height: 874};
  const KEYBOARD_FRAME = {
    window: WINDOW,
    safe: {x: 0, y: 168, width: 402, height: 583 - 168},
  };
  const FIELD = {x: 62, y: 424.3, width: 278, height: 32};

  function open() {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        themedElement(
          <LayerFrameContext.Provider value={KEYBOARD_FRAME}>
            <FloatingSurface
              anchor={FIELD}
              inLayer
              placement="below"
              alignment="start"
              padding={0}
              testID="panel"
              capsContent
              a11y={{}}
              onTouchStart={() => undefined}>
              <Text>Results</Text>
            </FloatingSurface>
          </LayerFrameContext.Provider>,
        ),
      );
    });
    const find = (id: string) =>
      tree.root.findAll(
        node => typeof node.type === 'string' && node.props.testID === id,
      )[0]!;
    const layout = (id: string, height: number) =>
      act(() =>
        find(id).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 296, height}},
        }),
      );
    return {
      /** One layout pass: the content wrapper, then the box (the box may report a different height: the errata). */
      pass: (content: number, box: number = content) => {
        layout('panel-content', content);
        layout('panel', box);
      },
      style: () => StyleSheet.flatten(find('panel').props.style),
      close: () => act(() => tree.unmount()),
    };
  }

  it('flips below the field when the list shrinks to fit there, even while the capped box still measures the cap', () => {
    const panel = open();
    panel.pass(500);
    const capped = panel.style();
    expect(capped.maxHeight).toBeGreaterThan(200);
    // Capped above: held by its bottom edge one gap above the field.
    expect(capped.top).toBeUndefined();
    expect(capped.bottom).toBeGreaterThan(874 - FIELD.y);
    // "ad": one result (101) — the content shrinks, the box stays at the cap.
    panel.pass(101, capped.maxHeight as number);
    const shrunk = panel.style();
    expect(shrunk.maxHeight).toBeUndefined();
    expect(shrunk.top).toBeGreaterThanOrEqual(FIELD.y + FIELD.height);
    expect(shrunk.bottom).toBeUndefined();
    panel.close();
  });

  it('settles: alternate layouts at the new size never move it back above (no oscillation)', () => {
    const panel = open();
    panel.pass(500);
    const cap = panel.style().maxHeight as number;
    panel.pass(101, cap);
    const settled = panel.style();
    for (let i = 0; i < 4; i += 1) {
      panel.pass(101);
      expect(panel.style()).toEqual(settled);
      panel.pass(101, cap);
      expect(panel.style()).toEqual(settled);
    }
    panel.close();
  });

  it('a list that shrinks but still fits only above stays above, attached to the field by its bottom edge', () => {
    const panel = open();
    panel.pass(500);
    const capped = panel.style();
    panel.pass(180, capped.maxHeight as number);
    const above = panel.style();
    expect(above.maxHeight).toBeUndefined();
    expect(above.top).toBeUndefined();
    expect(above.bottom).toBe(capped.bottom);
    panel.close();
  });

  it('a list still taller than both rooms stays capped above (no flip while it shrinks)', () => {
    const panel = open();
    panel.pass(500);
    const capped = panel.style();
    panel.pass(capped.maxHeight as number);
    expect(panel.style()).toEqual(capped);
    panel.close();
  });

  it('grows back to capped above when the list grows again', () => {
    const panel = open();
    panel.pass(500);
    const capped = panel.style();
    panel.pass(101, capped.maxHeight as number);
    panel.pass(500, 500);
    expect(panel.style()).toEqual(capped);
    panel.close();
  });
});
