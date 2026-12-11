// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {AlertDialog, type AlertDialogClassicProps} from './AlertDialog';
import {ALERT_DIALOG_CONTRACT} from './AlertDialog.contract';

const REQUIRED = {
  title: 'Delete item?',
  description: 'This action cannot be undone.',
  actionLabel: 'Delete',
};

export const examples = defineExamples<AlertDialogClassicProps>({
  name: 'AlertDialog',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Core tracks the two actions as one pointer group (the highlight follows the finger between them and the release runs the action under it); here each button tracks its own press.',
    },
    {
      kind: 'missing',
      text: 'Cancel takes initial focus by a screen-reader focus event sent after the modal opens (useAccessibilityFocus); whether it lands after the system Modal moves focus itself is not measured on a device. The inline form moves no focus.',
    },
    {
      kind: 'platform',
      text: 'The dialog is not named or described by its title and description (no aria-labelledby/-describedby in React Native); both are read as elements.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Inline preview',
      props: {
        ...REQUIRED,
        ...seed<AlertDialogClassicProps>('AlertDialog', ALERT_DIALOG_CONTRACT),
      },
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue('isOpen', true);
        return (
          <AlertDialog
            {...REQUIRED}
            {...props}
            isOpen={isOpen ?? true}
            onOpenChange={setOpen}
            onAction={() => setOpen(false)}
          />
        );
      },
    },
    {
      id: 'confirm-delete',
      title: 'Confirm a deletion',
      description:
        'The action does not close the dialog on its own; the caller closes it when the work is done.',
      props: {...REQUIRED},
      source: [
        '<>',
        '  <Button',
        '    label="Delete item"',
        '    variant="destructive"',
        '    onClick={() => …}',
        '  />',
        '  <AlertDialog',
        '    title="Delete item?"',
        '    description="This action cannot be undone."',
        '    actionLabel="Delete"',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '    onAction={() => …}',
        '  />',
        '</>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue('isOpen', false);
        return (
          <View>
            <Button
              label="Delete item"
              variant="destructive"
              onClick={() => setOpen(true)}
            />
            <AlertDialog
              {...REQUIRED}
              {...props}
              isOpen={isOpen ?? false}
              onOpenChange={setOpen}
              onAction={() => setOpen(false)}
            />
          </View>
        );
      },
    },
  ],
  stories: [
    {id: 'loading', label: 'Loading', props: {isActionLoading: true}},
    {
      id: 'custom-cancel',
      label: 'Custom cancel label',
      props: {cancelLabel: 'Keep item'},
    },
    {
      id: 'confirm-delete-open',
      label: 'Confirm a deletion, open',
      example: 'confirm-delete',
      props: {isOpen: true},
    },
    {
      id: 'action-primary',
      label: 'Primary action',
      props: {
        title: 'Publish changes?',
        description: 'Everyone with the link will see the new version.',
        actionLabel: 'Publish',
        actionVariant: 'primary',
      },
    },
    {
      id: 'action-secondary',
      label: 'Secondary action',
      props: {
        title: 'Leave the call?',
        description: 'You can rejoin from the invite.',
        actionLabel: 'Leave',
        actionVariant: 'secondary',
      },
    },
    {
      id: 'action-ghost',
      label: 'Ghost action',
      props: {
        title: 'Skip the tour?',
        description: 'You can start it again from Help.',
        actionLabel: 'Skip',
        actionVariant: 'ghost',
      },
    },
    {
      id: 'long-text',
      label: 'Long title and description',
      props: {
        title:
          'Delete the shared project folder and every document, comment and version history entry inside it?',
        description:
          'Everyone you shared this folder with loses access immediately. Files that were downloaded to their devices stay there, but nothing syncs again and the version history cannot be restored by support.',
      },
    },
    {
      id: 'long-labels',
      label: 'Long button labels',
      props: {
        actionLabel:
          'Delete everything permanently and sign out of all devices',
        cancelLabel: 'Keep my account and go back to settings',
      },
    },
    {
      id: 'loading-long-label',
      label: 'Loading with a long action label',
      props: {
        isActionLoading: true,
        actionLabel:
          'Delete everything permanently and sign out of all devices',
      },
    },
    {
      id: 'empty-description',
      label: 'Empty description',
      props: {description: ''},
    },
    {
      id: 'unbroken-word',
      label: 'Unbroken file name',
      props: {
        title: 'Delete this file?',
        description:
          'quarterly-financial-report-final-v12-reviewed-approved-signed-2026-11-07-backup-copy.xlsx',
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      props: {
        title: '删除此项目？',
        description: 'مرحبا بالعالم — لا يمكن التراجع عن هذا الإجراء.',
        actionLabel: '删除',
        cancelLabel: 'إلغاء',
      },
    },
    {
      id: 'short-words',
      label: 'One-word title and description',
      props: {
        title: 'Delete?',
        description: 'Sure?',
        actionLabel: 'OK',
        cancelLabel: 'No',
      },
    },
    {
      id: 'modal-open',
      label: 'Modal, open',
      example: 'confirm-delete',
      props: {
        isOpen: true,
        actionVariant: 'destructive',
        isActionLoading: true,
      },
    },
  ],
});
