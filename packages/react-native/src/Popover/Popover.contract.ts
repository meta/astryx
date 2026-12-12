// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Popover/Popover.doc.mjs) with this library's additions (./Popover.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   anchorRef (web element reference)
//   width (a union of different kinds has no Swift or Kotlin form)
//   role ("role" already means something else in web)
//   xstyle (web styling input)
// diverges from upstream:
//   triggerWidth (a table row or card wrapped in a Popover keeps its width: the web's anchor is a block element that takes its parent's width; here the trigger wrapper hugs by default (a button), and 'fill' stretches it like a block child)
//   sheetTitle (Core's sheet form is a hug BottomSheet with only a hidden name; a title draws a header row with the title and a Done button that closes it)
// library additions (core does not document them; offered on iOS and Android): triggerWidth, sheetTitle
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the trigger.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Popover core contract: shared by iOS and Android. */
export interface PopoverCoreProps extends AstryxSharedBaseProps {
  /** Trigger element. Must contain a <button> or [role="button"] element. */
  children?: React.ReactNode;
  /** Content to display inside the popover. */
  content: React.ReactNode;
  /** Position placement relative to the trigger. Logical: start/end resolve against the popover's own inherited direction, so RTL contexts mirror automatically in pure CSS. */
  placement?: 'above' | 'below' | 'start' | 'end';
  /** Alignment along the placement axis. Logical: start/end follow the popover's own inherited direction (RTL mirrors). */
  alignment?: 'start' | 'center' | 'end';
  /** Whether the popover is shown in controlled mode. */
  isOpen?: boolean;
  /** Callback fired when the popover visibility changes. */
  onOpenChange?: (isOpen: boolean) => void;
  /** When false, trigger interactions are ignored. */
  isEnabled?: boolean;
  /** Inner padding of the popover surface on the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10), matching the padding prop on Card and Stack. Pass 0 for a flush surface when the content owns its own edges, such as a list of rows or a header with a rule, and pad the content itself. The padding sits on the painted popover target, so a theme padding on that target replaces it. */
  padding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Accessible label for the popover dialog. A sheet without one is named by the trigger’s text. */
  label?: string;
  /** Whether a dialog-style popover sets aria-modal. Only applies when role is dialog. */
  isModal?: boolean;
  /** Whether to include a hidden close button for accessibility. */
  hasCloseButton?: boolean;
  /** Label for the hidden close button. */
  closeButtonLabel?: string;
  /** Whether to move focus into the popover when it opens. Focus enters the first genuine content control; dialogs with none fall back to the labeled surface. The generated fallback close control stays hidden until reached through keyboard navigation. Set to false for input-owned focus, inline showcases, or documentation previews. */
  hasAutoFocus?: boolean;
  /** Whether clicking outside dismisses the popover. Set to false for surfaces that stay open until explicitly dismissed, like onboarding coachmarks. */
  hasLightDismiss?: boolean;
  /** Whether pressing Escape dismisses the popover. Only takes full effect together with hasLightDismiss={false}, since native light dismiss also closes on Escape. */
  hasEscapeDismiss?: boolean;
  /** The surface that holds the content. 'popover' anchors it to the trigger, 'bottom-sheet' presents it in a modal BottomSheet labeled by label, and 'adaptive' uses the BottomSheet on a compact touch screen (a coarse pointer on a screen the theme counts as compact: narrower than its md width point or shorter than 500 px, so a phone in either orientation) and the anchored popover elsewhere. In a sheet, placement, alignment, width, role, isModal and hasAutoFocus do not apply, and xstyle, className and style style the sheet's panel; the sheet always light-dismisses (a tap outside it or a swipe down closes it, whatever hasLightDismiss says), Escape follows hasEscapeDismiss, and the fallback close stays hidden. The surface is chosen as it opens and kept until it closes. */
  presentation?: 'popover' | 'bottom-sheet' | 'adaptive';
  /** The trigger's width: 'hug' (default) keeps its own width, as a button; 'fill' stretches it across its parent, as the web's block anchor (a row or card that opens a popover). */
  triggerWidth?: 'hug' | 'fill';
  /** With presentation 'bottom-sheet' or 'adaptive' on a compact screen: a header row above the content with this title and a Done button that closes the sheet (the visible title; `label` stays the spoken name when given). */
  sheetTitle?: string;
}

export const POPOVER_CONTRACT: ContractData = {
  name: 'Popover',
  baseTarget: 'trigger',
  core: {
    children: {kind: 'content', required: false},
    content: {kind: 'content', required: true},
    placement: {
      kind: 'enum',
      required: false,
      values: ['above', 'below', 'start', 'end'],
      default: 'below',
    },
    alignment: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end'],
      default: 'start',
    },
    isOpen: {kind: 'boolean', required: false},
    onOpenChange: {kind: 'fn', required: false},
    isEnabled: {kind: 'boolean', required: false, default: true},
    padding: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
      default: 3,
    },
    label: {kind: 'string', required: false},
    isModal: {kind: 'boolean', required: false, default: true},
    hasCloseButton: {kind: 'boolean', required: false, default: true},
    closeButtonLabel: {
      kind: 'string',
      required: false,
      default: 'Close popover',
    },
    hasAutoFocus: {kind: 'boolean', required: false, default: true},
    hasLightDismiss: {kind: 'boolean', required: false, default: true},
    hasEscapeDismiss: {kind: 'boolean', required: false, default: true},
    presentation: {
      kind: 'enum',
      required: false,
      values: ['popover', 'bottom-sheet', 'adaptive'],
      default: 'popover',
    },
    triggerWidth: {kind: 'enum', required: false, values: ['hug', 'fill']},
    sheetTitle: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['anchorRef', 'width', 'role', 'xstyle'],
  divergesFromUpstream: ['triggerWidth', 'sheetTitle'],
  typeOverrides: [],
};
