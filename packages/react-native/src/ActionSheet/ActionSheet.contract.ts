// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/AlertDialog/AlertDialog.doc.mjs by A §1.2
// Added here:
// core has no action sheet (Apple HIG › Action sheets: the choices that follow an intentional action). Its names are
// core AlertDialog's — `isOpen`, `onOpenChange`, `title`, `description`, `cancelLabel` — with the choices as `actions`
// (each `label`, `onClick` and core Button's `destructive` as `variant`).
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the surface.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {OneOfPress} from '../internal/pressProps';

/**
 * One choice of the sheet.
 * @deprecated Use AlertDialogAction. Removed in 0.8.0.
 */
export type ActionSheetAction = {
  /** The choice's words, title case (Discard Draft). */
  label: string;
  /** `destructive` draws it in red (HIG: destructive choices on top). Default `default`. */
  variant?: 'default' | 'destructive';
  /** Runs after the sheet has closed: `onClick` or `onPress`, the same press (`onPress` runs when both are given). */
} & OneOfPress;

/**
 * ActionSheet core contract: shared by iOS and Android.
 * @deprecated Use AlertDialogActionsCoreProps (AlertDialog with actions). Removed in 0.8.0.
 */
export interface ActionSheetCoreProps extends AstryxSharedBaseProps {
  /** Whether the sheet is shown (core AlertDialog). */
  isOpen: boolean;
  /** Called with false when the sheet closes: a choice, Cancel, a swipe or a tap outside. */
  onOpenChange: (isOpen: boolean) => void;
  /** The choices, top to bottom; Cancel is added last. Put a destructive choice first. */
  actions: ReadonlyArray<ActionSheetAction>;
  /** A short question above the choices (optional; the HIG keeps it brief). */
  title?: string;
  /** One line of context under the title. */
  description?: string;
  /** The Cancel button's words. Defaults to the catalog's "Cancel". */
  cancelLabel?: string;
}

/** @deprecated ActionSheet is Alert Dialog's actions list. Removed in 0.8.0. */
export const ACTION_SHEET_CONTRACT: ContractData = {
  name: 'ActionSheet',
  baseTarget: 'container',
  core: {
    isOpen: {kind: 'boolean', required: true},
    onOpenChange: {kind: 'fn', required: true},
    actions: {kind: 'array', required: true},
    title: {kind: 'string', required: false},
    description: {kind: 'string', required: false},
    cancelLabel: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
