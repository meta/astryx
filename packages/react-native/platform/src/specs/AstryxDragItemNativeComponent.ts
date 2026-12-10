// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-09.
 * Stability: exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type DragItemLiftEvent = Readonly<{}>;
export type DragItemStartEvent = Readonly<{}>;
/** `operation`: `move`, `copy` or `cancel`; `dropped`: a zone (or another app) performed the drop. */
export type DragItemEndEvent = Readonly<{operation: string; dropped: boolean}>;

export interface NativeProps extends ViewProps {
  /** False: the view does not lift (it stays an ordinary view; its children keep their presses). */
  dragEnabled?: CodegenTypes.WithDefault<boolean, true>;
  /** The app's id for the item, handed to the zone that receives it. */
  itemId?: CodegenTypes.WithDefault<string, ''>;
  /** The kind of item; a zone accepts the kinds in its `acceptTypes` (empty there: any). */
  itemType?: CodegenTypes.WithDefault<string, 'item'>;
  /** Plain text the item is as data for other apps and text fields; empty: none. */
  itemText?: CodegenTypes.WithDefault<string, ''>;
  /** The drag may leave the app (iOS: not restricted to the app; Android: DRAG_FLAG_GLOBAL). Needs `itemText`. */
  crossApp?: CodegenTypes.WithDefault<boolean, false>;
  /** The lift preview's corner radius (dp): the snapshot is clipped to this rounded rectangle. */
  previewCornerRadius?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  /** The item lifted (the press was held long enough; the preview shows). */
  onDragItemLift?: CodegenTypes.DirectEventHandler<DragItemLiftEvent>;
  /** The drag session began (the lifted item moved). */
  onDragItemStart?: CodegenTypes.DirectEventHandler<DragItemStartEvent>;
  /** The lift or the drag ended. */
  onDragItemEnd?: CodegenTypes.DirectEventHandler<DragItemEndEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxDragItem',
) as HostComponent<NativeProps>;
