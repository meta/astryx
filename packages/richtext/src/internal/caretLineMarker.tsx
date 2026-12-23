// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file caretLineMarker.tsx
 * @input A Lexical editor, a measure function, and a layer's anchor ref
 * @output Exports CaretLineMarker, useCaretLineMarker, placeMarker and
 *   MarkerBox: the one-pixel anchor at the caret's or selection's line
 * @position Internal to RichText. RichText's anchored layers follow this
 *   marker through CSS anchor positioning. The marker sits in the positioned
 *   element around the editable text. Its ref attaches the shared reposition
 *   scheduler, so it moves only after an editor update or a resize, never on
 *   scroll. Script moves only the marker, never the layer.
 */

import * as stylex from '@stylexjs/stylex';
import {useCallback, type Ref, type RefCallback} from 'react';
import type {LexicalEditor} from 'lexical';
import {registerEditorReposition} from '../editorReposition';

/** A line box to anchor to, in viewport coordinates. */
export interface MarkerBox {
  readonly top: number;
  readonly bottom: number;
  /** The marker's inline position: the line's start edge, or a caret. */
  readonly left: number;
}

const styles = stylex.create({
  // A one-pixel box. It has a box because WebKit counts an empty anchor box
  // as clipped, and a layer's `position-visibility: anchors-visible` then
  // hides the layer.
  marker: {
    position: 'absolute',
    width: '1px',
    pointerEvents: 'none',
  },
});

/**
 * Writes the marker's box in the element that positions it: one pixel wide
 * at `box.left`, from `box.top` to `box.bottom`.
 */
export function placeMarker(marker: HTMLElement, box: MarkerBox): void {
  const container = marker.parentElement;
  if (container == null) {
    return;
  }
  const frame = container.getBoundingClientRect();
  const originTop = frame.top + container.clientTop - container.scrollTop;
  const originLeft = frame.left + container.clientLeft - container.scrollLeft;
  marker.style.top = `${box.top - originTop}px`;
  marker.style.left = `${box.left - originLeft}px`;
  marker.style.height = `${Math.max(box.bottom - box.top, 1)}px`;
}

/**
 * A ref callback for the marker. As the marker mounts, it places the marker
 * and anchors the layer to it, and attaches the shared reposition scheduler,
 * which places it again after each editor update or resize. As the marker
 * unmounts, it detaches both.
 *
 * When `measure` returns an element instead of a box, the layer anchors to
 * that element itself: a link in a scroller inside the editable text. The
 * browser then follows the scroller, and the layer's default
 * `position-visibility: anchors-visible` hides it while the link is
 * scrolled out of view.
 *
 * Pass a stable `measure` and `anchorTo`: a new one attaches the marker again.
 */
export function useCaretLineMarker(
  editor: LexicalEditor,
  measure: () => MarkerBox | HTMLElement | null,
  anchorTo: (element: HTMLElement | null) => void,
): RefCallback<HTMLSpanElement> {
  return useCallback(
    (marker: HTMLSpanElement | null) => {
      if (marker == null) {
        return;
      }
      let anchor: HTMLElement | null = null;
      const anchorAt = (element: HTMLElement) => {
        if (anchor !== element) {
          anchor = element;
          anchorTo(element);
        }
      };
      const place = () => {
        const measured = measure();
        if (measured instanceof HTMLElement) {
          anchorAt(measured);
        } else if (measured != null) {
          placeMarker(marker, measured);
          anchorAt(marker);
        }
      };
      place();
      if (anchor == null) {
        anchorAt(marker);
      }
      const reposition = registerEditorReposition(editor, place);
      return () => {
        reposition.unregister();
        anchorTo(null);
      };
    },
    [editor, measure, anchorTo],
  );
}

/** The marker element. Render it inside the positioned element. */
export function CaretLineMarker({
  markerRef,
}: {
  readonly markerRef: Ref<HTMLSpanElement>;
}) {
  return <span ref={markerRef} aria-hidden {...stylex.props(styles.marker)} />;
}
