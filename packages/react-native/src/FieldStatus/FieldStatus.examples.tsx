// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {StageFill} from '../examples/internal/StageFill';
import {CheckboxInput} from '../CheckboxInput/CheckboxInput';
import {Switch} from '../Switch/Switch';
import {TextInput} from '../TextInput/TextInput';
import {VStack} from '../VStack/VStack';
import {FieldStatus, type FieldStatusProps} from './FieldStatus';
import {FIELD_STATUS_CONTRACT} from './FieldStatus.contract';

/** The default's message for each type, for its variant cells (a success line says what worked); a written one is kept. */
const TYPE_MESSAGE: Readonly<
  Record<NonNullable<FieldStatusProps['type']>, string>
> = {
  error: 'Enter a valid email address',
  warning: 'This name is already used in another project',
  success: 'Username is available',
};
const typeMessage = (props: Partial<FieldStatusProps>) =>
  props.message === undefined || props.message === TYPE_MESSAGE.error
    ? TYPE_MESSAGE[props.type ?? 'error']
    : props.message;

export const examples = defineExamples<FieldStatusProps>({
  name: 'FieldStatus',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'A standalone FieldStatus that mounts with its message is not announced (core announces through persistent live regions; useAnnounceOnChange never speaks at mount). Inside a library field the field announces, so conditional status there is read.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['type', 'variant'],
  examples: [
    {
      id: 'default',
      title: 'Validation message',
      props: {
        ...seed<FieldStatusProps>('FieldStatus', FIELD_STATUS_CONTRACT),
        type: 'error',
        message: 'Enter a valid email address',
      },
      // StageFill gives the field the stage's width (the doc site shrink-wraps examples), as a form row has a screen's.
      source: [
        '<>',
        '  <TextInput',
        '    label="Email"',
        '    value="ada@example"',
        '    onChange={() => …}',
        '  />',
        '  <FieldStatus',
        '    type="error"',
        '    message="Enter a valid email address"',
        '  />',
        '</>',
      ].join('\n'),
      render: props => (
        <StageFill>
          <TextInput
            label="Email"
            value="ada@example"
            onChange={() => undefined}
          />
          <FieldStatus
            {...props}
            type={props.type ?? 'error'}
            message={typeMessage(props)}
          />
        </StageFill>
      ),
    },
    {
      id: 'detached-tones',
      title: 'Detached under a custom control',
      description: 'For switches, checkboxes and custom controls.',
      props: {variant: 'detached'},
      source: [
        '<VStack',
        '  gap={4}',
        '>',
        '  <VStack gap={1}>',
        '    <CheckboxInput',
        '      label="Accept the terms"',
        '      value={false}',
        '      onChange={() => …}',
        '    />',
        '    <FieldStatus',
        '      variant="detached"',
        '      type="error"',
        '      message="Accept the terms to continue"',
        '    />',
        '  </VStack>',
        '  <VStack gap={1}>',
        '    <Switch',
        '      label="Notifications"',
        '      value={false}',
        '      onChange={() => …}',
        '    />',
        '    <FieldStatus',
        '      variant="detached"',
        '      type="warning"',
        '      message="Muted on this device"',
        '    />',
        '  </VStack>',
        '  <VStack gap={1}>',
        '    <Switch label="Backups" value onChange={() => …} />',
        '    <FieldStatus',
        '      variant="detached"',
        '      type="success"',
        '      message="Backups are on"',
        '    />',
        '  </VStack>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={4}>
          <VStack gap={1}>
            <CheckboxInput
              label="Accept the terms"
              value={false}
              onChange={() => undefined}
            />
            <FieldStatus
              {...props}
              type="error"
              message="Accept the terms to continue"
            />
          </VStack>
          <VStack gap={1}>
            <Switch
              label="Notifications"
              value={false}
              onChange={() => undefined}
            />
            <FieldStatus
              {...props}
              type="warning"
              message="Muted on this device"
            />
          </VStack>
          <VStack gap={1}>
            <Switch label="Backups" value onChange={() => undefined} />
            <FieldStatus {...props} type="success" message="Backups are on" />
          </VStack>
        </VStack>
      ),
    },
  ],
  stories: [
    {id: 'warning', label: 'Warning', props: {type: 'warning'}},
    {id: 'success', label: 'Success', props: {type: 'success'}},
    {
      id: 'detached-error',
      label: 'Error, detached',
      props: {variant: 'detached'},
    },
    {
      id: 'detached-success',
      label: 'Success, detached',
      props: {type: 'success', variant: 'detached'},
    },
    {id: 'empty-message', label: 'Empty message', props: {message: ''}},
    {
      id: 'short-message',
      label: 'One-word message',
      props: {message: 'Required'},
    },
    {
      id: 'long-message',
      label: 'Long message',
      props: {
        message:
          'This address belongs to an account that was closed last year. Use another email address, or contact support to reopen the old account and move its projects.',
      },
    },
    {
      id: 'long-message-detached',
      label: 'Long message, detached',
      props: {
        variant: 'detached',
        type: 'warning',
        message:
          'This name is already used by another project in the workspace, so links and search results may point people to the wrong one.',
      },
    },
    {
      id: 'unbroken-message',
      label: 'Unbroken message (a URL)',
      props: {
        message:
          'https://accounts.example.com/recover/ada@example/verification-link-expired-2026-03-21',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese message',
      props: {message: '请输入有效的电子邮件地址'},
    },
    {
      id: 'arabic',
      label: 'Arabic message',
      props: {message: 'أدخل عنوان بريد إلكتروني صالحًا'},
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {
        type: 'warning',
        message: 'Name in use 名称已被使用 الاسم مستخدم',
      },
    },
    {
      id: 'all-types-stacked',
      label: 'Every type, one under another',
      render: props => (
        <StageFill>
          <VStack gap={2}>
            <FieldStatus
              {...props}
              type="error"
              message="Enter a valid email address"
            />
            <FieldStatus
              {...props}
              type="warning"
              message="This name is already used in another project"
            />
            <FieldStatus
              {...props}
              type="success"
              message="Username is available"
            />
          </VStack>
        </StageFill>
      ),
    },
  ],
});
