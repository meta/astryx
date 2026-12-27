// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'DrawerHeader',
  doc: {file: 'Drawer/DrawerHeader'},
  baseTarget: 'root',
  slots: {
    title: 'content',
    subtitle: 'content',
    startContent: 'content',
    endContent: 'content',
  },
  typeOverrides: {onOpenChange: '(isOpen: boolean) => void'},
};
