// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Drawer',

  baseTarget: 'container',
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
  divergesFromUpstream: {
    onDismissed:
      'Core has no after-close report; a next presentation (a picker after a sheet) must wait until the window is gone, not start at onOpenChange(false)',
    experimental:
      "The same policy as core's, in the library's words: an experimental option may change or go away in a patch release",
  },
  docOverrides: {
    experimental:
      'Experimental options: anything in this object may change or go away in a patch release, and omitting it keeps the stable behavior. isFullWidthOnMobile (default false) covers the full viewport width below the 640px mobile breakpoint instead of preserving the default 56px reveal of the page behind, which makes the drawer read as an overlay, not a navigation.',
  },
  libraryProps: {
    onDismissed: {
      type: {kind: 'fn', args: []},
      params: [],
      optional: true,
      doc: 'Called once the drawer has fully left the screen (its window is gone), whatever closed it: a swipe, Close, the scrim, back or escape, or `isOpen` set to false. Not called when it unmounts or while it is hidden (`isHidden`). Use `onDismissed` (not `onOpenChange(false)`) to present the next surface.',
    },
  },
};
