// Copyright (c) Meta Platforms, Inc. and affiliates.

// The dragDrop host components' shape (hosts.ts and its .ios/.android variants: one type for all three, so a platform file never imports itself through the platform suffix).
import type {HostComponent} from 'react-native';
import type {NativeProps as DragItemHostProps} from '../specs/AstryxDragItemNativeComponent';
import type {NativeProps as DropZoneHostProps} from '../specs/AstryxDropZoneNativeComponent';

export interface DragDropHosts {
  readonly DragItem: HostComponent<DragItemHostProps> | null;
  readonly DropZone: HostComponent<DropZoneHostProps> | null;
}
