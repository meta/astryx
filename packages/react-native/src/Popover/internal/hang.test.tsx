// Copyright (c) Meta Platforms, Inc. and affiliates.

// A pull-down hangs from its trigger (./hang): its width is capped to the room on the side it hangs to, and it hangs to
// the other side when the requested one is too narrow, so at accessibility text sizes (rows wider than the screen) a
// DropdownMenu or MoreMenu near either screen edge or the centre stays a pull-down from the trigger. Render-model facts:
// the layer frame and the surface's natural size are driven by hand (a natural width far past the screen stands for
// rows at AX1–AX5).
import React from 'react';
import {StyleSheet, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {themedElement} from '../../../test/render';
import {LayerFrameContext} from '../../Layer/internal/context';
import {FloatingSurface} from './anchored';
import {hangFromAnchor, hangRoom} from './hang';

const BOUNDS = {x: 0, y: 0, width: 402, height: 874};
const MARGIN = 8;
const EDGES = {
  leading: {x: 16, y: 120, width: 80, height: 44},
  centre: {x: 161, y: 120, width: 80, height: 44},
  trailing: {x: 306, y: 120, width: 80, height: 44},
} as const;

describe('hangFromAnchor', () => {
  it('the room on each side: a start-aligned panel runs from the trigger’s start to the far edge; an end-aligned one from the near edge to the trigger’s end', () => {
    expect(
      hangRoom({
        anchor: EDGES.leading,
        bounds: BOUNDS,
        margin: MARGIN,
        alignment: 'start',
        isRTL: false,
      }),
    ).toBe(402 - 8 - 16);
    expect(
      hangRoom({
        anchor: EDGES.trailing,
        bounds: BOUNDS,
        margin: MARGIN,
        alignment: 'end',
        isRTL: false,
      }),
    ).toBe(306 + 80 - 8);
    expect(
      hangRoom({
        anchor: EDGES.centre,
        bounds: BOUNDS,
        margin: MARGIN,
        alignment: 'center',
        isRTL: false,
      }),
    ).toBe(2 * Math.min(201 - 8, 402 - 8 - 201));
    // Right-to-left: start is the trigger's right edge.
    expect(
      hangRoom({
        anchor: EDGES.trailing,
        bounds: BOUNDS,
        margin: MARGIN,
        alignment: 'start',
        isRTL: true,
      }),
    ).toBe(306 + 80 - 8);
  });

  it('a trigger at the trailing edge asked to hang from its start hangs toward the leading side instead (the start side has under the menu’s minimum)', () => {
    const hang = hangFromAnchor({
      anchor: EDGES.trailing,
      bounds: BOUNDS,
      margin: MARGIN,
      alignment: 'start',
      isRTL: false,
      minWidth: 250,
    });
    expect(hang.alignment).toBe('end');
    expect(hang.maxWidth).toBe(306 + 80 - 8);
  });

  it('a side with enough room keeps the requested alignment; the width never passes the bounds less the margins', () => {
    for (const [edge, anchor] of Object.entries(EDGES)) {
      for (const alignment of ['start', 'end', 'center'] as const) {
        const hang = hangFromAnchor({
          anchor,
          bounds: BOUNDS,
          margin: MARGIN,
          alignment,
          isRTL: false,
          minWidth: 250,
        });
        expect([edge, alignment, hang.maxWidth <= 402 - 16]).toEqual([
          edge,
          alignment,
          true,
        ]);
        if (
          hangRoom({
            anchor,
            bounds: BOUNDS,
            margin: MARGIN,
            alignment,
            isRTL: false,
          }) >= 250
        ) {
          expect(hang.alignment).toBe(alignment);
        }
      }
    }
  });
});

function placed(
  anchor: {x: number; y: number; width: number; height: number},
  alignment: 'start' | 'end' | 'center',
  hangs: boolean,
) {
  const frame = {window: BOUNDS, safe: BOUNDS};
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      themedElement(
        <LayerFrameContext.Provider value={frame}>
          <FloatingSurface
            anchor={anchor}
            inLayer
            placement="below"
            alignment={alignment}
            padding={0}
            testID="surface"
            a11y={{}}
            onTouchStart={() => undefined}
            {...(hangs ? {hangsFromAnchor: {minWidth: 250}} : null)}>
            <Text>Rows</Text>
          </FloatingSurface>
        </LayerFrameContext.Provider>,
        {textScale: 3.1},
      ),
    );
  });
  const host = () =>
    tree.root.findAll(
      node => typeof node.type === 'string' && node.props.testID === 'surface',
    )[0]!;
  // The panel lays out at its capped width (rows wrap): the surface reports the width the cap allowed.
  const cap = StyleSheet.flatten(host().props.style).maxWidth as number;
  act(() =>
    host().props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: cap, height: 300}},
    }),
  );
  const style = StyleSheet.flatten(host().props.style);
  act(() => tree.unmount());
  return {left: style.left as number, width: cap};
}

describe('FloatingSurface hanging from its anchor (a pull-down at AX sizes)', () => {
  it('at the leading, centre and trailing edges the panel touches the trigger’s edge on its side and stays on screen', () => {
    const leading = placed(EDGES.leading, 'start', true);
    expect(leading.left).toBe(EDGES.leading.x);
    expect(leading.left + leading.width).toBeLessThanOrEqual(402 - MARGIN);
    const trailing = placed(EDGES.trailing, 'end', true);
    expect(trailing.left + trailing.width).toBe(
      EDGES.trailing.x + EDGES.trailing.width,
    );
    expect(trailing.left).toBeGreaterThanOrEqual(MARGIN);
    const flipped = placed(EDGES.trailing, 'start', true);
    expect(flipped.left + flipped.width).toBe(
      EDGES.trailing.x + EDGES.trailing.width,
    );
    const centre = placed(EDGES.centre, 'center', true);
    expect(centre.left + centre.width / 2).toBeCloseTo(
      EDGES.centre.x + EDGES.centre.width / 2,
      5,
    );
  });

  it('without it (Popover, HoverCard) the surface may span the bounds and is clamped away from the trigger', () => {
    const plain = placed(EDGES.trailing, 'start', false);
    expect(plain.width).toBe(402 - 2 * MARGIN);
    expect(plain.left).toBe(MARGIN);
  });
});
