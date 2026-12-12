// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {Icon} from '../Icon/Icon';
import {seed} from '../examples/seed';
import {DrawerHeader, type DrawerHeaderProps} from './DrawerHeader';
import {DRAWER_HEADER_CONTRACT} from './DrawerHeader.contract';

export const examples = defineExamples<DrawerHeaderProps>({
  name: 'DrawerHeader',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'An omitted hasDivider draws the divider: core defaults it to the parent Layout’s defaultHasDividers, which this header does not read.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Title and subtitle',
      props: {
        ...seed<DrawerHeaderProps>('DrawerHeader', DRAWER_HEADER_CONTRACT),
      },
      render: props => (
        <DrawerHeader {...props} title={props.title ?? 'Host details'} />
      ),
    },
    {
      id: 'with-close-button',
      title: 'With close button',
      description:
        'Passing onOpenChange renders a close button that calls it with false; pass the Drawer’s own onOpenChange.',
      props: {title: 'Details'},
      render: props => (
        <DrawerHeader
          {...props}
          title={props.title ?? 'Details'}
          onOpenChange={() => undefined}
        />
      ),
    },
    {
      id: 'with-subtitle-and-end-content',
      title: 'With subtitle and end content',
      props: {title: 'web-prod-04', subtitle: 'us-east-1'},
      source: [
        '<DrawerHeader',
        '  title="web-prod-04"',
        '  subtitle="us-east-1"',
        '  endContent={<Badge label="Healthy" />}',
        '/>',
      ].join('\n'),
      render: props => (
        <DrawerHeader
          {...props}
          title={props.title ?? 'web-prod-04'}
          endContent={<Badge label="Healthy" />}
        />
      ),
    },
  ],
  stories: [
    {id: 'no-divider', label: 'No divider', props: {hasDivider: false}},
    {
      id: 'with-subtitle-and-end-content-compensation-block',
      label: 'End content, block compensation',
      example: 'with-subtitle-and-end-content',
      props: {endContentEdgeCompensation: 'block'},
    },
    {
      id: 'end-content-compensation-inline',
      label: 'End content, inline compensation',
      example: 'with-subtitle-and-end-content',
      props: {endContentEdgeCompensation: 'inline'},
    },
    {
      id: 'end-content-compensation-all',
      label: 'End content, compensation on both axes',
      example: 'with-subtitle-and-end-content',
      props: {endContentEdgeCompensation: 'all'},
    },
    {
      id: 'title-only',
      label: 'Title only',
      props: {title: 'Host details', subtitle: undefined},
    },
    {
      id: 'empty-title',
      label: 'Empty title',
      props: {title: '', subtitle: undefined},
    },
    {
      id: 'long-title',
      label: 'Long title',
      props: {
        title:
          'Host details for the build cluster in the Northern Virginia data centre, rack 14',
        subtitle: undefined,
      },
    },
    {
      id: 'long-title-subtitle',
      label: 'Long title and subtitle',
      props: {
        title:
          'web-prod-04.us-east-1 build and deploy history for the last ninety days',
        subtitle:
          'Includes every deploy, rollback and configuration change made by people and automation, newest first',
      },
    },
    {
      id: 'long-title-close',
      label: 'Long title with a close button',
      example: 'with-close-button',
      props: {
        title:
          'Details for every host in the build cluster that failed its last health check',
      },
    },
    {
      id: 'long-title-end-content',
      label: 'Long title with end content',
      example: 'with-subtitle-and-end-content',
      props: {
        title: 'web-prod-04.us-east-1.compute.internal.example.com',
        subtitle: 'Northern Virginia, availability zone use1-az4, rack 14',
      },
    },
    {
      id: 'unbroken-title',
      label: 'Unbroken title (a hostname)',
      props: {
        title: 'web-prod-04.us-east-1.compute.internal.example.com',
        subtitle: undefined,
      },
    },
    {
      id: 'chinese',
      label: 'Chinese title and subtitle',
      props: {title: '主机详情', subtitle: '美国东部一区'},
    },
    {
      id: 'arabic',
      label: 'Arabic title and subtitle',
      example: 'with-close-button',
      props: {title: 'تفاصيل المضيف', subtitle: 'شرق الولايات المتحدة'},
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {title: 'Host 主机 المضيف', subtitle: 'us-east-1 美国东部 شرق'},
    },
    {
      id: 'start-content',
      label: 'Start content',
      props: {title: 'Host details'},
      render: props => (
        <DrawerHeader
          {...props}
          title={props.title ?? 'Host details'}
          startContent={<Icon icon="chevronLeft" size="sm" />}
        />
      ),
    },
    {
      id: 'end-content-and-close',
      label: 'End content and a close button',
      example: 'with-subtitle-and-end-content',
      render: props => (
        <DrawerHeader
          {...props}
          title={props.title ?? 'web-prod-04'}
          endContent={<Badge label="Healthy" />}
          onOpenChange={() => undefined}
        />
      ),
    },
  ],
});
