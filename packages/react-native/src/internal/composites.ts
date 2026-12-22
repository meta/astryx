// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/composites.ts
 * @input None (re-exports)
 * @output The pieces of kept components that composites outside the package build on (the example app's media
 *   scrubber, rate menu, split view and drag-and-drop components): the Slider presentation a composite asks for, the
 *   dropdown menu's button root and styles, the back-dismiss hook, the hit-slop layout and the native drag-and-drop
 *   views. Reached through the `./internal` entry (no compatibility promise).
 * @position `./internal` entry only; never on the root.
 */
export {SliderPresentationContext} from '../Slider/internal/presentation';
export {MenuButtonRoot} from '../DropdownMenu/internal/MenuButtonRoot';
export {useDropdownMenuStyles} from '../DropdownMenu/DropdownMenu.styles';
export {useBackDismiss} from '../Dialog/internal/backDismiss';
export {useHitSlop} from '../platform/hitTarget';
export {useNativeDragDrop} from '../platform/gestures/dragDrop';
export type {
  DragEnd,
  DragOperation,
  DropLocation,
  DropOperation,
  DropPerform,
  NativeDragDrop,
  NativeDragItemProps,
  NativeDropZoneProps,
} from '../platform/gestures/dragDrop';
