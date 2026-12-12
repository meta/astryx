// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for FieldStatus (rn-library.md section 4; authored by A §1.2: upstream has no components/FieldStatus.ts).
// Every documented prop is portable; `id` is the shared base prop (testID + nativeID on the message box).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'FieldStatus',
  baseTarget: 'root',
};
