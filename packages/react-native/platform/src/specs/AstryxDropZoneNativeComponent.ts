// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-09.
 * Stability: exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type DropZoneLocationEvent = Readonly<{
  x: CodegenTypes.Double;
  y: CodegenTypes.Double;
  itemId: string;
  itemType: string;
}>;
export type DropZoneLeaveEvent = Readonly<{itemId: string}>;
export type DropZonePerformEvent = Readonly<{
  x: CodegenTypes.Double;
  y: CodegenTypes.Double;
  itemId: string;
  itemType: string;
  text: string;
}>;

export interface NativeProps extends ViewProps {
  /** False: the zone takes no drop (drags pass over it to an enclosing zone). */
  dropEnabled?: CodegenTypes.WithDefault<boolean, true>;
  /** The item kinds this zone takes from AstryxDragItem drags; empty: every kind. */
  acceptTypes?: ReadonlyArray<string>;
  /** Also take plain text dragged from other apps or text fields. */
  acceptsText?: CodegenTypes.WithDefault<boolean, false>;
  /** The operation a drop here performs (iOS shows the copy badge for `copy`). */
  dropOperation?: CodegenTypes.WithDefault<'move' | 'copy', 'move'>;
  /** The band (dp) at the visible edges of the enclosing scroll views where hovering scrolls them; 0: no auto-scroll. */
  autoScrollEdge?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  onDropZoneEnter?: CodegenTypes.DirectEventHandler<DropZoneLocationEvent>;
  onDropZoneMove?: CodegenTypes.DirectEventHandler<DropZoneLocationEvent>;
  onDropZoneLeave?: CodegenTypes.DirectEventHandler<DropZoneLeaveEvent>;
  onDropZonePerform?: CodegenTypes.DirectEventHandler<DropZonePerformEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxDropZone',
) as HostComponent<NativeProps>;
