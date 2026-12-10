// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'BottomSheet',

  baseTarget: 'container',
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
  projections: {height: {hug: 'hug', capped: 'capped', tall: 'tall'}},
  /** Removed here with BottomSheetSwitcher, following core's deprecation (core CHANGELOG 0.7.5; api-report `@deprecated`). */
  webOnly: {
    sheetId:
      'not offered: deprecated in core with BottomSheetSwitcher (core CHANGELOG 0.7.5), which this library removed; give each step its own BottomSheet with isOpen',
  },
  /** The portable arm of core's `ReadonlyArray<number | string>` (DECISIONS I2): viewport fractions; '<n>%' and '<n>px' strings are not offered. */
  typeOverrides: {snapPoints: 'ReadonlyArray<number>'},
  divergesFromUpstream: {
    header:
      'Core BottomSheet has no pinned header; content above the scrolling body that stays put',
    detentIndex:
      "Core BottomSheet keeps its stop internal and always opens at the tallest; the stop as an index, like UIKit's selectedDetentIdentifier",
    onDetentChange:
      'With detentIndex: reports a stop the person chose (drag or screen-reader adjust)',
    footer:
      "Core's sheets pin their actions below the list in their own markup (TokenizerBottomSheet, PowerSearchBottomSheet); core BottomSheet has no footer slot",
    onDismissAttempt:
      "The native sheet host's blocked-dismissal report, on the drawn sheet too; core has no confirm-discard hook",
    hasCloseButton:
      'Core BottomSheet draws no Close; here a header-less info sheet draws one beside the grabber, and a sheet whose content ends in its own Cancel turns it off',
    closeButton:
      'A sheet whose header or content carries its own Close says so, and the library adds none (a screen reader heard two Close buttons)',
    onDismissed:
      'Core has no after-close report; a next presentation (a picker after a sheet) must wait until the window is gone, not start at onOpenChange(false)',
  },
  libraryProps: {
    closeButton: {
      type: {kind: 'enum', values: ['auto', 'hidden', 'own']},
      optional: true,
      doc: "The sheet's Close button: `auto` (default; the library's, drawn beside the grabber on a header-less `info` sheet, otherwise only for screen readers, per `purpose`), `hidden` (the content ends in its own dismiss such as a Cancel row: no drawn Close, the screen-reader one stays; was `hasCloseButton={false}`) or `own` (the sheet's header or content has its own Close: the library adds none, not even for screen readers, so a screen reader hears one Close). The escape gesture and Android back still dismiss as `purpose` allows. Replaces `hasCloseButton`.",
    },
    hasCloseButton: {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'Deprecated: use `closeButton` (`hasCloseButton={false}` is `closeButton="hidden"`; `closeButton` wins when both are given). Whether an `info` sheet without a `header` draws a Close button beside the grabber (default true): a visible way out besides the swipe and the scrim tap. Pass false when the content already ends in its own dismiss (a Cancel row, a confirm\'s Cancel); Close then stays only for screen readers. A sheet with a `header` owns its toolbar and draws no Close; `form` sheets show Close only while a screen reader runs, `required` sheets never.',
    },
    header: {
      type: {kind: 'content'},
      optional: true,
      doc: 'Pinned content above the scrolling body (a search field, a title row): it stays in place while the body scrolls, and a vertical drag on it moves the sheet like a drag on the grabber.',
    },
    footer: {
      type: {kind: 'content'},
      optional: true,
      doc: "Pinned content below the scrolling body (a sheet's actions, as core's Tokenizer and PowerSearch sheets pin Clear all and Save): it stays in place while the body scrolls and takes the bottom safe-area inset.",
    },
    detentIndex: {
      type: {kind: 'number'},
      optional: true,
      doc: "The stop the sheet rests at, as an index into its stops tallest first: 0 is the full `height`, then each snap point below it, taller first (stops closer than a few points merge). The sheet opens there and moves when it changes; a drag or a screen reader's adjust settles where the person chose and reports it through onDetentChange (as UIKit's selectedDetentIdentifier). Omitted: the sheet opens at its first snap point (the stop nearest snapPoints[0], as UIKit opens at the first detent listed), or at its full height without snap points.",
    },
    onDetentChange: {
      type: {kind: 'fn', args: [{kind: 'number'}]},
      params: ['index'],
      optional: true,
      doc: "Called with the stop index (tallest first) when the person moves the sheet to another stop: a drag, a fling or a screen reader's adjust; not when detentIndex moves it.",
    },
    onDismissAttempt: {
      type: {
        kind: 'fn',
        args: [{kind: 'named', name: 'BottomSheetDismissAttemptEvent'}],
      },
      params: ['event'],
      optional: true,
      doc: "Called when the person tries to dismiss a sheet its purpose keeps open (a `form` or `required` sheet), with how (`event.reason`): `swipe` (a swipe down past the dismiss line, which rubber-bands back), `scrim` (a tap outside), `escape` (VoiceOver's two-finger scrub) or `back` (Android or system back). Use it to ask whether to discard a draft (an action sheet: Discard / Keep editing). With it, a body drag can make that attempt even on a sheet without snap points. The native sheet forwards the presentation host's attempt reason (today `swipe` or `escape`; never `scrim` or `back`), the drawn sheet reports all four.",
    },
    onDismissed: {
      type: {kind: 'fn', args: []},
      params: [],
      optional: true,
      doc: 'Called once the sheet has fully left the screen (its window is gone), whatever closed it: a swipe, Close, the scrim, back or escape, or `isOpen` set to false. Not called when the sheet unmounts, while it is hidden (`isHidden`), or while a replacing sheet keeps it beneath. Use `onDismissed` (not `onOpenChange(false)`) to present the next surface.',
    },
  },
  typeImports: {
    BottomSheetDismissAttemptEvent: 'BottomSheet/internal/close',
  },
  platforms: {
    ios: {
      // Which sheet presents the content: UIKit's own (through a native sheet host provider), this library's drawn
      // sheet, or the system sheet when a host is available (`auto`, the default). See BottomSheet.shared.tsx.
      presentation: {
        type: {kind: 'enum', values: ['auto', 'native', 'drawn']},
        optional: true,
        doc: "Which sheet presents the content. 'auto' (default): the system sheet (UIKit's sheet presentation) when the app provides a native sheet host, else the drawn sheet. 'native': the same, warning in development when no host is available. 'drawn': always this library's own sheet.",
      },
    },
  },
};
