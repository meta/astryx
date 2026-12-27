// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file edgeCompensation.internal.stylex.ts
 * @input StyleX
 * @output The edge-compensation styles that components keep internal:
 *   `tabListEdge` for TabList's root and strip, `tabEdgeStop` for its stops,
 *   `tabInset`, the stops' default inline inset that Tab and TabMenu pad
 *   by and the root's edge math reads, and `containerPaddingEscape`, which
 *   DialogHeader uses to escape its container's padding
 * @position Layout internals, not a package export. The public
 *   edgeCompensation.stylex.ts keeps the edge marker and `edgeCompSlot`
 */

import * as stylex from '@stylexjs/stylex';

/**
 * The default inline inset of a tab stop, at each side. `defineConsts` takes
 * static values only, so this is the custom property that the spacing token
 * compiles to. Tab and TabMenu pad by it. TabList's root uses it as the inset
 * of its stops, so the padding and the edge amount have one source. A theme's
 * padding on `tab` or `tab-menu` replaces it for that stop. Only a base `tab`
 * padding also sets the root's inset.
 * SYNC: TabList.doc.mjs documents this default.
 */
const TAB_INSET_DEFAULT = 'var(--spacing-3)';

export const tabInset = stylex.defineConsts({
  inline: TAB_INSET_DEFAULT,
});

// TabList's edge values set these variables on its root, per logical side:
// - `--_tab-host-inset-*`: the host inset that the edge stops move into.
//   Under an outset value it is capped at the inset of the stops.
// - `--_tab-list-inset-*`: the inset of the stops. Its default is the stops'
//   own default (`tabInset`). A theme's padding on the base `tab` sets it, so
//   the edge math follows that padding.
// - `--_tab-reach-*`: how far the strip reaches past the TabList box.
// The values are string literals, because StyleX compiles this file under an
// app's Babel config too, where it cannot evaluate a function.

/**
 * The padding that the strip gives back: the part of the host inset that the
 * inset of the stops does not cover. It is zero under an outset value, whose
 * host inset never exceeds that inset.
 */
const PAD_BACK_START =
  'max(var(--_tab-host-inset-start) - var(--_tab-list-inset-start), 0px)';
const PAD_BACK_END =
  'max(var(--_tab-host-inset-end) - var(--_tab-list-inset-end), 0px)';

/**
 * The inline margin of an edge stop: how far the strip moves the stops, less
 * how far this stop moves. A stop whose own inset is smaller moves back by the
 * difference, so its label lands on the content line. Under `bleed`, a stop
 * whose own inset is larger moves out into the pad-back. Under an outset
 * value there is no pad-back, and such a stop stays where the strip puts it.
 */
const EDGE_STOP_START =
  'calc(min(var(--_tab-list-inset-start), var(--_tab-host-inset-start)) - min(var(--_tab-inset-inline-start), var(--_tab-host-inset-start)))';
const EDGE_STOP_END =
  'calc(min(var(--_tab-list-inset-end), var(--_tab-host-inset-end)) - min(var(--_tab-inset-inline-end), var(--_tab-host-inset-end)))';

export const tabListEdge = stylex.create({
  // The root sets every variable for every edge value, so a strip in a
  // nested TabList never reads the outer one's.
  root: {
    '--_tab-host-inset-start': '0px',
    '--_tab-host-inset-end': '0px',
    '--_tab-reach-start': '0px',
    '--_tab-reach-end': '0px',
    '--_tab-list-inset-start': TAB_INSET_DEFAULT,
    '--_tab-list-inset-end': TAB_INSET_DEFAULT,
  },
  // The TabList box reaches the host's padding edges, and the strip gives
  // back what the inset of the stops does not cover.
  bleed: {
    marginInlineStart: 'calc(-1 * var(--container-padding-inline-start, 0px))',
    marginInlineEnd: 'calc(-1 * var(--container-padding-inline-end, 0px))',
    maxWidth: 'none',
    width:
      'calc(100% + var(--container-padding-inline-start, 0px) + var(--container-padding-inline-end, 0px))',
    '--_tab-host-inset-start': 'var(--container-padding-inline-start, 0px)',
    '--_tab-host-inset-end': 'var(--container-padding-inline-end, 0px)',
  },
  // The strip reaches past the TabList box by the inset of the stops, capped
  // at the host inset, so it ends where the edge tab ends. A toolbar or a
  // banner aligns its own edge items (`edgeCompSlot`), so a TabList in one
  // moves nothing itself. A dialog or popover that one holds is a container
  // of its own.
  outsetStart: {
    '--_tab-host-inset-start': {
      default:
        'min(var(--_tab-list-inset-start), var(--container-padding-inline-start, 0px))',
      ':is([role="toolbar"] *, .astryx-banner *):not(:is([role="toolbar"], .astryx-banner) :is(dialog, [popover]) *)':
        '0px',
    },
    '--_tab-reach-start': 'var(--_tab-host-inset-start)',
  },
  outsetEnd: {
    '--_tab-host-inset-end': {
      default:
        'min(var(--_tab-list-inset-end), var(--container-padding-inline-end, 0px))',
      ':is([role="toolbar"] *, .astryx-banner *):not(:is([role="toolbar"], .astryx-banner) :is(dialog, [popover]) *)':
        '0px',
    },
    '--_tab-reach-end': 'var(--_tab-host-inset-end)',
  },
  // The strip's inline padding and margin: the focus-ring bleed that the
  // strip always has, plus the pad-back and the reach of the edge value.
  strip: {
    paddingInlineStart: `calc(var(--_tab-strip-bleed, 0px) + ${PAD_BACK_START})`,
    paddingInlineEnd: `calc(var(--_tab-strip-bleed, 0px) + ${PAD_BACK_END})`,
    marginInlineStart:
      'calc(-1 * (var(--_tab-strip-bleed, 0px) + var(--_tab-reach-start)))',
    marginInlineEnd:
      'calc(-1 * (var(--_tab-strip-bleed, 0px) + var(--_tab-reach-end)))',
  },
});

export const tabEdgeStop = stylex.create({
  // A TabMenu keeps its layer's template after its trigger, so the last stop
  // is the last tab or menu trigger, not the last child.
  stop: {
    marginInlineStart: {
      default: null,
      ':first-child': EDGE_STOP_START,
    },
    marginInlineEnd: {
      default: null,
      ':nth-last-child(1 of [data-tab-value], [data-tab-menu])': EDGE_STOP_END,
    },
  },
});

/**
 * Cancels the padding a container publishes, on both inline edges and, as the
 * container's first child, on the block start. A Layout clears these
 * variables for its regions, so the escape is zero in a Layout slot.
 */
export const containerPaddingEscape = stylex.create({
  inlineAndBlockStart: {
    marginInlineStart: 'calc(-1 * var(--container-padding-inline-start, 0px))',
    marginInlineEnd: 'calc(-1 * var(--container-padding-inline-end, 0px))',
    marginBlockStart: {
      default: null,
      ':first-child': 'calc(-1 * var(--container-padding-block-start, 0px))',
    },
  },
});
