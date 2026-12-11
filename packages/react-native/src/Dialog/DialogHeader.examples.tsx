// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Icon} from '../Icon/Icon';
import {Text} from '../Text/Text';
import {DialogHeader, type DialogHeaderProps} from './DialogHeader';
import {DIALOG_HEADER_CONTRACT} from './DialogHeader.contract';

// One example per core example. "With a link in the subtitle" uses supporting Text in place of core's Link, which
// ships in another batch (B06); the subtitle slot takes any inline content.
export const examples = defineExamples<DialogHeaderProps>({
  name: 'DialogHeader',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'The title does not name the dialog (no aria-labelledby in React Native) and is not given focus by the library; the system Modal focuses its first element.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Basic',
      props: {
        ...seed<DialogHeaderProps>('DialogHeader', DIALOG_HEADER_CONTRACT),
      },
      render: props => <DialogHeader {...props} />,
    },
    {
      id: 'with-close-button',
      title: 'With close button',
      description:
        'Passing onOpenChange renders a close button that calls it with false.',
      props: {title: 'Settings'},
      render: props => (
        <DialogHeader {...props} onOpenChange={() => undefined} />
      ),
    },
    {
      id: 'with-inline-subtitle',
      title: 'With inline content in the subtitle',
      props: {title: 'Share conversation'},
      source: [
        '<DialogHeader',
        '  title="Share conversation"',
        '  subtitle={',
        '    <Text type="supporting" color="secondary">',
        '      Anyone with the link can view it. Review the sharing policy first.',
        '    </Text>',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <DialogHeader
          {...props}
          subtitle={
            <Text type="supporting" color="secondary">
              Anyone with the link can view it. Review the sharing policy first.
            </Text>
          }
        />
      ),
    },
    {
      id: 'with-start-and-end-content',
      title: 'With start and end content',
      props: {title: 'Notifications'},
      source: [
        '<DialogHeader',
        '  title="Notifications"',
        '  startContent={<Icon icon="chevronLeft" size="sm" />}',
        '  endContent={<Badge label="3" />}',
        '/>',
      ].join('\n'),
      render: props => (
        <DialogHeader
          {...props}
          startContent={<Icon icon="chevronLeft" size="sm" />}
          endContent={<Badge label="3" />}
        />
      ),
    },
  ],
  stories: [
    {id: 'no-divider', label: 'No divider', props: {hasDivider: false}},
    {
      id: 'with-close-button-compensation-inline',
      label: 'Close button, inline compensation',
      example: 'with-close-button',
      props: {endContentEdgeCompensation: 'inline'},
    },
    {
      id: 'with-close-button-compensation-block',
      label: 'Close button, block compensation',
      example: 'with-close-button',
      props: {endContentEdgeCompensation: 'block'},
    },
    {
      id: 'with-close-button-compensation-all',
      label: 'Close button, compensation on both axes',
      example: 'with-close-button',
      props: {endContentEdgeCompensation: 'all'},
    },
    {
      id: 'title-only',
      label: 'Title only',
      props: {title: 'Settings', subtitle: undefined},
    },
    {
      id: 'text-subtitle',
      label: 'Plain text subtitle',
      props: {
        title: 'Invite people',
        subtitle: 'They get an email with a link to join',
      },
    },
    {
      id: 'empty-title',
      label: 'Empty title',
      props: {title: '', subtitle: undefined},
    },
    {
      id: 'no-title',
      label: 'No title, close button only',
      example: 'with-close-button',
      props: {title: undefined},
    },
    {
      id: 'long-title',
      label: 'Long title',
      props: {
        title:
          'Remove every member of the design systems guild from the shared component library workspace',
        subtitle: undefined,
      },
    },
    {
      id: 'long-title-subtitle',
      label: 'Long title and subtitle',
      props: {
        title:
          'Move 128 files from the quarterly planning folder to the archive',
        subtitle:
          'Collaborators keep access to the archived files, and links already shared outside the organisation keep working until they expire.',
      },
    },
    {
      id: 'long-title-close',
      label: 'Long title with a close button',
      example: 'with-close-button',
      props: {
        title:
          'Notification settings for every project you follow in this workspace',
      },
    },
    {
      id: 'long-title-slots',
      label: 'Long title with start and end content',
      example: 'with-start-and-end-content',
      props: {
        title:
          'Unread notifications from every project you follow in this workspace',
      },
    },
    {
      id: 'unbroken-title',
      label: 'Unbroken title (a URL)',
      props: {
        title:
          'https://files.example.com/shared/projects/quarterly-planning-brief-final-v12.pdf',
        subtitle: undefined,
      },
    },
    {
      id: 'chinese',
      label: 'Chinese title and subtitle',
      props: {title: '分享对话', subtitle: '任何拥有链接的人都可以查看'},
    },
    {
      id: 'arabic',
      label: 'Arabic title and subtitle',
      example: 'with-close-button',
      props: {
        title: 'مشاركة المحادثة',
        subtitle: 'يمكن لأي شخص لديه الرابط عرضها',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {title: 'Share 分享 مشاركة', subtitle: 'Anyone 任何人 أي شخص'},
    },
    {
      id: 'start-content-only',
      label: 'Start content only',
      props: {
        title: 'Notifications',
        startContent: <Icon icon="chevronLeft" size="sm" />,
      },
    },
    {
      id: 'end-content-compensated',
      label: 'End content, compensation on both axes',
      example: 'with-start-and-end-content',
      props: {endContentEdgeCompensation: 'all'},
    },
    {
      id: 'end-content-and-close',
      label: 'End content and a close button',
      props: {title: 'Notifications'},
      render: props => (
        <DialogHeader
          {...props}
          endContent={<Badge label="3" />}
          onOpenChange={() => undefined}
        />
      ),
    },
    {
      id: 'wide-end-content',
      label: 'Several badges in the end slot',
      props: {title: 'Release 4.2'},
      render: props => (
        <DialogHeader
          {...props}
          endContent={
            <HStack gap={1}>
              <Badge label="Beta" />
              <Badge label="iOS" />
              <Badge label="Android" />
              <Badge label="12 issues" />
            </HStack>
          }
          onOpenChange={() => undefined}
        />
      ),
    },
  ],
});
