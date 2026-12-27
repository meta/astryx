// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Dialog, type DialogProps} from './Dialog';
import {DIALOG_CONTRACT} from './Dialog.contract';
import {DialogHeader} from './DialogHeader';

// Seeded from the manifest: isOpen, isInline and the VStack/Heading/Text children (B03 exports); `width` is web-only
// (DECISIONS A4) and dropped by the seed. The other examples open a real Modal from a trigger.
export const examples = defineExamples<DialogProps>({
  name: 'Dialog',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Screen-reader focus is not moved or returned by the library: the system Modal moves it into the dialog and back on close (not measured). The shared helpers (useAccessibilityFocus, useAccessibilityFocusReturn) are not wired: the dialog holds no ref to its opener (the app opens it) and its content is the caller’s.',
    },
    {
      kind: 'platform',
      text: 'The dialog is not named by its header title: React Native has no aria-labelledby, so the surface carries role="dialog" with no label and the title is read as the first element.',
    },
    {
      kind: 'missing',
      text: 'Reduce Motion: the fade is the system Modal’s own animation, whose duration is not set or measured against core’s 200 ms limit.',
    },
  ],
  platforms: ['ios', 'android'],
  covers: ['DialogHeader'],
  grid: ['variant'],
  examples: [
    {
      id: 'default',
      title: 'Inline preview',
      description:
        'isInline draws the surface in place, with no Modal, scrim or modal behaviour (documentation previews only).',
      props: {...seed<DialogProps>('Dialog', DIALOG_CONTRACT)},
      source: [
        '<Dialog',
        '  isOpen',
        '  isInline',
        '  onOpenChange={setIsOpen}',
        '>',
        '  <VStack gap={2}>',
        '    <Heading level={3}>Dialog Title</Heading>',
        '    <Text type="body">',
        '      Are you sure you want to proceed? This action can be undone later from settings.',
        '    </Text>',
        '  </VStack>',
        '  <HStack gap={2} hAlign="end">',
        '    <Button label="Cancel" variant="ghost" />',
        '    <Button label="Confirm" variant="primary" />',
        '  </HStack>',
        '</Dialog>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue('isOpen', true);
        return (
          <Dialog {...props} isOpen={isOpen ?? true} onOpenChange={setOpen}>
            {props.children ?? <Text>Dialog content</Text>}
            <HStack gap={2} hAlign="end">
              <Button label="Cancel" variant="ghost" />
              <Button label="Confirm" variant="primary" />
            </HStack>
          </Dialog>
        );
      },
    },
    {
      id: 'confirm',
      title: 'Confirm from a trigger',
      description:
        'A tap on the scrim, Android back or the VoiceOver escape gesture closes it (purpose "info").',
      props: {},
      source: [
        '<>',
        '  <Button',
        '    label="Delete file"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <Dialog',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <DialogHeader',
        '      title="Delete file?"',
        '      subtitle="You can restore it from the trash for 30 days."',
        '      onOpenChange={setIsOpen}',
        '    />',
        '    <Text>The file moves to the trash.</Text>',
        '    <HStack gap={2} hAlign="end">',
        '      <Button label="Cancel" variant="ghost" onClick={() => …} />',
        '      <Button',
        '        label="Delete"',
        '        variant="destructive"',
        '        onClick={() => …}',
        '      />',
        '    </HStack>',
        '  </Dialog>',
        '</>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue('isOpen', false);
        return (
          <View>
            <Button
              label="Delete file"
              variant="secondary"
              onClick={() => setOpen(true)}
            />
            <Dialog {...props} isOpen={isOpen ?? false} onOpenChange={setOpen}>
              <DialogHeader
                title="Delete file?"
                subtitle="You can restore it from the trash for 30 days."
                onOpenChange={setOpen}
              />
              <Text>The file moves to the trash.</Text>
              <HStack gap={2} hAlign="end">
                <Button
                  label="Cancel"
                  variant="ghost"
                  onClick={() => setOpen(false)}
                />
                <Button
                  label="Delete"
                  variant="destructive"
                  onClick={() => setOpen(false)}
                />
              </HStack>
            </Dialog>
          </View>
        );
      },
    },
    {
      id: 'form',
      title: 'Form purpose',
      description:
        'Android back closes it; the scrim stops closing it once an input reports an edit (FormInteractionContext).',
      props: {purpose: 'form'},
      source: [
        '<>',
        '  <Button',
        '    label="Edit profile"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <Dialog',
        '    purpose="form"',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <DialogHeader',
        '      title="Edit profile"',
        '      onOpenChange={setIsOpen}',
        '    />',
        '    <Text>Fields go here.</Text>',
        '    <HStack gap={2} hAlign="end">',
        '      <Button label="Save" variant="primary" onClick={() => …} />',
        '    </HStack>',
        '  </Dialog>',
        '</>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue('isOpen', false);
        return (
          <View>
            <Button
              label="Edit profile"
              variant="secondary"
              onClick={() => setOpen(true)}
            />
            <Dialog {...props} isOpen={isOpen ?? false} onOpenChange={setOpen}>
              <DialogHeader title="Edit profile" onOpenChange={setOpen} />
              <Text>Fields go here.</Text>
              <HStack gap={2} hAlign="end">
                <Button
                  label="Save"
                  variant="primary"
                  onClick={() => setOpen(false)}
                />
              </HStack>
            </Dialog>
          </View>
        );
      },
    },
    {
      id: 'required',
      title: 'Required response',
      description:
        'No scrim tap, Android back or escape gesture closes it; only its own buttons do.',
      props: {purpose: 'required'},
      source: [
        '<>',
        '  <Button',
        '    label="Review terms"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <Dialog',
        '    purpose="required"',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <DialogHeader title="Updated terms" />',
        '    <Text>Accept the updated terms to continue.</Text>',
        '    <HStack gap={2} hAlign="end">',
        '      <Button',
        '        label="Decline"',
        '        variant="ghost"',
        '        onClick={() => …}',
        '      />',
        '      <Button',
        '        label="Accept"',
        '        variant="primary"',
        '        onClick={() => …}',
        '      />',
        '    </HStack>',
        '  </Dialog>',
        '</>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue('isOpen', false);
        return (
          <View>
            <Button
              label="Review terms"
              variant="secondary"
              onClick={() => setOpen(true)}
            />
            <Dialog {...props} isOpen={isOpen ?? false} onOpenChange={setOpen}>
              <DialogHeader title="Updated terms" />
              <Text>Accept the updated terms to continue.</Text>
              <HStack gap={2} hAlign="end">
                <Button
                  label="Decline"
                  variant="ghost"
                  onClick={() => setOpen(false)}
                />
                <Button
                  label="Accept"
                  variant="primary"
                  onClick={() => setOpen(false)}
                />
              </HStack>
            </Dialog>
          </View>
        );
      },
    },
    {
      id: 'fullscreen',
      title: 'Fullscreen',
      description:
        'Fills the window inside the app-fed insets; slides up, or fades under Reduce Motion.',
      props: {variant: 'fullscreen'},
      source: [
        '<>',
        '  <Button',
        '    label="Open editor"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <Dialog',
        '    variant="fullscreen"',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <DialogHeader title="Editor" onOpenChange={setIsOpen} />',
        '    <Text>Long-form content scrolls inside the surface.</Text>',
        '  </Dialog>',
        '</>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue('isOpen', false);
        return (
          <View>
            <Button
              label="Open editor"
              variant="secondary"
              onClick={() => setOpen(true)}
            />
            <Dialog {...props} isOpen={isOpen ?? false} onOpenChange={setOpen}>
              <DialogHeader title="Editor" onOpenChange={setOpen} />
              <Text>Long-form content scrolls inside the surface.</Text>
            </Dialog>
          </View>
        );
      },
    },
  ],
  stories: [
    {
      id: 'confirm-open',
      label: 'Confirm, open',
      example: 'confirm',
      props: {isOpen: true},
    },
    {
      id: 'form-open',
      label: 'Form purpose, open',
      example: 'form',
      props: {isOpen: true},
    },
    {
      id: 'required-open',
      label: 'Required response, open',
      example: 'required',
      props: {isOpen: true},
    },
    {
      id: 'fullscreen-open',
      label: 'Fullscreen, open',
      example: 'fullscreen',
      props: {isOpen: true},
    },
    {
      id: 'inline-fullscreen',
      label: 'Fullscreen, drawn in place',
      props: {variant: 'fullscreen'},
    },
    {
      id: 'inline-with-header',
      label: 'Header with a close button',
      props: {
        children: [
          <DialogHeader
            key="header"
            title="Delete file?"
            subtitle="You can restore it from the trash for 30 days."
            onOpenChange={() => undefined}
          />,
          <Text key="body">The file moves to the trash.</Text>,
        ],
      },
    },
    {
      id: 'long-title',
      label: 'Long title and body',
      props: {
        children: (
          <VStack gap={2}>
            <Heading level={3}>
              Remove every member of the design systems guild from the shared
              component library workspace?
            </Heading>
            <Text type="body">
              They lose access to drafts, comments and the release calendar at
              once. Their published components stay in the library, and you can
              invite anyone back later from the members page in settings.
            </Text>
          </VStack>
        ),
      },
    },
    {
      id: 'overflowing-body',
      label: 'Body taller than the screen (20 paragraphs)',
      props: {
        children: (
          <VStack gap={2}>
            <Heading level={3}>Terms of service</Heading>
            {Array.from({length: 20}, (_, index) => (
              <Text
                key={index}
                type="body">{`${index + 1}. You keep ownership of everything you upload. We store it only to provide the service, and you can export or delete it at any time from your account settings.`}</Text>
            ))}
          </VStack>
        ),
      },
    },
    {
      id: 'unbroken-text',
      label: 'Unbroken URL in the body',
      props: {
        children: (
          <VStack gap={2}>
            <Heading level={3}>Open this link?</Heading>
            <Text type="body">
              https://files.example.com/shared/projects/2026/quarterly-planning/brief-final-approved-v12-with-comments.pdf
            </Text>
          </VStack>
        ),
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic content',
      props: {
        children: (
          <VStack gap={2}>
            <Heading level={3}>删除文件？ · حذف الملف؟</Heading>
            <Text type="body">
              文件将移至回收站，三十天内可以恢复。 سيتم نقل الملف إلى سلة
              المهملات ويمكن استعادته خلال ثلاثين يومًا.
            </Text>
          </VStack>
        ),
      },
    },
    {
      id: 'empty-content',
      label: 'No content besides the actions',
      props: {children: <React.Fragment />},
    },
    {
      id: 'title-only',
      label: 'Title only',
      props: {children: <Heading level={3}>Saved</Heading>},
    },
  ],
});
