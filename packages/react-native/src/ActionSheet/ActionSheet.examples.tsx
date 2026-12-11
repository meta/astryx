// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import {useFilePicker} from '../platform/capabilities/useFilePicker';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {defineExamples} from '../examples/defineExamples';
import {withoutProps} from '../examples/stories';
import {ActionSheet, type ActionSheetProps} from './ActionSheet';

const noop = () => undefined;

/** A button that opens the sheet; the sheet closes itself on a choice or Cancel. */
function Opener({
  props,
  label,
}: {
  props: Partial<ActionSheetProps>;
  label: string;
}): React.JSX.Element {
  const [isOpen, setOpen] = React.useState(props.isOpen ?? false);
  return (
    <View>
      <Button label={label} variant="secondary" onClick={() => setOpen(true)} />
      <ActionSheet
        {...props}
        actions={props.actions ?? []}
        isOpen={isOpen}
        onOpenChange={setOpen}
      />
    </View>
  );
}

/** An action that opens the photo picker: the picker waits until the sheet has left (a picker asked for during the dismissal is never shown). */
function PhotoSource(props: Partial<ActionSheetProps>): React.JSX.Element {
  const picker = useFilePicker();
  const [isOpen, setOpen] = React.useState(false);
  const [picked, setPicked] = React.useState('');
  const pick = (source: 'photos' | 'files') => {
    picker
      .pick({
        source,
        isMultiple: false,
        limit: 1,
        media: 'images',
        mimeTypes: ['image/*'],
        extensions: [],
      })
      .then(
        result => {
          if (result.ok) setPicked(result.files[0]?.name ?? '');
        },
        () => undefined,
      );
  };
  return (
    <VStack gap={2} hAlign="center">
      <Button
        label="Add photo"
        variant="secondary"
        icon="photo"
        onClick={() => setOpen(true)}
      />
      <ActionSheet
        {...props}
        actions={[
          {label: 'Photo Library', onClick: () => pick('photos')},
          {label: 'Choose File', onClick: () => pick('files')},
        ]}
        isOpen={isOpen}
        onOpenChange={setOpen}
      />
      {picked !== '' ? (
        <Text type="supporting" color="secondary">
          {picked}
        </Text>
      ) : null}
    </VStack>
  );
}

export const examples = defineExamples<ActionSheetProps>({
  name: 'ActionSheet',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Core has no action sheet; the names are core AlertDialog’s with the choices as `actions`.',
    },
    {
      kind: 'missing',
      text: 'iOS shows the system action sheet (UIAlertController) only with an action sheet host (the platform package’s nativeActionSheet); elsewhere it is a drawn hugging sheet. The system sheet cannot be closed from code once shown.',
    },
    {
      kind: 'missing',
      text: 'Android: one choice is the Material 3 dialog; two or more are a drawn modal bottom sheet of buttons (Android has no action sheet). No icons on the choices.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Discard a draft',
      description:
        'The choice that follows an intentional action: the destructive choice first, Cancel last.',
      props: {
        title: 'Discard this draft?',
        actions: [
          {label: 'Discard Draft', variant: 'destructive', onClick: noop},
        ],
        cancelLabel: 'Keep Editing',
      },
      source: [
        '<View>',
        '  <Button',
        '    label="Close draft"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <ActionSheet',
        '    title="Discard this draft?"',
        '    actions={[',
        '      {',
        '        label: "Discard Draft",',
        '        variant: "destructive",',
        '        onClick: () => …,',
        '      },',
        '    ]}',
        '    cancelLabel="Keep Editing"',
        '    isOpen={false}',
        '    onOpenChange={setOpen}',
        '  />',
        '</View>',
      ].join('\n'),
      render: props => <Opener props={props} label="Close draft" />,
    },
    {
      id: 'several',
      title: 'Several choices',
      description:
        'Two or more choices with a line of context; on Android they are a modal bottom sheet.',
      props: {
        title: 'Photo',
        description: 'Choose what to do with this photo.',
        actions: [
          {label: 'Delete Photo', variant: 'destructive', onClick: noop},
          {label: 'Save to Files', onClick: noop},
          {label: 'Share…', onClick: noop},
        ],
      },
      source: [
        '<View>',
        '  <Button',
        '    label="Photo options"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <ActionSheet',
        '    title="Photo"',
        '    description="Choose what to do with this photo."',
        '    actions={[',
        '      {',
        '        label: "Delete Photo",',
        '        variant: "destructive",',
        '        onClick: () => …,',
        '      },',
        '      {',
        '        label: "Save to Files",',
        '        onClick: () => …,',
        '      },',
        '      {',
        '        label: "Share…",',
        '        onClick: () => …,',
        '      },',
        '    ]}',
        '    isOpen={false}',
        '    onOpenChange={setOpen}',
        '  />',
        '</View>',
      ].join('\n'),
      render: props => <Opener props={props} label="Photo options" />,
    },
    {
      id: 'then-picker',
      title: 'An action that opens a picker',
      description: 'The picker opens once the sheet has gone.',
      props: {},
      source: [
        '<VStack gap={2} hAlign="center">',
        '  <Button',
        '    label="Add photo"',
        '    variant="secondary"',
        '    icon="photo"',
        '    onClick={() => setIsOpen(true)}',
        '  />',
        '  <ActionSheet',
        "    actions={[{label: 'Photo Library', onClick: () => …}, {label: 'Choose File', onClick: () => …}]}",
        '    isOpen={isOpen}',
        '    onOpenChange={setIsOpen}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => <PhotoSource {...props} />,
    },
  ],
  stories: [
    {id: 'open', label: 'Open', props: {isOpen: true}},
    {
      id: 'several-open',
      label: 'Several choices, open',
      example: 'several',
      props: {isOpen: true},
    },
    {
      id: 'long-title',
      label: 'Long title and description',
      props: {
        isOpen: true,
        title:
          'Discard the draft you started writing this morning, including the photos and the location you attached?',
        description:
          'The draft is only stored on this phone, so once it is discarded it cannot be recovered from another device or from the web.',
      },
    },
    {
      id: 'long-action-label',
      label: 'Long choice labels',
      props: {
        isOpen: true,
        actions: [
          {
            label:
              'Discard Draft and Remove All Attached Photos, Videos and Location Tags',
            variant: 'destructive',
            onClick: noop,
          },
          {
            label:
              'Save Draft to Files So You Can Finish It Later on Another Device',
            onClick: noop,
          },
        ],
        cancelLabel:
          'Keep Editing This Draft Without Saving or Discarding Anything Yet',
      },
    },
    {
      id: 'unbroken-description',
      label: 'Unbroken URL in the description',
      example: 'several',
      props: {
        isOpen: true,
        description:
          'https://photos.example.com/library/albums/2026-summer-holiday/IMG_20260714_183205_HDR_portrait_original.heic',
      },
    },
    {
      id: 'no-title',
      label: 'No title or description',
      example: 'several',
      props: {isOpen: true},
      render: props => (
        <Opener
          props={withoutProps(props, 'title', 'description')}
          label="Photo options"
        />
      ),
    },
    {
      id: 'cancel-only',
      label: 'No choices, Cancel only',
      props: {
        isOpen: true,
        actions: [],
        title: 'Nothing to do with this draft',
      },
    },
    {
      id: 'many-actions',
      label: 'Twelve choices',
      props: {
        isOpen: true,
        title: 'Move to folder',
        actions: [
          'Inbox',
          'Drafts',
          'Archive',
          'Work',
          'Family',
          'Travel',
          'Receipts',
          'Recipes',
          'School',
          'Health',
          'Taxes 2026',
          'Someday',
        ].map(label => ({label, onClick: noop})),
      },
    },
    {
      id: 'two-destructive',
      label: 'Two destructive choices',
      example: 'several',
      props: {
        isOpen: true,
        actions: [
          {label: 'Delete Photo', variant: 'destructive', onClick: noop},
          {label: 'Delete Whole Album', variant: 'destructive', onClick: noop},
          {label: 'Share…', onClick: noop},
        ],
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      props: {
        isOpen: true,
        title: '要舍弃这份草稿吗？',
        description: 'مرحبا بالعالم — لا يمكن التراجع عن هذا الإجراء.',
        actions: [
          {label: '舍弃草稿', variant: 'destructive', onClick: noop},
          {label: 'حفظ في الملفات', onClick: noop},
        ],
        cancelLabel: '继续编辑',
      },
    },
  ],
});
