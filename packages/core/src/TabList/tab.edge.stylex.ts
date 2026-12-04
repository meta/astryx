// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tab.edge.stylex.ts
 * @input StyleX and the focus and border tokens
 * @output `tabEdgeStyles.stop`: the edge correction and the edge focus-ring
 *   offset that Tab and TabMenu share
 * @position TabList internals; Tab and TabMenu apply it after their own base
 *   style, so one copy serves both stops
 */

import * as stylex from '@stylexjs/stylex';
import {borderVars, focusVars} from '../theme/tokens.stylex';

// The inline margin that corrects an edge stop for its own inset. The strip
// pads back by the host inset less the default inset that the TabList root
// publishes (TabList.tsx), so a stop with another inset moves by the
// difference. The values are functions, so a
// bundle drops them once StyleX has compiled the styles.
const edgeStop = (side: 'start' | 'end') =>
  `calc(max(var(--_tab-host-inset-${side}) - var(--_tab-inset-inline-${side}), 0px) - max(var(--_tab-host-inset-${side}) - var(--_tab-list-inset-${side}), 0px))`;

// Under `outset`, an edge stop's ring stays inside the host's padding edge.
// It gets the room before that edge, less the ring width and one border
// width. A host such as Card counts its border in its padding and clips
// inside it. With no reach, the last term keeps the default offset, so
// `padded` and `bleed` keep their ring. The last stop takes the end offset
// wherever it sits: a strip that does not scroll can end at that stop, and
// CSS cannot tell when, so the ring moves inward and the clip never cuts it.
const ringOffset = (side: 'start' | 'end') =>
  `min(${focusVars['--focus-outline-offset']}, calc(max(var(--_tab-reach-${side}) - var(--_tab-inset-inline-${side}), 0px) - ${focusVars['--focus-outline-width']} - ${borderVars['--border-width']} + max(0px, 1px - var(--_tab-reach-${side})) * 1e3))`;

export const tabEdgeStyles = stylex.create({
  // A TabMenu keeps its layer's template after its trigger, so the last stop
  // is the last tab or menu trigger, not the last child.
  stop: {
    marginInlineStart: {
      default: null,
      ':first-child': edgeStop('start'),
    },
    marginInlineEnd: {
      default: null,
      ':nth-last-child(1 of [data-tab-value], [data-tab-menu])':
        edgeStop('end'),
    },
    outlineOffset: {
      default: '0',
      ':focus-visible': focusVars['--focus-outline-offset'],
      ':first-child:focus-visible': ringOffset('start'),
      ':nth-last-child(1 of [data-tab-value], [data-tab-menu]):focus-visible':
        ringOffset('end'),
      // A lone stop is both first and last. One offset applies on every side,
      // so it takes the smaller one.
      ':first-child:nth-last-child(1 of [data-tab-value], [data-tab-menu]):focus-visible': `min(${ringOffset('start')}, ${ringOffset('end')})`,
    },
  },
});
