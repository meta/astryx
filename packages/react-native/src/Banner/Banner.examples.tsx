// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {withoutProps} from '../examples/stories';
import {seed} from '../examples/seed';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Banner, type BannerProps} from './Banner';
import {BANNER_CONTRACT} from './Banner.contract';

type BannerStatus = NonNullable<BannerProps['status']>;

/**
 * Copy that matches each status, for the default example's variant cells (a red banner says "Payment failed"): the
 * default's seeded info copy is swapped for the status's own; copy an example or state writes itself is kept.
 */
const STATUS_COPY: Readonly<
  Record<BannerStatus, {title: string; description: string}>
> = {
  info: {
    title: 'System maintenance scheduled',
    description:
      'The platform will be briefly unavailable on Sunday from 2–4 AM PST.',
  },
  warning: {
    title: 'Your trial ends in 3 days',
    description: 'Add a payment method to keep your projects running.',
  },
  error: {
    title: 'Payment failed',
    description: 'Update your card to keep your subscription active.',
  },
  success: {
    title: 'Settings saved',
    description: 'Your changes now apply on every device.',
  },
};

function statusCopy(props: Partial<BannerProps>): {
  title: string;
  description: string;
} {
  const status = props.status ?? 'info';
  // Title and description are swapped separately: a state that writes only its description keeps it.
  const seededTitle =
    props.title === undefined || props.title === STATUS_COPY.info.title;
  const seededDescription =
    props.description === undefined ||
    props.description === STATUS_COPY.info.description;
  return {
    title: seededTitle ? STATUS_COPY[status].title : (props.title as string),
    description: seededDescription
      ? STATUS_COPY[status].description
      : (props.description as string),
  };
}

export const examples = defineExamples<BannerProps>({
  name: 'Banner',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "collapsible takes true or false only: core's config object ({defaultIsOpen}, or controlled {isOpen, onOpenChange}) is a mixed boolean/object union with no portable form, so the content always starts collapsed and its open state is the banner's own.",
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['status', 'container'],
  examples: [
    {
      id: 'default',
      title: 'Banner',
      props: {...seed<BannerProps>('Banner', BANNER_CONTRACT)},
      render: props => (
        <Banner
          {...props}
          status={props.status ?? 'info'}
          {...statusCopy(props)}
        />
      ),
    },
    {
      id: 'announce-async-outcome',
      title: 'Show an async outcome',
      description:
        'The banner shows the result; the caller announces it (a banner never does).',
      props: {},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <Button label="Save settings" onClick={() => …} />',
        '  <Banner status="success" title="Settings saved" />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [status, setStatus] = state.useValue('status', 'success');
        return (
          <VStack gap={3}>
            <Button
              label="Save settings"
              onClick={() =>
                setStatus(status === 'success' ? 'error' : 'success')
              }
            />
            <Banner
              {...props}
              status={status ?? 'success'}
              title={status === 'error' ? 'Save failed' : 'Settings saved'}
            />
          </VStack>
        );
      },
    },
    {
      id: 'details',
      title: 'Details behind a toggle',
      description:
        'Children sit in the content surface, collapsed until the header toggle opens them.',
      props: {
        status: 'error',
        title: '3 fields need attention',
        description: 'Fix them to continue.',
      },
      source: [
        '<Banner',
        '  status="error"',
        '  title="3 fields need attention"',
        '  description="Fix them to continue."',
        '>',
        '  <VStack gap={1}>',
        '    <Text>Email is required.</Text>',
        '    <Text>Password must be at least 12 characters.</Text>',
        '    <Text>Accept the terms to continue.</Text>',
        '  </VStack>',
        '</Banner>',
      ].join('\n'),
      render: props => (
        <Banner
          {...props}
          status={props.status ?? 'error'}
          title={props.title ?? 'Errors'}>
          <VStack gap={1}>
            <Text>Email is required.</Text>
            <Text>Password must be at least 12 characters.</Text>
            <Text>Accept the terms to continue.</Text>
          </VStack>
        </Banner>
      ),
    },
    {
      id: 'actions',
      title: 'Actions in the header',
      description:
        'endContent is end-aligned and wraps under the words when the header is narrow.',
      props: {
        status: 'info',
        title: 'A new version is available',
        isDismissable: true,
        endContent: <Button label="Update" size="sm" variant="secondary" />,
      },
      render: props => (
        <Banner
          {...props}
          status={props.status ?? 'info'}
          title={props.title ?? 'Update'}
        />
      ),
    },
  ],
  stories: [
    {id: 'dismissable', label: 'Dismissable', props: {isDismissable: true}},
    {id: 'elevated', label: 'Elevated', props: {elevation: 'med'}},
    {
      id: 'details-always-visible',
      label: 'Details always visible',
      example: 'details',
      props: {collapsible: false},
    },
    {id: 'elevation-low', label: 'Low elevation', props: {elevation: 'low'}},
    {id: 'elevation-high', label: 'High elevation', props: {elevation: 'high'}},
    {
      id: 'no-description',
      label: 'Title only',
      props: {status: 'success', title: 'Saved'},
      render: props => (
        <Banner
          {...withoutProps(props, 'description')}
          status={props.status ?? 'success'}
          title={props.title ?? 'Saved'}
        />
      ),
    },
    {
      id: 'long-text',
      label: 'Long title and description',
      props: {
        status: 'warning',
        title:
          'Your workspace is close to its storage limit and new uploads will be paused when it is full',
        description:
          'Delete files you no longer need, empty the trash, or ask an admin to add storage. Uploads already in progress finish normally, and nothing you have stored is removed.',
      },
    },
    {
      id: 'unbroken-url',
      label: 'Unbroken URL in the description',
      props: {
        status: 'info',
        title: 'Status page',
        description:
          'https://status.example.com/incidents/2026-11-07/api-gateway-elevated-error-rates-us-west-2-and-eu-central-1',
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      props: {
        status: 'error',
        title: '付款失败',
        description: 'مرحبا بالعالم — يرجى تحديث بطاقتك.',
      },
    },
    {
      id: 'custom-icon',
      label: 'Custom icon',
      props: {
        status: 'info',
        title: 'New photos shared with you',
        icon: 'photo',
      },
    },
    {
      id: 'custom-dismiss-label',
      label: 'Custom dismiss label',
      props: {isDismissable: true, dismissLabel: 'Hide the maintenance notice'},
    },
    {
      id: 'long-title-actions',
      label: 'Long title, action and dismiss',
      example: 'actions',
      props: {
        title:
          'A new version of the app is available with offline editing and faster sync',
        endContent: <Button label="Update now" size="sm" variant="secondary" />,
      },
    },
    {
      id: 'section-elevated-dismissable',
      label: 'Section, elevated and dismissable',
      props: {container: 'section', elevation: 'high', isDismissable: true},
    },
    {
      id: 'many-details',
      label: 'Twenty details',
      example: 'details',
      props: {collapsible: false, title: '20 fields need attention'},
      render: props => (
        <Banner
          {...props}
          status={props.status ?? 'error'}
          title={props.title ?? 'Errors'}>
          <VStack gap={1}>
            {Array.from({length: 20}, (_, index) => (
              <Text
                key={
                  index
                }>{`Row ${index + 1}: the amount must be a number greater than zero.`}</Text>
            ))}
          </VStack>
        </Banner>
      ),
    },
  ],
});
