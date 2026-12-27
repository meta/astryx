// Copyright (c) Meta Platforms, Inc. and affiliates.

// Android: the drag-and-drop host components (android/…/dragdrop: startDragAndDrop, OnDragListener). See hosts.ts.
import DragItem from '../specs/AstryxDragItemNativeComponent';
import DropZone from '../specs/AstryxDropZoneNativeComponent';
import type {DragDropHosts} from './hostTypes';

export type {DragDropHosts} from './hostTypes';
export const hosts: DragDropHosts = {DragItem, DropZone};
