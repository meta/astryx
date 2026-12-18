// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/Field/InputClearButton.tsx by A §1.2
// Core exports `InputClearButton(props: InputClearButtonProps)` with `label: string` (required: the contextual
// accessible name, such as "Clear Search"; the visible tooltip is always the localized generic "Clear"),
// `onClick: (e: React.MouseEvent<HTMLButtonElement>) => void` (required; a press, so its portable form takes no
// arguments, as upstream Button's `onClick`), `xstyle?: StyleXStyles` and `iconClassName?: string`
// (vendored at the pinned commit). The internal popup-aware variant
// (`InternalInputClearButton`, `onPointerDown`/`onClickCapture`) is not exported by the manifest and is not offered.
// web-only, not offered here: xstyle (web styling input), iconClassName (web styling input: class names on the glyph)
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** InputClearButton core contract: shared by iOS and Android. */
export interface InputClearButtonCoreProps extends AstryxSharedBaseProps {
  /** Contextual accessible name for the button, such as "Clear Search". The visible tooltip is always the localized generic "Clear". */
  label: string;
  /** Called on a press: the input clears its value and returns focus to itself. Core requires it; the component's props take `onPress` in its place (`InputClearButtonProps`). */
  onClick: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals. When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
}

export const INPUT_CLEAR_BUTTON_CONTRACT: ContractData = {
  name: 'InputClearButton',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    onClick: {kind: 'fn', required: true},
    onPress: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle', 'iconClassName'],
  divergesFromUpstream: ['onPress'],
  typeOverrides: [],
};
