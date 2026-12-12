// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for LayoutPanel (rn-library.md section 4; authored by A §1.2: upstream has no components/LayoutPanel.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'LayoutPanel',
  baseTarget: 'container',
  doc: {file: 'Layout/LayoutPanel'},
  slots: {children: 'content', label: 'text'},
  sameMeaning: {children: "the component's content, as on the web"},
  /** Core's `number | string` mixes kinds and would be web-only; the dp number is kept, CSS lengths stay web-only. */
  /** Core's `ResizableRegion | ResizableProps` mixes named types; the props form (useResizable's props) is kept. */
  typeOverrides: {width: 'number', resizable: 'ResizableProps'},
  /** Core's `resizable` (useResizable's props): the hook drives the panel width. */
  typeImports: {ResizableProps: 'Resizable/ResizeHandle.contract'},
  divergesFromUpstream: {
    resizable:
      "offered here (for a resizable sidebar): the panel's width follows useResizable's size (0 when collapsed); the adjacent ResizeHandle is the one adjustable element whose increment/decrement actions step it, so the panel adds no second resize control",
  },
};
