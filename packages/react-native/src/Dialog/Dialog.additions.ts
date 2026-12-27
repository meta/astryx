// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Dialog',

  baseTarget: 'container',
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
  typeOverrides: {onOpenChange: '(isOpen: boolean) => void'},
  webOnly: {width: 'DECISIONS A4', padding: 'DECISIONS A4'},
  divergesFromUpstream: {
    onDismissed:
      'Core has no after-close report; a next presentation (a picker after a sheet) must wait until the window is gone, not start at onOpenChange(false)',
  },
  libraryProps: {
    onDismissed: {
      type: {kind: 'fn', args: []},
      params: [],
      optional: true,
      doc: 'Called once the dialog has fully left the screen (its window is gone), whatever closed it: its own actions, the scrim, back or escape, or `isOpen` set to false. Not called when it unmounts or while it is hidden (`isHidden`). Use `onDismissed` (not `onOpenChange(false)`) to present the next surface.',
    },
  },
};
