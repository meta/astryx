// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TableRow (rn-library.md section 4; authored by A §1.2: upstream has no components/TableRow.ts).
// Its contract is the `.contract.ts` beside it. The press and selection props are library additions: the web's row
// activation lives in a hover-card hook and selection in a plugin; here a row is a button that opens
// the line's details with the row's words as its label, value and hint.
import type {RNAdditions} from '../contract/additions';
import {
  ACCESSIBILITY_HINT_DOC,
  ACCESSIBILITY_LABEL_DOC,
} from '../internal/accessibleNameOverride';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'TableRow',
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {
    children: 'the row’s cells, as on the web',
    onClick: 'a press, as in Compose',
    accessibilityLabel: "the spoken name, as React Native's accessibilityLabel",
    accessibilityHint:
      "the spoken result of pressing, as React Native's accessibilityHint",
    onPress: ON_PRESS_SAME_MEANING,
  },
  divergesFromUpstream: {
    onPress: ON_PRESS_REASON,
    onClick:
      "A body row that opens its details; core attaches a detail card through a web-only hook (core's event name, as Item's onClick)",
    isSelected:
      "The selected wash and state core's selection plugin gives a row",
    isChecked:
      'A pressable row inside a multiple selection carries the checkbox’s state, since its checkbox is not reachable from the row element',
    onCheckedChange:
      'The "Select row" accessibility action of a pressable row inside a multiple selection',
    accessibilityLabel:
      'A pressable row is one element; its name is the caller’s, else the row’s composed cell words',
    accessibilityValue:
      'The other cells’ words, read as the row’s accessibility value',
    accessibilityHint: 'What pressing the row does',
  },
  libraryProps: {
    onPress: ON_PRESS_PROP,
    onClick: {
      type: {kind: 'fn', args: []},
      optional: true,
      doc: 'Body rows: called when the row is pressed. The row becomes one button element (the row press model: iOS fill, Android ripple) named accessibilityLabel, else the composed "Column: words" of its cells. A control inside a pressable row is not reachable by screen readers.',
    },
    isSelected: {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'Body rows: the muted accent wash and the selected accessibility state. Default false.',
    },
    isChecked: {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'Pressable body rows in a multiple selection: the checked accessibility state (the checkbox inside the row is not reachable from the row element). Omitted: no checked state.',
    },
    onCheckedChange: {
      type: {kind: 'fn', args: [{kind: 'boolean'}]},
      params: ['isChecked'],
      optional: true,
      doc: 'Pressable body rows: offers a "Select row" accessibility action (the rotor / actions menu) that calls this with the opposite of isChecked, so a screen reader can select the row without reaching its checkbox.',
    },
    accessibilityLabel: {
      type: {kind: 'string'},
      optional: true,
      doc: ACCESSIBILITY_LABEL_DOC,
    },
    accessibilityValue: {
      type: {kind: 'string'},
      optional: true,
      doc: 'Spoken after the name of a pressable row: the row’s other cells ("Design, 3 × $40.00, $120.00").',
    },
    accessibilityHint: {
      type: {kind: 'string'},
      optional: true,
      doc: ACCESSIBILITY_HINT_DOC,
    },
  },
};
