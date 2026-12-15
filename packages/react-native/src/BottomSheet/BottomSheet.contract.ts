// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/BottomSheet/BottomSheet.doc.mjs) with this library's additions (./BottomSheet.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   finalFocusRef (web element reference)
//   sheetId (not offered: deprecated in core with BottomSheetSwitcher (core CHANGELOG 0.7.5), which this library does not offer; give each step its own BottomSheet with isOpen)
// diverges from upstream:
//   header (Core BottomSheet has no pinned header; content above the scrolling body that stays put)
//   detentIndex (Core BottomSheet keeps its stop internal and always opens at the tallest; the stop as an index, like UIKit's selectedDetentIdentifier)
//   onDetentChange (With detentIndex: reports a stop the person chose (drag or screen-reader adjust))
//   footer (Core's sheets pin their actions below the list in their own markup (TokenizerBottomSheet, PowerSearchBottomSheet); core BottomSheet has no footer slot)
//   onDismissAttempt (The native sheet host's blocked-dismissal report, on the drawn sheet too; core has no confirm-discard hook)
//   closeButton (A sheet whose header or content carries its own Close says so, and the library adds none (a screen reader heard two Close buttons))
//   onDismissed (Core has no after-close report; a next presentation (a picker after a sheet) must wait until the window is gone, not start at onOpenChange(false))
// library additions (core does not document them; offered on iOS and Android): closeButton, header, footer, detentIndex, onDetentChange, onDismissAttempt, onDismissed
// type overrides:
//   snapPoints (doc type replaced by `ReadonlyArray<number>`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   BottomSheetDismissAttemptEvent (src/BottomSheet/internal/close)
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {BottomSheetDismissAttemptEvent} from '../BottomSheet/internal/close';

/** BottomSheet core contract: shared by iOS and Android. */
export interface BottomSheetCoreProps extends AstryxSharedBaseProps {
  /** Whether a standalone sheet is open. Fully controlled; pair with onOpenChange. Omitted only inside the deprecated BottomSheetSwitcher, which drives its steps itself. */
  isOpen?: boolean;
  /** For a standalone sheet, called when it requests an open-state change. Automatic calls follow purpose: info dismisses on Escape, scrim click, or swipe; form dismisses on Escape only; required never dismisses implicitly. Omitted only inside the deprecated BottomSheetSwitcher, which drives its steps itself. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Controls implicit dismissal behavior, matching Dialog. info allows Escape, scrim click, and swipe-to-dismiss. form protects entered data by blocking scrim click and swipe while allowing Escape. required blocks every implicit dismissal path and uses role='alertdialog'. Explicit controls may still update the controlled state. Works for standalone and BottomSheetSwitcher-managed sheets. */
  purpose?: 'required' | 'form' | 'info';
  /** Accessible label for the sheet. Required; the sheet has no built-in heading to derive a name from. */
  label: string;
  /** Sheet content in a scrollable area. The named body is keyboard reachable while overflowing. Forward Tab entry may move directly to the first native link or button; input controls, composite widgets, and nested scroll areas retain the body stop. Shift+Tab from a delegated first child skips the body. Fitting content adds no body stop. The internal observed content box preserves block flow and percentage heights. If it includes a text-entry control that can bring up the mobile keyboard, use height='tall' and keep the sheet fully expanded while editing. */
  children: React.ReactNode;
  /** Internal padding of the sheet content using the spacing scale, matching Dialog. When omitted, uses the theme default for bottom sheets (--spacing-4 unless the theme sets padding on bottom-sheet). A lone Section child escapes the padding, and bleed children such as Table and Divider compensate against it. Use 0 for edge-to-edge content that supplies its own inset. Whatever the padding, the block-start inset is never less than the grab bar's height (--spacing-6), so resting content starts below the bar. */
  padding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** How tall the sheet is. Named budgets: 'hug' fits its content up to 92% of the viewport, 'capped' is a scrolling mid-height panel (~62%), and 'tall' is a pinned near-full panel (~92%) for content that streams in. Or pass a number (px) / CSS length for a custom budget. Give snapPoints to let the user drag between heights. On shorter viewports the sheet fills the available height. Only a fully expanded 'tall' sheet provides mobile-keyboard accommodation: it stays put and scrolls each focused control above the keyboard. Hug, Capped, numeric and CSS-length heights never do, and a Tall sheet stops doing it the moment the user drags it to a shorter detent, resuming when they drag it back. Outside that state the sheet neither moves nor adds keyboard scroll space. A TextInput, TextArea or NumberInput in it is scrolled above the keyboard by a scroller in the sheet when that scroller can bring it there; otherwise the page brings it into view, which on iOS can shift the whole page. In Firefox for Android, where the page cannot scroll further, the field can stay under the keyboard. This accommodation applies where the visual viewport shrinks for the keyboard, as in Safari on iOS, Firefox for Android and Chrome on Android, where the sheet places the focused control just above the keyboard as it comes up, and the control rides the rest of Gboard’s slide up, and the slide down after it loses focus; a hide Chrome reports late, such as Back, rides down from Chrome’s report (`astryx docs browser-support`). Native values: `hug` is the web's `"hug"`, `capped` is the web's `"capped"`, `tall` is the web's `"tall"`. */
  height?: 'hug' | 'capped' | 'tall';
  /** Extra heights the sheet can rest at when dragged; its own height is always the tallest stop, and omitting this gives a sheet that only opens and closes. Each stop is the sheet's visible height: a number is a viewport fraction (0.5 is half the screen), '50%' the same in CSS, '320px' an absolute length. A stop of a quarter of the sheet or less is a peek: it slides away instead of reflowing, and thins the scrim. */
  snapPoints?: ReadonlyArray<number>;
  /** For a standalone BottomSheet, whether to render a scrim, the semi-transparent overlay that covers and blocks the background. true (default) uses showModal(): top layer, native focus containment, ::backdrop scrim, body scroll lock, and tap-scrim-to-dismiss when purpose='info', with the background inert. A scrim sheet also takes part in stacking (see Stacking below). false presents the sheet in the top layer as a manual popover (below the Popover API support floor, show() in page stacking order as a reduced fallback) with no scrim, no focus trap and no scroll lock, leaving the page behind interactive and scrollable; a no-scrim sheet neither stacks nor is stacked on, but no-scrim steps replace each other with the same handoff. A no-scrim sheet shown while a modal (a scrim sheet or a Dialog) that does not contain it is open is inert under that modal and stays beneath it (show(), no page-level z-index) until that modal has gone, then enters the top layer; a modal mid-exit counts as gone, and rendered inside the modal the sheet enters the top layer at once. In a multi-step flow, set hasScrim the same on every step. */
  hasScrim?: boolean;
  /** The sheet's Close button: `auto` (default; the library's, drawn beside the grabber on a header-less `info` sheet, otherwise only for screen readers, per `purpose`), `hidden` (the content ends in its own dismiss such as a Cancel row: no drawn Close, the screen-reader one stays; was `hasCloseButton={false}`) or `own` (the sheet's header or content has its own Close: the library adds none, not even for screen readers, so a screen reader hears one Close). The escape gesture and Android back still dismiss as `purpose` allows. Replaces `hasCloseButton`. */
  closeButton?: 'auto' | 'hidden' | 'own';
  /** Pinned content above the scrolling body (a search field, a title row): it stays in place while the body scrolls, and a vertical drag on it moves the sheet like a drag on the grabber. */
  header?: React.ReactNode;
  /** Pinned content below the scrolling body (a sheet's actions, as core's Tokenizer and PowerSearch sheets pin Clear all and Save): it stays in place while the body scrolls and takes the bottom safe-area inset. */
  footer?: React.ReactNode;
  /** The stop the sheet rests at, as an index into its stops tallest first: 0 is the full `height`, then each snap point below it, taller first (stops closer than a few points merge). The sheet opens there and moves when it changes; a drag or a screen reader's adjust settles where the person chose and reports it through onDetentChange (as UIKit's selectedDetentIdentifier). Omitted: the sheet opens at its first snap point (the stop nearest snapPoints[0], as UIKit opens at the first detent listed), or at its full height without snap points. */
  detentIndex?: number;
  /** Called with the stop index (tallest first) when the person moves the sheet to another stop: a drag, a fling or a screen reader's adjust; not when detentIndex moves it. */
  onDetentChange?: (index: number) => void;
  /** Called when the person tries to dismiss a sheet its purpose keeps open (a `form` or `required` sheet), with how (`event.reason`): `swipe` (a swipe down past the dismiss line, which rubber-bands back), `scrim` (a tap outside), `escape` (VoiceOver's two-finger scrub) or `back` (Android or system back). Use it to ask whether to discard a draft (an action sheet: Discard / Keep editing). With it, a body drag can make that attempt even on a sheet without snap points. The native sheet forwards the presentation host's attempt reason (today `swipe` or `escape`; never `scrim` or `back`), the drawn sheet reports all four. */
  onDismissAttempt?: (event: BottomSheetDismissAttemptEvent) => void;
  /** Called once the sheet has fully left the screen (its window is gone), whatever closed it: a swipe, Close, the scrim, back or escape, or `isOpen` set to false. Not called when the sheet unmounts, while it is hidden (`isHidden`), or while a replacing sheet keeps it beneath. Use `onDismissed` (not `onOpenChange(false)`) to present the next surface. */
  onDismissed?: () => void;
}

/** BottomSheet ios contract: offered only in the ios view. */
export interface BottomSheetIOSProps {
  /** Which sheet presents the content. 'auto' (default): the system sheet (UIKit's sheet presentation) when the app provides a native sheet host, else the drawn sheet. 'native': the same, warning in development when no host is available. 'drawn': always this library's own sheet. */
  presentation?: 'auto' | 'native' | 'drawn';
}

export const BOTTOM_SHEET_CONTRACT: ContractData = {
  name: 'BottomSheet',
  baseTarget: 'container',
  core: {
    isOpen: {kind: 'boolean', required: false},
    onOpenChange: {kind: 'fn', required: false},
    purpose: {
      kind: 'enum',
      required: false,
      values: ['required', 'form', 'info'],
      default: 'info',
    },
    label: {kind: 'string', required: true},
    children: {kind: 'content', required: true},
    padding: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    height: {
      kind: 'enum',
      required: false,
      values: ['hug', 'capped', 'tall'],
      default: 'capped',
    },
    snapPoints: {kind: 'array', required: false},
    hasScrim: {kind: 'boolean', required: false, default: true},
    closeButton: {
      kind: 'enum',
      required: false,
      values: ['auto', 'hidden', 'own'],
    },
    header: {kind: 'content', required: false},
    footer: {kind: 'content', required: false},
    detentIndex: {kind: 'number', required: false},
    onDetentChange: {kind: 'fn', required: false},
    onDismissAttempt: {kind: 'fn', required: false},
    onDismissed: {kind: 'fn', required: false},
  },
  platforms: {ios: ['presentation'], android: []},
  projections: {height: {hug: 'hug', capped: 'capped', tall: 'tall'}},
  webOnly: ['finalFocusRef', 'sheetId'],
  divergesFromUpstream: [
    'header',
    'detentIndex',
    'onDetentChange',
    'footer',
    'onDismissAttempt',
    'closeButton',
    'onDismissed',
  ],
  typeOverrides: ['snapPoints'],
};
