// Copyright (c) Meta Platforms, Inc. and affiliates.

// Android: the selectable text host (android/…/selectableText: a selectable TextView). See hosts.ts.
import SelectableText, {
  Commands,
} from '../specs/AstryxSelectableTextNativeComponent';
import type {SelectableTextHosts} from './hostTypes';

export type {SelectableTextHosts} from './hostTypes';
export const hosts: SelectableTextHosts = {SelectableText, Commands};
