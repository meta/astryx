// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Tooltip/Tooltip.doc.mjs) with this library's additions (./Tooltip.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   anchorRef (web element reference)
//   hasHoverIndication (a union of different kinds has no Swift or Kotlin form)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the trigger.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Tooltip core contract: shared by iOS and Android. */
export interface TooltipCoreProps extends AstryxSharedBaseProps {
  /** Trigger element(s) that activate the tooltip. */
  children?: React.ReactNode;
  /** Tooltip content, typically short text. */
  content?: React.ReactNode;
  /** Position relative to the anchor element. Logical: start/end resolve against the popover's own inherited direction (RTL mirrors in pure CSS). */
  placement?: 'above' | 'below' | 'start' | 'end';
  /** Alignment along the placement axis. Logical: start/end resolve against the popover's own inherited direction (RTL mirrors in pure CSS). */
  alignment?: 'start' | 'center' | 'end';
  /** Show delay in milliseconds. */
  delay?: number;
  /** Hide delay in milliseconds. */
  hideDelay?: number;
  /** When focus opens the tooltip: auto on a focusable trigger, judged when focus arrives; always on focus on the trigger or inside it; none on no focus (the deprecated never does the same; astryx upgrade rewrites it). */
  focusTrigger?:
    | 'auto'
    | 'always'
    | 'none'
    /** @deprecated Use `'none'`. `astryx upgrade` rewrites it. */
    | 'never';
  /** What a tap does where there is no hover. auto opens on tap unless the trigger performs an action of its own (a button, link, or form control), whose tap belongs to the control; an aria-disabled control performs none, so a tap on it opens its reason. always opens on every tap, for a button whose only job is to reveal the tooltip (the deprecated tap does the same; astryx upgrade rewrites it); for an info icon, use InfoTip. none never opens on touch. */
  touchTrigger?:
    | 'auto'
    | 'always'
    | 'none'
    /** @deprecated Use `'always'`. `astryx upgrade` rewrites it. */
    | 'tap';
  /** Enables or disables the tooltip triggers. */
  isEnabled?: boolean;
  /** Callback fired when tooltip visibility changes. Called with true when shown and false when hidden. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Whether the tooltip should be shown on mount. Still dismissible. */
  isDefaultOpen?: boolean;
  /** Controlled open state for the tooltip. Held closed, focus that would open it calls onOpenChange(true) and shows nothing; held open, Escape calls onOpenChange(false) and it stays. */
  isOpen?: boolean;
}

export const TOOLTIP_CONTRACT: ContractData = {
  name: 'Tooltip',
  baseTarget: 'trigger',
  core: {
    children: {kind: 'content', required: false},
    content: {kind: 'content', required: false},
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
    delay: {kind: 'number', required: false, default: 200},
    hideDelay: {kind: 'number', required: false, default: 0},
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
    onOpenChange: {kind: 'fn', required: false},
    isDefaultOpen: {kind: 'boolean', required: false},
    isOpen: {kind: 'boolean', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['anchorRef', 'hasHoverIndication'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
