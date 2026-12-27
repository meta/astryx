// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {VStack} from '../VStack/VStack';
import {TextArea, type TextAreaProps} from './TextArea';
import {TEXT_AREA_CONTRACT} from './TextArea.contract';

export const examples = defineExamples<TextAreaProps>({
  name: 'TextArea',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'The counter is read as core words it ("188 characters remaining", "12 characters over the limit") but announced only while over the limit (each change there); core also announces the remaining count as it nears the limit.',
    },
    {
      kind: 'missing',
      text: 'An attached status joins the lower edge of the box without sliding under it (the box grows with its rows).',
    },
    {
      kind: 'platform',
      text: 'Text size: the box grows to maxRows lines at the current text size (the lines grow with it), then scrolls, as Messages’ field does; the system accessibility audit reports that scrolling cap as partial Dynamic Type support.',
    },
    {
      kind: 'missing',
      text: 'disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.',
    },
    {
      kind: 'missing',
      text: 'Tapping the label does not focus the field (React Native has no label-for relation); a tap anywhere on the box does.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Multi-line field',
      props: {
        ...seed<TextAreaProps>('TextArea', TEXT_AREA_CONTRACT),
        label: 'Describe the issue',
        placeholder: 'What happened, and what did you expect?',
      },
      source: [
        '<TextArea',
        '  label="Describe the issue"',
        '  placeholder="What happened, and what did you expect?"',
        '  value=""',
        '  onChange={setValue}',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? '');
        return (
          <TextArea
            {...props}
            label={props.label ?? 'Describe the issue'}
            value={value ?? ''}
            onChange={setValue}
          />
        );
      },
    },
    {
      id: 'character-limit',
      title: 'Character limit with a counter',
      description:
        'The counter does not stop typing; past the limit it turns to the error colour with a warning icon.',
      props: {
        label: 'Bio',
        maxLength: 40,
        rows: 4,
        value: 'Designer and occasional baker.',
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? '');
        return (
          <TextArea
            {...props}
            label={props.label ?? 'Bio'}
            value={value ?? ''}
            onChange={setValue}
          />
        );
      },
    },
    {
      id: 'sizes',
      title: 'Sizes and rows',
      description: 'Size changes the padding; rows sets the height.',
      props: {rows: 2},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <TextArea',
        '    rows={2}',
        '    size="sm"',
        '    label="Small"',
        '    value="Fixed the crash on launch."',
        '    onChange={setValue}',
        '  />',
        '  <TextArea',
        '    rows={2}',
        '    size="md"',
        '    label="Medium"',
        '    value="Fixed the crash on launch."',
        '    onChange={setValue}',
        '  />',
        '  <TextArea',
        '    rows={2}',
        '    size="lg"',
        '    label="Large"',
        '    value="Fixed the crash on launch."',
        '    onChange={setValue}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          props.value ?? 'Fixed the crash on launch.',
        );
        return (
          <VStack gap={3}>
            <TextArea
              {...props}
              size="sm"
              label="Small"
              value={value ?? ''}
              onChange={setValue}
            />
            <TextArea
              {...props}
              size="md"
              label="Medium"
              value={value ?? ''}
              onChange={setValue}
            />
            <TextArea
              {...props}
              size="lg"
              label="Large"
              value={value ?? ''}
              onChange={setValue}
            />
          </VStack>
        );
      },
    },
    {
      id: 'focus-callbacks',
      title: 'Focus and blur',
      description:
        'onFocus and onBlur follow the field’s own focus; here they rewrite the description.',
      props: {label: 'Reply', value: '', description: 'Not focused'},
      source: [
        '<TextArea',
        '  label="Reply"',
        '  value=""',
        '  description="Not focused"',
        '  onChange={setValue}',
        '  onFocus={() => …}',
        '  onBlur={() => …}',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? '');
        const [description, setDescription] = state.useValue(
          'description',
          props.description ?? 'Not focused',
        );
        return (
          <TextArea
            {...props}
            label={props.label ?? 'Reply'}
            value={value ?? ''}
            onChange={setValue}
            description={description ?? 'Not focused'}
            onFocus={() => setDescription('Focused: the sheet would rise')}
            onBlur={() => setDescription('Not focused')}
          />
        );
      },
    },
  ],
  stories: [
    {
      id: 'filled',
      label: 'Filled',
      props: {value: 'The export stops at 99% and the file is empty.'},
    },
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'Include the steps that led to it.'},
    },
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Hidden label', props: {isLabelHidden: true}},
    {
      id: 'disabled',
      label: 'Disabled',
      props: {
        isDisabled: true,
        value: 'Locked while the ticket is closed.',
        disabledMessage: 'The ticket is closed',
      },
    },
    {
      id: 'read-only',
      label: 'Read-only',
      props: {isReadOnly: true, value: 'Read-only notes'},
    },
    {id: 'loading', label: 'Loading', props: {isLoading: true}},
    {
      id: 'error',
      label: 'Error message',
      props: {
        status: {type: 'error', message: 'Add a few words about the issue'},
      },
    },
    {
      id: 'success-detached',
      label: 'Success, detached message',
      props: {
        value: 'Thanks!',
        status: {type: 'success', message: 'Saved'},
        statusVariant: 'detached',
      },
    },
    {
      id: 'warning-tooltip',
      label: 'Warning, tooltip message',
      props: {
        value: 'Short',
        status: {type: 'warning', message: 'More detail helps'},
        statusVariant: 'tooltip',
      },
    },
    {id: 'start-icon', label: 'Start icon', props: {startIcon: 'info'}},
    {id: 'auto-focus', label: 'Auto focus', props: {hasAutoFocus: true}},
    {
      id: 'character-limit-over-limit',
      label: 'Over the character limit',
      example: 'character-limit',
      props: {value: 'Designer, occasional baker and full-time cat person.'},
    },
    {
      id: 'character-limit-exact',
      label: 'Exactly at the character limit',
      example: 'character-limit',
      props: {value: 'Designer, baker and full-time cat person'},
    },
    {
      id: 'character-limit-empty',
      label: 'Character limit, empty',
      example: 'character-limit',
      props: {value: ''},
    },
    {
      id: 'character-limit-zero',
      label: 'Character limit of zero',
      example: 'character-limit',
      props: {maxLength: 0, value: 'Hi'},
    },
    {
      id: 'warning',
      label: 'Warning message',
      props: {
        value: 'Short',
        status: {type: 'warning', message: 'More detail helps'},
      },
    },
    {
      id: 'success',
      label: 'Success message',
      props: {value: 'Thanks!', status: {type: 'success', message: 'Saved'}},
    },
    {
      id: 'error-no-message',
      label: 'Error without a message',
      props: {status: {type: 'error'}},
    },
    {
      id: 'error-detached',
      label: 'Error, detached message',
      props: {
        status: {type: 'error', message: 'Add a few words about the issue'},
        statusVariant: 'detached',
      },
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'Describe what happened, what you expected instead and the steps that led to it, so the team can reproduce the issue',
        },
      },
    },
    {
      id: 'label-tooltip',
      label: 'Label tooltip',
      props: {labelTooltip: 'Visible to the support team only'},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Describe the issue, what you expected to happen instead and the steps that led to it',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Include the steps that led to it, the device and app version, and whether it happens every time or only sometimes.',
      },
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        placeholder:
          'What happened, what did you expect instead, and which steps led to it on which device and app version?',
      },
    },
    {
      id: 'long-value',
      label: 'Several paragraphs',
      props: {
        value:
          'The export stops at 99% every time I try to download the quarterly report.\n\nSteps: open Reports, choose Q3, press Export as CSV. The progress bar reaches 99% and stays there for several minutes, then the file that downloads is empty.\n\nThis started after the last update and happens on both my phone and my tablet.',
      },
    },
    {
      id: 'unbroken-value',
      label: 'One long unbroken URL',
      props: {
        value:
          'https://example.com/support/tickets/48213/attachments/export-log-2026-11-07-quarterly-report.csv',
      },
    },
    {
      id: 'arabic',
      label: 'Arabic label and value',
      props: {
        label: 'صف المشكلة',
        value: 'يتوقف التصدير عند ٩٩٪ ويكون الملف فارغاً.',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese label and value',
      props: {label: '描述问题', value: '导出停在 99%，文件是空的。李小龍'},
    },
    {
      id: 'one-row',
      label: 'One row',
      props: {rows: 1, value: 'The export stops at 99% and the file is empty.'},
    },
    {id: 'twelve-rows', label: 'Twelve rows', props: {rows: 12}},
    {
      id: 'disabled-empty',
      label: 'Disabled and empty',
      props: {isDisabled: true},
    },
    {
      id: 'read-only-empty',
      label: 'Read-only and empty',
      props: {isReadOnly: true},
    },
    {
      id: 'loading-filled',
      label: 'Loading with a value',
      props: {
        isLoading: true,
        value: 'The export stops at 99% and the file is empty.',
      },
    },
    {
      id: 'disabled-error',
      label: 'Disabled with an error',
      props: {
        isDisabled: true,
        value: 'Locked',
        status: {type: 'error', message: 'Add a few words about the issue'},
      },
    },
    {
      id: 'icon-long-value',
      label: 'Start icon with several paragraphs',
      props: {
        startIcon: 'info',
        value:
          'The export stops at 99% every time I try to download the quarterly report.\n\nSteps: open Reports, choose Q3, press Export as CSV. The progress bar reaches 99% and stays there for several minutes, then the file that downloads is empty.\n\nThis started after the last update and happens on both my phone and my tablet.',
      },
    },
    {
      id: 'everything',
      label: 'Description, required, tooltip, icon, limit and error together',
      props: {
        description: 'Include the steps that led to it.',
        isRequired: true,
        labelTooltip: 'Visible to the support team only',
        startIcon: 'info',
        maxLength: 40,
        value: 'The export stops at 99% and the file is empty.',
        status: {type: 'error', message: 'Keep it under 40 characters'},
      },
    },
  ],
});
