// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for AvatarStatusDot (rn-library.md section 4). The upstream object,
// packages/native/src/components/AvatarStatusDot.ts (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see
// upstream/LICENSE), is copied unchanged. Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'AvatarStatusDot',
  doc: {file: 'Avatar/AvatarStatusDot'},
  baseTarget: 'root',
  webOnly: {
    icon: 'free-form content; a native icon needs the shared icon-name slot',
  },
};
