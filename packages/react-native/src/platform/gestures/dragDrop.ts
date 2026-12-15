// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Native interaction primitives, stage 4: drag and drop (docs/architecture/drag-and-drop.md). The platform provides two
 * host views (`NativeDragItemView` / `NativeDropZoneView`, probed by `isNativeDragItemViewAvailable` and `isNativeDropZoneViewAvailable`; both or neither):
 * - a drag item: the platform's own lift (iOS UIDragInteraction's long press, lift preview and session; Android's
 *   startDragAndDrop), so the system arbitrates the drag with scroll views and with a
 *   context menu on the same item, plays its haptics, drags with a pointer on iPad and can carry text to other apps;
 * - a drop zone: the platform tracks a drag over it (iOS UIDropInteraction; Android's OnDragListener) and reports
 *   locations in the zone's own coordinates, and scrolls the enclosing scroll views at their edges (auto-scroll).
 * JavaScript keeps the meaning: which index a location inserts at, what a drop does. Without them (platform off, or a binary
 * without the views) the library's Draggable/DropZone draw the drag themselves (src/DragDrop/internal/jsDragDrop): a held press, a clone under the
 * finger in the layer, zones measured at the lift.
 *
 * The rules shared by the native views, the drawn drag and the library's lists are this file's pure functions
 * (insertionIndex, autoScrollStep). Lab code, not a stable API.
 *
 *   const dnd = useNativeDragDrop();   // null: draw it (platform off, Jest, a binary without the views)
 *   <dnd.DragItem itemId="card-7" itemType="card" onEnd={({operation, dropped}) => …}>{card}</dnd.DragItem>
 *   <dnd.DropZone acceptTypes={['card']} autoScrollEdge={48} onMove={at => …} onPerform={at => …}>{column}</dnd.DropZone>
 */
import type * as React from 'react';
import type {
  AccessibilityActionEvent,
  AccessibilityActionInfo,
  LayoutChangeEvent,
  StyleProp,
  ViewStyle,
} from 'react-native';
import {
  isNativeDragItemViewAvailable,
  isNativeDropZoneViewAvailable,
  NativeDragItemView,
  NativeDropZoneView,
} from '../../../platform/src/dragDrop/DragDrop';
import {probe, usePlatformEnabled} from '../capabilities/context';

/** What a drop did: `cancel` when the item was put down nowhere (or the lift was released without a drag). */
export type DragOperation = 'move' | 'copy' | 'cancel';
/** The operation a zone performs. */
export type DropOperation = 'move' | 'copy';

/** Where a drag is over a zone (dp, the zone's own top-left origin) and which item it carries. */
export interface DropLocation {
  readonly x: number;
  readonly y: number;
  /** The item's id; '' for a drop from another app (then `text` carries it). */
  readonly itemId: string;
  readonly itemType: string;
}

/** A performed drop: the location and the item, with its text (empty unless the item offered text). */
export interface DropPerform extends DropLocation {
  readonly text: string;
}

interface DragDropViewProps {
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
  readonly accessible?: boolean;
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  readonly accessibilityActions?: ReadonlyArray<AccessibilityActionInfo>;
  readonly onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
  readonly children?: React.ReactNode;
}

/** How a drag ended (the item's onEnd). */
export interface DragEnd {
  readonly operation: DragOperation;
  readonly dropped: boolean;
}

/**
 * The provided drag item. Its shape is the platform package's DragItemView (src/dragDrop), declared here because the
 * platform imports nothing from the library: the engine passes that view through unchanged.
 */
export interface NativeDragItemProps extends DragDropViewProps {
  readonly itemId: string;
  readonly itemType?: string;
  /** Plain text for other apps and text fields ('' : none). */
  readonly itemText?: string;
  readonly dragEnabled?: boolean;
  /** The drag may leave the app (needs itemText). */
  readonly crossApp?: boolean;
  /** The lift preview's corner radius (dp). */
  readonly previewCornerRadius?: number;
  readonly onLift?: (event: Readonly<Record<string, never>>) => void;
  readonly onStart?: (event: Readonly<Record<string, never>>) => void;
  readonly onEnd?: (event: DragEnd) => void;
}

/** The provided drop zone (the platform package's NativeDropZoneView). */
export interface NativeDropZoneProps extends DragDropViewProps {
  /** Item kinds taken; empty: every kind. */
  readonly acceptTypes?: readonly string[];
  readonly acceptsText?: boolean;
  readonly dropOperation?: DropOperation;
  readonly dropEnabled?: boolean;
  /** dp at the enclosing scroll views' visible edges where hovering scrolls them; 0: none. */
  readonly autoScrollEdge?: number;
  readonly onEnter?: (event: DropLocation) => void;
  readonly onMove?: (event: DropLocation) => void;
  readonly onLeave?: (event: {readonly itemId: string}) => void;
  readonly onPerform?: (event: DropPerform) => void;
}

/** The platform's two views (both or neither). */
export interface NativeDragDrop {
  readonly DragItem: React.ComponentType<NativeDragItemProps>;
  readonly DropZone: React.ComponentType<NativeDropZoneProps>;
}

const NATIVE: NativeDragDrop = {
  DragItem: NativeDragItemView as unknown as NativeDragDrop['DragItem'],
  DropZone: NativeDropZoneView as unknown as NativeDragDrop['DropZone'],
};

let testViews:
  | {readonly views: NativeDragDrop; readonly isAvailable: () => boolean}
  | undefined;

/** @internal Test seam (test/nativeGestures.tsx): recorded views and their probe in place of the platform's; undefined restores. */
export function setNativeDragDropForTesting(
  next:
    | {readonly views: NativeDragDrop; readonly isAvailable: () => boolean}
    | undefined,
): void {
  testViews = next;
}

/** The platform's drag-and-drop views, or null: the library draws the drag (src/DragDrop/internal/jsDragDrop). */
export function useNativeDragDrop(): NativeDragDrop | null {
  const isPlatformEnabled = usePlatformEnabled();
  if (!isPlatformEnabled) {
    return null;
  }
  if (testViews !== undefined) {
    return probe(testViews.isAvailable) ? testViews.views : null;
  }
  return probe(isNativeDragItemViewAvailable) &&
    probe(isNativeDropZoneViewAvailable)
    ? NATIVE
    : null;
}

// ---- The rules (shared by the native views' docs, the drawn drag and the lists) ---------------------------------

/** How long a press is held before an item lifts in the drawn drag (UIDragInteraction's long press on iPhone). */
export const DRAG_LIFT_DELAY_MS = 500;
/** Travel (dp) that cancels a pending lift in the drawn drag (a scroll or a swipe, not a hold). */
export const DRAG_LIFT_SLOP = 10;
/** The auto-scroll band the library's lists use (dp from a visible edge). */
export const DRAG_AUTO_SCROLL_EDGE = 48;
/** The fastest auto-scroll (dp per 16 ms frame), reached at the very edge. */
export const DRAG_AUTO_SCROLL_MAX_STEP = 18;

/**
 * Where a drop at `position` (along the list's axis, dp from the list's start) inserts among the items laid out at
 * `frames` (each item's start and size along the axis, in order): before the first item whose middle is past the
 * position, else at the end. The dragged item's own slot (`fromIndex` in the same list) is skipped, so dropping an item
 * on its own place returns its index unchanged (a no-op move).
 */
export function insertionIndex(
  position: number,
  frames: ReadonlyArray<{readonly start: number; readonly size: number}>,
  fromIndex = -1,
): number {
  let index = 0;
  for (let i = 0; i < frames.length; i++) {
    if (i === fromIndex) {
      continue;
    }
    const frame = frames[i];
    if (frame === undefined) {
      continue;
    }
    if (position < frame.start + frame.size / 2) {
      return index;
    }
    index++;
  }
  return index;
}

/**
 * The index an item lands at after removing it from `fromIndex` and inserting it at `insertAt` (an index among the
 * list without the item, as insertionIndex counts it when given fromIndex): the value an `onMove` reports.
 */
export function landingIndex(
  insertAt: number,
  count: number,
  fromIndex = -1,
): number {
  const max = fromIndex >= 0 ? count - 1 : count;
  return Math.max(0, Math.min(insertAt, max));
}

/**
 * One frame's auto-scroll (dp; negative: toward the start) for a drag at `position` in a scroll view's visible span
 * `[0, extent]`: 0 outside the `edge` bands, rising linearly to DRAG_AUTO_SCROLL_MAX_STEP at the very edge (and past
 * it), clamped so the content stays within `[0, maxOffset]` from `offset`.
 */
export function autoScrollStep(
  position: number,
  extent: number,
  offset: number,
  maxOffset: number,
  edge = DRAG_AUTO_SCROLL_EDGE,
): number {
  if (edge <= 0 || extent <= 0) {
    return 0;
  }
  const band = Math.min(edge, extent / 2);
  let step = 0;
  if (position < band) {
    step = -DRAG_AUTO_SCROLL_MAX_STEP * Math.min(1, (band - position) / band);
  } else if (position > extent - band) {
    step =
      DRAG_AUTO_SCROLL_MAX_STEP *
      Math.min(1, (position - (extent - band)) / band);
  }
  if (step < 0) {
    return Math.max(step, -offset);
  }
  if (step > 0) {
    return Math.min(step, Math.max(0, maxOffset - offset));
  }
  return 0;
}

/** Whether a zone accepting `acceptTypes` (empty: any) takes an item of `itemType` (from another app: '' with text). */
export function zoneAccepts(
  acceptTypes: readonly string[],
  isTextAccepted: boolean,
  itemType: string,
  hasText: boolean,
): boolean {
  if (itemType === '') {
    return isTextAccepted && hasText;
  }
  return acceptTypes.length === 0 || acceptTypes.includes(itemType);
}
