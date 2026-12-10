// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS: the selectable text host (ios/selectableText: a selectable UITextView). See hosts.ts.
import SelectableText, {
  Commands,
} from '../specs/AstryxSelectableTextNativeComponent';
import type {SelectableTextHosts} from './hostTypes';

export type {SelectableTextHosts} from './hostTypes';
export const hosts: SelectableTextHosts = {SelectableText, Commands};
