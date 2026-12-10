// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'DialogHeader',
  doc: {file: 'Dialog/DialogHeader'},
  baseTarget: 'root',
  slots: {
    title: 'content',
    subtitle: 'content',
    startContent: 'content',
    endContent: 'content',
  },
  typeOverrides: {onOpenChange: '(isOpen: boolean) => void'},
};
