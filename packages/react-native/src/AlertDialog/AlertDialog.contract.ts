// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/AlertDialog/AlertDialog.doc.mjs) with this library's additions (./AlertDialog.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   width (a union of different kinds has no Swift or Kotlin form)
// diverges from upstream:
//   onDismissed (Core has no after-close report; a next presentation (a picker after a sheet) must wait until the window is gone, not start at onOpenChange(false))
// library additions (core does not document them; offered on iOS and Android): onDismissed
// type overrides:
//   onOpenChange (doc type replaced by `(isOpen: boolean) => void`, DECISIONS A5)
//   onAction (doc type replaced by `() => void`, DECISIONS A5)
//   actionVariant (doc type replaced by `'primary' | 'secondary' | 'ghost' | 'destructive'`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** AlertDialog core contract: shared by iOS and Android. */
export interface AlertDialogCoreProps extends AstryxSharedBaseProps {
  /** Whether the dialog is open. */
  isOpen: boolean;
  /** Visibility change callback. */
  onOpenChange: (isOpen: boolean) => void;
  /** Dialog title. Linked via aria-labelledby. */
  title: string;
  /** Consequence description. Linked via aria-describedby. */
  description: string;
  /** Action button label. */
  actionLabel: string;
  /** Called when action button is clicked. Does NOT auto-close. */
  onAction: () => void;
  /** Cancel button label. */
  cancelLabel?: string;
  /** Action button variant. */
  actionVariant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  /** Shows loading spinner on the action button. */
  isActionLoading?: boolean;
  /** Renders alert dialog content inline without modal behavior. For documentation previews and showcases only. Not being a modal, the inline path renders role="group" instead of role="alertdialog". */
  isInline?: boolean;
  /** Called once the alert has fully left the screen (its window is gone), whatever closed it: its action or Cancel, back or escape, or `isOpen` set to false. Not called when it unmounts or while it is hidden (`isHidden`). Use `onDismissed` (not `onOpenChange(false)`) to present the next surface. */
  onDismissed?: () => void;
}

export const ALERT_DIALOG_CONTRACT: ContractData = {
  name: 'AlertDialog',
  baseTarget: 'container',
  core: {
    isOpen: {kind: 'boolean', required: true},
    onOpenChange: {kind: 'fn', required: true},
    title: {kind: 'string', required: true},
    description: {kind: 'string', required: true},
    actionLabel: {kind: 'string', required: true},
    onAction: {kind: 'fn', required: true},
    cancelLabel: {kind: 'string', required: false, default: 'Cancel'},
    actionVariant: {
      kind: 'enum',
      required: false,
      values: ['primary', 'secondary', 'ghost', 'destructive'],
      default: 'destructive',
    },
    isActionLoading: {kind: 'boolean', required: false},
    isInline: {kind: 'boolean', required: false, default: false},
    onDismissed: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['width'],
  divergesFromUpstream: ['onDismissed'],
  typeOverrides: ['onOpenChange', 'onAction', 'actionVariant'],
};
