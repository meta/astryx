// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/HoverCard/HoverCard.doc.mjs) with this library's additions (./HoverCard.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   hasHoverIndication (a union of different kinds has no Swift or Kotlin form)
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the trigger.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** HoverCard core contract: shared by iOS and Android. */
export interface HoverCardCoreProps extends AstryxSharedBaseProps {
  /** The trigger. Text children, a string or number or text written around an expression such as `Edited {when}`, are wrapped in a focusable inline span; holes such as `false` and `null` are ignored. With element children, HoverCard wires the first element, so that element does not need to accept a ref. */
  children?: React.ReactNode;
  /** Hover card content. */
  content: React.ReactNode;
  /** Position relative to the anchor element. Logical: start/end resolve against the popover's own inherited direction (RTL mirrors in pure CSS). */
  placement?: 'above' | 'below' | 'start' | 'end';
  /** Alignment along the placement axis. Logical: start/end resolve against the popover's own inherited direction (RTL mirrors in pure CSS). */
  alignment?: 'start' | 'center' | 'end';
  /** Show delay in milliseconds. */
  delay?: number;
  /** Hide delay in milliseconds. */
  hideDelay?: number;
  /** When focus should open the hover card. auto opens when the trigger itself takes focus, or focus lands inside a trigger that is focusable at that moment, so a roving-tabindex member opens when the arrow keys reach it. always opens on focus on the trigger or inside it; none opens on no focus (the deprecated never does the same; astryx upgrade rewrites it). */
  focusTrigger?:
    | 'auto'
    | 'always'
    | 'none'
    /** @deprecated Use `'none'`. `astryx upgrade` rewrites it. */
    | 'never';
  /** What a tap does where there is no hover. auto opens on tap unless the trigger performs an action of its own (a button, link, or form control), whose tap belongs to the control; an aria-disabled control performs none, so a tap on it opens its reason. always opens on every tap (the deprecated tap does the same; astryx upgrade rewrites it). none never opens on touch. A tap-opened card is dismissed by a tap outside it. */
  touchTrigger?:
    | 'auto'
    | 'always'
    | 'none'
    /** @deprecated Use `'always'`. `astryx upgrade` rewrites it. */
    | 'tap';
  /** Enables or disables the hover and focus triggers. */
  isEnabled?: boolean;
  /** Accessible name for the hover card popup. When provided, the popup is exposed as a named role="dialog"; when omitted, it falls back to role="group" (a group may validly be unnamed). */
  label?: string;
  /** Callback fired when hover card visibility changes. Called with true when shown and false when hidden. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Whether the hover card should be shown on mount. Still dismissible. */
  isDefaultOpen?: boolean;
  /** Controlled open state. true holds the card open. false holds it closed against hover and focus. A controlled card answers Escape by calling onOpenChange(false) without closing; it closes when you set isOpen to false, and focus inside the card then returns to the trigger. */
  isOpen?: boolean;
}

export const HOVER_CARD_CONTRACT: ContractData = {
  name: 'HoverCard',
  baseTarget: 'trigger',
  core: {
    children: {kind: 'content', required: false},
    content: {kind: 'content', required: true},
    placement: {
      kind: 'enum',
      required: false,
      values: ['above', 'below', 'start', 'end'],
      default: 'above',
    },
    alignment: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end'],
      default: 'center',
    },
    delay: {kind: 'number', required: false, default: 300},
    hideDelay: {kind: 'number', required: false, default: 200},
    focusTrigger: {
      kind: 'enum',
      required: false,
      values: ['auto', 'always', 'none'],
      default: 'auto',
    },
    touchTrigger: {
      kind: 'enum',
      required: false,
      values: ['auto', 'always', 'none'],
      default: 'auto',
    },
    isEnabled: {kind: 'boolean', required: false, default: true},
    label: {kind: 'string', required: false},
    onOpenChange: {kind: 'fn', required: false},
    isDefaultOpen: {kind: 'boolean', required: false},
    isOpen: {kind: 'boolean', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['hasHoverIndication', 'xstyle', 'className', 'style'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
