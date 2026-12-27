// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'AlertDialog',

  baseTarget: 'container',
  typeOverrides: {
    onOpenChange: '(isOpen: boolean) => void',
    onAction: '() => void',
    actionVariant: "'primary' | 'secondary' | 'ghost' | 'destructive'",
  },
  divergesFromUpstream: {
    onDismissed:
      'Core has no after-close report; a next presentation (a picker after a sheet) must wait until the window is gone, not start at onOpenChange(false)',
  },
  libraryProps: {
    onDismissed: {
      type: {kind: 'fn', args: []},
      params: [],
      optional: true,
      doc: 'Called once the alert has fully left the screen (its window is gone), whatever closed it: its action or Cancel, back or escape, or `isOpen` set to false. Not called when it unmounts or while it is hidden (`isHidden`). Use `onDismissed` (not `onOpenChange(false)`) to present the next surface.',
    },
  },
};
