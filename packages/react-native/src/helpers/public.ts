// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/helpers/public.ts
 * @input None (re-exports)
 * @output The library's accessibility and input helpers on the root API: what an app composing
 *   its own controls needs to match the library's (screen-reader labels and focus, inherited text colour, drag
 *   velocity, the forwarded input handle; the iOS Large Content Viewer of a fixed-size control and a two-state press
 *   control's toggle semantics)
 * @position Root-barrel exports of src/helpers (a non-catalog folder: only what this file names reaches the root). The
 *   implementations stay where the library uses them (src/internal, src/contract); `./internal` keeps exporting them
 *   until 0.8.0, deprecated in favour of the root.
 */
export {
  composeLabel,
  noteActivation,
  setAccessibilityFocus,
  useAnnounceOnChange,
  useTargetAudit,
} from '../internal/a11y';
export type {
  AnnounceOptions,
  LabelStrings,
  TargetAuditMeta,
} from '../internal/a11y';
export {useAnnounce} from './internal/announce';
export type {
  AnnounceFn,
  AnnouncePoliteness,
  UseAnnounceOptions,
} from './internal/announce';
export {createVelocityTracker} from '../internal/velocity';
export type {VelocityTracker} from '../internal/velocity';
export {SurroundingText} from '../internal/surroundingText';
export type {SurroundingTextValue} from '../internal/surroundingText';
export type {InputHandle} from '../contract/base';
// A fixed-size control (one that does not grow with the text size) shows the iOS Large Content Viewer: its title, and
// its glyph enlarged. Nothing on Android, which has no viewer.
export {
  LargeContentGlyph,
  LargeContentIcon,
  largeContentProps,
} from '../internal/largeContent';
export type {LargeContentProps} from '../internal/largeContent';
// A two-state press control's pressed state, per platform (iOS: a checked toggle button; Android: a selected button).
export {toggleButtonAccessibility} from '../internal/platformRoles';
export type {
  ToggleButtonAccessibility,
  ToggleButtonAccessibilityOptions,
  ToggleStrings,
} from '../internal/platformRoles';
// What a composite component built on the library reads to sit right inside it (the self-alignment a Stack gives its
// children, the link opener, the layer's chrome, the surface it rests on, the tab-bar accessory's top, the overlay
// paint of sheets): the pieces the doc app's own composites use, on the root so a created app's copy can reach them.
export {useContentAlignSelf} from '../Stack/internal/selfAlign';
export {useOpenURL} from '../internal/link';
export {useLayerChrome} from '../Layer/internal/context';
export type {LayerChrome} from '../Layer/internal/context';
export {
  NearestSurfaceProvider,
  useElevatedSurfaceValue,
} from '../internal/nearestSurface';
export type {NearestSurface} from '../internal/nearestSurface';
export {useBottomAccessoryTopReport} from '../platform/bottomAccessory';
export {
  OverlayBackdrop,
  useOverlayPaintStyle,
  useSheetOverlayMaterial,
} from '../platform/capabilities/MaterialSurface';
export type {
  OverlayBackdropProps,
  OverlayPaint,
} from '../platform/capabilities/MaterialSurface';
// PasteButton: deprecated, removed in 0.8.0. The designed component leaves the package's public set; the native paste
// control stays in the platform layer.
export {
  /** @deprecated PasteButton leaves the package: keep a copy in your app (the native paste control stays in the platform layer). Removed in 0.8.0. */
  PasteButton,
} from '../internal/pasteButton/PasteButton';
export type {
  /** @deprecated PasteButton leaves the package: keep a copy in your app. Removed in 0.8.0. */
  PasteButtonProps,
} from '../internal/pasteButton/PasteButton';
export type {
  /** @deprecated PasteButton leaves the package: keep a copy in your app. Removed in 0.8.0. */
  PasteType,
  /** @deprecated PasteButton leaves the package: keep a copy in your app. Removed in 0.8.0. */
  PasteValue,
} from '../internal/pasteButton/props';
