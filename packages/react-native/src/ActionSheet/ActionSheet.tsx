// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ActionSheet — deprecated: Alert Dialog's actions list (`<AlertDialog actions={…} />`) shows the same sheet.
 * @input isOpen, onOpenChange, actions ({label, onClick, variant}), title, description, cancelLabel; id/isHidden
 * @output exactly what AlertDialog shows with `actions`: iOS the system action sheet (or a drawn hugging BottomSheet),
 *   Android one choice a Material 3 dialog and two or more a bottom sheet of Buttons
 * @position Above a sheet whose dismissal it guards (BottomSheet `onDismissAttempt`), or after any intentional action
 * RN/system control: `UIAlertController` through the action sheet host; else library BottomSheet, AlertDialog and
 *   Button.
 * Composition: the props pass through unchanged; the inspector lists it as ActionSheet.
 */
import React from 'react';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {AlertDialog} from '../AlertDialog/AlertDialog';
import {ActionSheetSurface} from '../AlertDialog/internal/actionSheet';
import type {RNBaseProps} from '../contract/base';
import type {ActionSheetCoreProps} from './ActionSheet.contract';

/** @deprecated Use AlertDialogActionsProps (AlertDialog with `actions`). Removed in 0.8.0. */
export type ActionSheetProps = ActionSheetCoreProps & RNBaseProps;

/**
 * @deprecated Use AlertDialog with `actions`: `<AlertDialog isOpen={…} onOpenChange={…} actions={[{label: 'Delete',
 * variant: 'destructive', onClick}]} />`. The same props, the same sheet. Removed in 0.8.0.
 */
export function ActionSheet(props: ActionSheetProps): React.JSX.Element | null {
  const {...base} = props;
  useInspectable('ActionSheet', base);
  return (
    <ActionSheetSurface
      {...base}
      inspectName="ActionSheet"
      Dialog={AlertDialog}
    />
  );
}

ActionSheet.astryxPart = 'ActionSheet';
