// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Zero-size recovery for the docsite's example and showcase frames.
 * @input A frame element whose first element child is the preview's box, the
 *   frame's current loaded preview (null while none is loaded), and its layout.
 * @output Whether the frame recovers its preview: true once the preview's box
 *   has zero width and some height while the frame itself has width.
 * @position Used by ExampleBlock's live preview and ShowcasePreview's stage.
 *
 * Widths are read as the inline size, so recovery covers horizontal writing
 * modes, left-to-right and right-to-left.
 */

import {useCallback, useState} from 'react';
import {observeResize} from '@astryxdesign/core/utils';

interface Recovery {
  preview: unknown;
  layout: unknown;
}

function isCollapsed(frame: Element, box: Element): boolean {
  const frameBox = frame.getBoundingClientRect();
  const previewBox = box.getBoundingClientRect();
  return frameBox.width > 0 && previewBox.width === 0 && previewBox.height > 0;
}

/**
 * Watches a frame while it shows `preview` in `layout`. The frame's first
 * element child is the preview's box. When that box has zero width and some
 * height in a frame that has width, `recovered` turns true and the frame
 * offers the preview its width.
 *
 * A recovered preview stays recovered while the same frame node shows the
 * same preview in the same layout. A new preview, a new layout, a new frame
 * node, or a detached frame starts unrecovered. Pass `null` as `preview` while
 * no preview is loaded for the frame's current item, so a loading or obsolete
 * result never recovers.
 */
export function useZeroSizeRecovery(
  preview: unknown,
  layout: unknown = null,
): {
  frameRef: (frame: HTMLElement | null) => (() => void) | undefined;
  recovered: boolean;
} {
  const [recovery, setRecovery] = useState<Recovery | null>(null);
  const recovered =
    preview != null &&
    recovery != null &&
    recovery.preview === preview &&
    recovery.layout === layout;

  const frameRef = useCallback(
    (frame: HTMLElement | null) => {
      if (frame == null || preview == null) {
        return undefined;
      }
      if (recovered) {
        // React runs this cleanup only when the frame node detaches or the
        // preview or layout changes. Each of those starts again.
        return () => setRecovery(null);
      }
      // Syncs with the browser's layout through Core's shared observer: the
      // frame and the preview's box report their sizes until cleanup.
      // A delivery already in progress can still call `check` after its
      // registration ends, so `active` stops it there.
      let active = true;
      let observedBox: Element | null = null;
      let stopObservingBox: (() => void) | null = null;
      const check = () => {
        if (!active) {
          return;
        }
        const box = frame.firstElementChild;
        if (box !== observedBox) {
          stopObservingBox?.();
          stopObservingBox = null;
          // Set first: registering calls `check` again at once.
          observedBox = box;
          if (box != null) {
            stopObservingBox = observeResize(box, check);
          }
        }
        if (box == null || !isCollapsed(frame, box)) {
          return;
        }
        // Recovery changes this ref, so React runs the cleanup below and the
        // filled size is never observed.
        setRecovery({preview, layout});
      };
      const stopObservingFrame = observeResize(frame, check);
      return () => {
        active = false;
        stopObservingFrame();
        stopObservingBox?.();
      };
    },
    [preview, layout, recovered],
  );

  return {frameRef, recovered};
}
