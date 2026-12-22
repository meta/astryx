// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for VisuallyHidden (rn-library.md section 4; A §1.2). Its contract is the `.contract.ts` beside it.
import type {LibraryPropSpec, RNAdditions} from '../contract/additions';

const isHeading: LibraryPropSpec = {
  type: {kind: 'boolean'},
  optional: true,
  doc: "The words are a heading (a screen's or a region's name): screen readers announce them as a heading and the headings rotor lands on them. The platform heading trait on the hidden Text itself; a Heading nested inside is dropped from the iOS accessibility tree.",
};

export const additions: RNAdditions = {
  name: 'VisuallyHidden',
  /** The screen-reader-only Text itself; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The words a screen reader reads: a string, or inline Text; one or many. Never a press target (core best practice). */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
  divergesFromUpstream: {
    isHeading:
      "Core's VisuallyHidden picks a heading element with the web-only `as` (h1–h6); native has no element choice, so this boolean gives the hidden words the platform heading trait",
  },
  libraryProps: {isHeading},
};
