// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file touchHitArea.stylex.ts
 * @input Uses StyleX, and the room a host or its group declares on each side
 * @output `touchHitAreaStyles`: `layer` (the band, a host's `::after`), its
 *   halves `room` and `band`, `member` (a group member's room), `inline` (no
 *   sideways room), `rowEnd` (no block room in a row's end slot), and the
 *   group room styles. Each side grows toward 44 px, no further than its room.
 * @position Internal styles for the coarse-only touch band. The band sits
 *   below its host's content, in the host's own stacking context. The press
 *   check (utils/touchHitArea.ts) decides a band tap at its click. `layer`
 *   unsets `isolation` under a fine pointer, so a host that isolates itself
 *   applies `layer` before its own styles.
 *   SYNC: utils/touchHitArea.ts and utils/touchHitArea.test.tsx.
 */

import * as stylex from '@stylexjs/stylex';
import {spacingVars} from '../theme/tokens.stylex';

// StyleX reads these at build time, so they are spelled out.
const ROOM = '22px';
// Inside a row's end slot, the row's edge is the boundary. A control there
// grows no taller, and the row takes the taps above and below it.
const ROOM_BLOCK = 'var(--_hit-row-block, 22px)';
// The percentages are of the host's padding box, the band's containing block.
// A host that draws a divider on its block end declares its width, so the
// band grows from the host's border box.
const DIVIDER = 'var(--_hit-border-block-end, 0px)';
const BLOCK_SHORTFALL = `min(0px, (100% + ${DIVIDER} - 44px) / 2)`;
const INLINE_SHORTFALL = 'min(0px, (100% - 44px) / 2)';

// The host is the band's containing block, so a host that is not positioned
// sets `position: relative`. A host decorates itself with a child: under a
// finger its `::after` is this band. Keep the media query and the selectors
// literal keys. An app's own Babel config can turn a computed key into a
// helper call. StyleX cannot evaluate that call.
const BAND = {
  isolation: {default: null, '@media (pointer: coarse)': 'isolate'},
  '::after': {
    content: {default: null, '@media (pointer: coarse)': '""'},
    position: {default: null, '@media (pointer: coarse)': 'absolute'},
    zIndex: {default: null, '@media (pointer: coarse)': -1},
    insetBlockStart: {
      default: null,
      '@media (pointer: coarse)': `max(calc(var(--_hit-room-block-start) * -1), ${BLOCK_SHORTFALL})`,
    },
    insetBlockEnd: {
      default: null,
      '@media (pointer: coarse)': `calc(max(calc(var(--_hit-room-block-end) * -1), ${BLOCK_SHORTFALL}) - ${DIVIDER})`,
    },
    insetInlineStart: {
      default: null,
      '@media (pointer: coarse)': `max(calc(var(--_hit-room-inline-start) * -1), ${INLINE_SHORTFALL})`,
    },
    insetInlineEnd: {
      default: null,
      '@media (pointer: coarse)': `max(calc(var(--_hit-room-inline-end) * -1), ${INLINE_SHORTFALL})`,
    },
  },
} as const;

// Each host sets its own room, so a host inside a group member never takes
// the member's room.
const ROOM_SIDES = {
  '--_hit-room-block-start': ROOM_BLOCK,
  '--_hit-room-block-end': ROOM_BLOCK,
  '--_hit-room-inline-start': ROOM,
  '--_hit-room-inline-end': ROOM,
} as const;

export const touchHitAreaStyles = stylex.create({
  // For a small control's band host, one that holds only the control's own
  // parts. The band reaches past its host. Layout containment makes that reach
  // ink overflow, so the band adds no scrollable overflow: a scroll area whose
  // content fits does not scroll because of a band at its end. A host that
  // holds a caller's free content, such as a list row, does not take it: its
  // own overflow would stop being scrollable. A contained box has no baseline
  // of its own, so on touch a labelled Button in a baseline row aligns by its
  // box, not its text.
  contained: {contain: {default: null, '@media (pointer: coarse)': 'layout'}},
  layer: {...ROOM_SIDES, ...BAND},
  room: ROOM_SIDES,
  band: BAND,
  // A group's member. Its root takes the group style of its axis and gap
  // token below: half the gap on that axis, the default room on the other.
  // A member's layer, or a tooltip's hidden description, can render after
  // it, inside the group. So the last member is the last child that is not a
  // layer and is not hidden: a hidden follower takes no tap. SYNC:
  // privateAttributes/tooltipDescription.stylex.ts IS_LAST_RENDERED_MEMBER.
  member: {
    '--_hit-room-block-start': {
      default: 'var(--_hit-group-block)',
      ':first-child': ROOM_BLOCK,
    },
    '--_hit-room-block-end': {
      default: 'var(--_hit-group-block)',
      ':nth-last-child(1 of :not([popover]):not(template):not(dialog):not([hidden]))':
        ROOM_BLOCK,
    },
    '--_hit-room-inline-start': {
      default: 'var(--_hit-group-inline)',
      ':first-child': ROOM,
    },
    '--_hit-room-inline-end': {
      default: 'var(--_hit-group-inline)',
      ':nth-last-child(1 of :not([popover]):not(template):not(dialog):not([hidden]))':
        ROOM,
    },
  },
  inline: {
    '--_hit-room-inline-start': '0px',
    '--_hit-room-inline-end': '0px',
  },
  // WebKit moves a tap toward a clickable element near it, and a field's
  // other parts, such as a chevron, are not clickable. So toward a part
  // beside it, the band of a control inside a field reaches only 2 px.
  besideParts: {
    '--_hit-room-inline-start': {default: '2px', ':first-child': ROOM},
    '--_hit-room-inline-end': {
      default: '2px',
      ':nth-last-child(1 of :not([popover]):not(template):not(dialog):not([hidden]))':
        ROOM,
    },
  },
  // A row's end slot: its controls get no block room.
  rowEnd: {'--_hit-row-block': '0px'},
  inlineGroup0: {
    '--_hit-group-inline': '0px',
    '--_hit-group-block': ROOM_BLOCK,
  },
  blockGroup0: {'--_hit-group-block': '0px', '--_hit-group-inline': ROOM},
  inlineGroupSpacing05: {
    '--_hit-group-inline': `calc(${spacingVars['--spacing-0-5']} / 2)`,
    '--_hit-group-block': ROOM_BLOCK,
  },
  blockGroupSpacing05: {
    '--_hit-group-block': `calc(${spacingVars['--spacing-0-5']} / 2)`,
    '--_hit-group-inline': ROOM,
  },
  inlineGroupSpacing1: {
    '--_hit-group-inline': `calc(${spacingVars['--spacing-1']} / 2)`,
    '--_hit-group-block': ROOM_BLOCK,
  },
  blockGroupSpacing1: {
    '--_hit-group-block': `calc(${spacingVars['--spacing-1']} / 2)`,
    '--_hit-group-inline': ROOM,
  },
  blockGroupSpacing2: {
    '--_hit-group-block': `calc(${spacingVars['--spacing-2']} / 2)`,
    '--_hit-group-inline': ROOM,
  },
  inlineGroupSpacing5: {
    '--_hit-group-inline': `calc(${spacingVars['--spacing-5']} / 2)`,
    '--_hit-group-block': ROOM_BLOCK,
  },
});
