// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The selectable text host on platforms without native code (web, Jest's default): none. The `.ios.ts` and
 * `.android.ts` files resolve the codegen spec (spec imports live only in platform files).
 */
import type {SelectableTextHosts} from './hostTypes';

export type {SelectableTextHosts} from './hostTypes';
export const hosts: SelectableTextHosts = {
  SelectableText: null,
  Commands: null,
};
