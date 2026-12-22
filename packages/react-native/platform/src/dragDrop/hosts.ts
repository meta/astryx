// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drag-and-drop host components on platforms without native code (web, Jest's default): none. The `.ios.ts` and
 * `.android.ts` files resolve the codegen specs (condition 2 of the native-platform research: spec imports live only
 * in platform files).
 */
import type {DragDropHosts} from './hostTypes';

export type {DragDropHosts} from './hostTypes';
export const hosts: DragDropHosts = {DragItem: null, DropZone: null};
