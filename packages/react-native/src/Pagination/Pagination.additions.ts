// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Pagination (rn-library.md section 4; authored by A §1.2: upstream has no
// components/Pagination.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Pagination',
  baseTarget: 'root',
  slots: {label: 'text', pageLabel: 'text'},
  callbacks: ['onChange', 'onPageSizeChange'],
};
