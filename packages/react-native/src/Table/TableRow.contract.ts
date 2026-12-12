// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Table/TableRow.doc.mjs) with this library's additions (./TableRow.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
//   onClick (A body row that opens its details; core attaches a detail card through a web-only hook (core's event name, as Item's onClick))
//   isSelected (The selected wash and state core's selection plugin gives a row)
//   isChecked (A pressable row inside a multiple selection carries the checkbox’s state, since its checkbox is not reachable from the row element)
//   onCheckedChange (The "Select row" accessibility action of a pressable row inside a multiple selection)
//   accessibilityLabel (A pressable row is one element; its name is the caller’s, else the row’s composed cell words)
//   accessibilityValue (The other cells’ words, read as the row’s accessibility value)
//   accessibilityHint (What pressing the row does)
// library additions (core does not document them; offered on iOS and Android): onPress, onClick, isSelected, isChecked, onCheckedChange, accessibilityLabel, accessibilityValue, accessibilityHint
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** TableRow core contract: shared by iOS and Android. */
export interface TableRowCoreProps extends AstryxSharedBaseProps {
  /** Row cell elements. */
  children: React.ReactNode;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** Body rows: called when the row is pressed. The row becomes one button element (the row press model: iOS fill, Android ripple) named accessibilityLabel, else the composed "Column: words" of its cells. A control inside a pressable row is not reachable by screen readers. */
  onClick?: () => void;
  /** Body rows: the muted accent wash and the selected accessibility state. Default false. */
  isSelected?: boolean;
  /** Pressable body rows in a multiple selection: the checked accessibility state (the checkbox inside the row is not reachable from the row element). Omitted: no checked state. */
  isChecked?: boolean;
  /** Pressable body rows: offers a "Select row" accessibility action (the rotor / actions menu) that calls this with the opposite of isChecked, so a screen reader can select the row without reaching its checkbox. */
  onCheckedChange?: (isChecked: boolean) => void;
  /** The spoken name, in place of the label (React Native's accessibilityLabel): VoiceOver and TalkBack read it instead. Use it to tell apart buttons with the same visible words (two Approve buttons: "Approve Ana's request"). Voice Control users say the words they see, so keep the visible label in it, at its start (WCAG 2.5.3, Label in Name); a development warning names one that leaves them out. */
  accessibilityLabel?: string;
  /** Spoken after the name of a pressable row: the row’s other cells ("Design, 3 × $40.00, $120.00"). */
  accessibilityValue?: string;
  /** What pressing does, spoken after the name (React Native's accessibilityHint), in place of the hint the tooltip gives. Keep it short; it does not name the control. */
  accessibilityHint?: string;
}

export const TABLE_ROW_CONTRACT: ContractData = {
  name: 'TableRow',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    onPress: {kind: 'fn', required: false},
    onClick: {kind: 'fn', required: false},
    isSelected: {kind: 'boolean', required: false},
    isChecked: {kind: 'boolean', required: false},
    onCheckedChange: {kind: 'fn', required: false},
    accessibilityLabel: {kind: 'string', required: false},
    accessibilityValue: {kind: 'string', required: false},
    accessibilityHint: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [
    'onPress',
    'onClick',
    'isSelected',
    'isChecked',
    'onCheckedChange',
    'accessibilityLabel',
    'accessibilityValue',
    'accessibilityHint',
  ],
  typeOverrides: [],
};
