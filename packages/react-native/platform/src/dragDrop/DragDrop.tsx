// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Drag and drop, the platform package's side (docs/architecture/drag-and-drop.md): the two views over the native hosts
 * (AstryxDragItem, AstryxDropZone; ios/dragdrop and android/…/dragdrop)
 * and the one availability probe. Self-contained: nothing here imports the library. The library's
 * platform/gestures/dragDrop.ts declares the same shapes and reads these views from the platform root
 * (`NativeDragItemView`, `NativeDropZoneView`, `isNativeDragItemViewAvailable`, `isNativeDropZoneViewAvailable`).
 *
 * Events: the hosts' `on<Component><Event>` direct events become `on<Event>` callbacks with one object argument.
 * Without the hosts (web, Jest, an Astryx build from before them) the views render a plain View and
 * the probes are false; the library then draws the drag itself.
 */
import React from 'react';
import {Platform, UIManager, View} from 'react-native';
import type {LayoutChangeEvent, StyleProp, ViewStyle} from 'react-native';
import type {AccessibilityProps} from '../accessibility';
import type {
  DragItemEndEvent,
  NativeProps as DragItemHostProps,
} from '../specs/AstryxDragItemNativeComponent';
import type {
  DropZoneLeaveEvent,
  DropZoneLocationEvent,
  DropZonePerformEvent,
  NativeProps as DropZoneHostProps,
} from '../specs/AstryxDropZoneNativeComponent';
import {hosts as platformHosts, type DragDropHosts} from './hosts';

export const DRAG_ITEM_COMPONENT_NAME = 'AstryxDragItem';
export const DROP_ZONE_COMPONENT_NAME = 'AstryxDropZone';
/** The views' behaviour revision (the specs' version history). */
export const DRAG_DROP_VERSION = 1;

/** What a drop did; `cancel` when nothing took the item (or a lift was released without a drag). */
export type DragOperationName = 'move' | 'copy' | 'cancel';

export interface DragEndInfo {
  readonly operation: DragOperationName;
  readonly dropped: boolean;
}

/** A drag over a zone: dp from the zone's top-left, and the item ('' id and type for text from another app). */
export interface DropLocationInfo {
  readonly x: number;
  readonly y: number;
  readonly itemId: string;
  readonly itemType: string;
}

export interface DropPerformInfo extends DropLocationInfo {
  readonly text: string;
}

/** The view props both drag-and-drop views forward, present or absent: layout, test id and the shared accessibility pick. */
interface ViewBaseProps extends AccessibilityProps {
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
  readonly children?: React.ReactNode;
}

export interface NativeDragItemViewProps extends ViewBaseProps {
  readonly itemId: string;
  readonly itemType?: string;
  readonly itemText?: string;
  readonly dragEnabled?: boolean;
  readonly crossApp?: boolean;
  readonly previewCornerRadius?: number;
  readonly onLift?: (event: Readonly<Record<string, never>>) => void;
  readonly onStart?: (event: Readonly<Record<string, never>>) => void;
  readonly onEnd?: (event: DragEndInfo) => void;
}

export interface NativeDropZoneViewProps extends ViewBaseProps {
  readonly acceptTypes?: readonly string[];
  readonly acceptsText?: boolean;
  readonly dropOperation?: 'move' | 'copy';
  readonly dropEnabled?: boolean;
  readonly autoScrollEdge?: number;
  readonly onEnter?: (event: DropLocationInfo) => void;
  readonly onMove?: (event: DropLocationInfo) => void;
  readonly onLeave?: (event: {readonly itemId: string}) => void;
  readonly onPerform?: (event: DropPerformInfo) => void;
}

let hosts: DragDropHosts = platformHosts;
let itemRegistered: boolean | undefined;
let zoneRegistered: boolean | undefined;

const isMobileWithViewManagers = (): boolean =>
  (Platform.OS === 'ios' || Platform.OS === 'android') &&
  typeof UIManager.hasViewManagerConfig === 'function';

/** Whether this binary registers the drag item view (cached; its host must also be linked on this platform). */
export function isNativeDragItemViewAvailable(): boolean {
  if (hosts.DragItem === null) {
    return false;
  }
  // The probe names its view (the project host check reads this call: the view is optional, with a drawn fallback).
  if (itemRegistered === undefined) {
    itemRegistered =
      isMobileWithViewManagers() &&
      UIManager.hasViewManagerConfig(DRAG_ITEM_COMPONENT_NAME);
  }
  return itemRegistered;
}

/** Whether this binary registers the drop zone view (cached; its host must also be linked on this platform). */
export function isNativeDropZoneViewAvailable(): boolean {
  if (hosts.DropZone === null) {
    return false;
  }
  if (zoneRegistered === undefined) {
    zoneRegistered =
      isMobileWithViewManagers() &&
      UIManager.hasViewManagerConfig(DROP_ZONE_COMPONENT_NAME);
  }
  return zoneRegistered;
}

/** Both views: a drag needs its item and its zones from the same binary. */
const isDragDropLinked = (): boolean =>
  isNativeDragItemViewAvailable() && isNativeDropZoneViewAvailable();

/** @internal Test seam: replace the host components (null: none) and forget the probe. */
export function setDragDropHostsForTesting(
  next: Partial<DragDropHosts> | null,
  isRegistered?: boolean,
): void {
  hosts = next === null ? platformHosts : {...platformHosts, ...next};
  itemRegistered = isRegistered;
  zoneRegistered = isRegistered;
}

const operationOf = (value: string): DragOperationName =>
  value === 'move' || value === 'copy' ? value : 'cancel';
const EMPTY: Readonly<Record<string, never>> = Object.freeze({});

/** An item the person can lift and drag (the platform's lift, preview, session and arbitration). */
export function NativeDragItemView(
  props: NativeDragItemViewProps,
): React.JSX.Element {
  const {
    itemId,
    itemType = 'item',
    itemText = '',
    dragEnabled = true,
    crossApp = false,
    previewCornerRadius = 0,
    onLift,
    onStart,
    onEnd,
    children,
    ...viewProps
  } = props;
  const Host = isDragDropLinked() ? hosts.DragItem : null;
  if (Host === null) {
    return <View {...viewProps}>{children}</View>;
  }
  const hostProps: DragItemHostProps = {
    itemId,
    itemType,
    itemText,
    dragEnabled,
    crossApp,
    previewCornerRadius,
    onDragItemLift: () => onLift?.(EMPTY),
    onDragItemStart: () => onStart?.(EMPTY),
    onDragItemEnd: (event: {nativeEvent: DragItemEndEvent}) =>
      onEnd?.({
        operation: operationOf(event.nativeEvent.operation),
        dropped: event.nativeEvent.dropped,
      }),
  };
  return (
    <Host {...viewProps} {...hostProps}>
      {children}
    </Host>
  );
}
NativeDragItemView.displayName = 'AstryxDragItemView';

/** A view that receives dragged items: locations in its own dp, and the drop. */
export function NativeDropZoneView(
  props: NativeDropZoneViewProps,
): React.JSX.Element {
  const {
    acceptTypes = [],
    acceptsText = false,
    dropOperation = 'move',
    dropEnabled = true,
    autoScrollEdge = 0,
    onEnter,
    onMove,
    onLeave,
    onPerform,
    children,
    ...viewProps
  } = props;
  const Host = isDragDropLinked() ? hosts.DropZone : null;
  if (Host === null) {
    return <View {...viewProps}>{children}</View>;
  }
  const location = (event: {
    nativeEvent: DropZoneLocationEvent;
  }): DropLocationInfo => ({
    x: event.nativeEvent.x,
    y: event.nativeEvent.y,
    itemId: event.nativeEvent.itemId,
    itemType: event.nativeEvent.itemType,
  });
  const hostProps: DropZoneHostProps = {
    acceptTypes: [...acceptTypes],
    acceptsText,
    dropOperation,
    dropEnabled,
    autoScrollEdge,
    onDropZoneEnter: event => onEnter?.(location(event)),
    onDropZoneMove: event => onMove?.(location(event)),
    onDropZoneLeave: (event: {nativeEvent: DropZoneLeaveEvent}) =>
      onLeave?.({itemId: event.nativeEvent.itemId}),
    onDropZonePerform: (event: {nativeEvent: DropZonePerformEvent}) =>
      onPerform?.({...location(event), text: event.nativeEvent.text}),
  };
  return (
    <Host {...viewProps} {...hostProps}>
      {children}
    </Host>
  );
}
NativeDropZoneView.displayName = 'AstryxDropZoneView';
