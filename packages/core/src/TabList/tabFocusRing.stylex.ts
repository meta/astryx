// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * @file tabFocusRing.stylex.ts
 * @input StyleX and the focus tokens
 * @output `tabFocusRing.inside`: the focus-ring offset that Tab and the
 *   TabMenu trigger share
 * @position TabList internals; Tab and TabMenu apply it after
 *   `focusOutlineProps.focusVisible`, so it replaces only the ring's offset
 */
import * as stylex from '@stylexjs/stylex';
import {focusVars} from '../theme/tokens.stylex';

// The ring draws inside the tab. A container that clips at its padding edge,
// or the strip that scrolls the tabs, then never cuts it, and every tab's ring
// looks the same wherever the tab sits. The selected indicator reaches 1px
// into the tab's bottom edge (Tab.tsx), so the ring sits 2px further in: it
// clears the indicator by 1px.
const RING_INSET = `calc(0px - ${focusVars['--focus-outline-width']} - 2px)`;

export const tabFocusRing = stylex.create({
  inside: {
    outlineOffset: {
      default: '0',
      ':focus-visible': RING_INSET,
    },
  },
});
