// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Icon} from '../Icon/Icon';
import {MetadataList} from './MetadataList';
import {MetadataListItem, type MetadataListItemProps} from './MetadataListItem';
import {METADATA_LIST_ITEM_CONTRACT} from './MetadataListItem.contract';

export const examples = defineExamples<MetadataListItemProps>({
  name: 'MetadataListItem',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Metadata list item',
      props: {
        ...seed<MetadataListItemProps>(
          'MetadataListItem',
          METADATA_LIST_ITEM_CONTRACT,
        ),
      },
      source: [
        '<MetadataList>',
        '  <MetadataListItem label="Status">Active</MetadataListItem>',
        '</MetadataList>',
      ].join('\n'),
      render: props => (
        <MetadataList>
          <MetadataListItem {...props} label={props.label ?? 'Status'}>
            {props.children ?? 'Active'}
          </MetadataListItem>
        </MetadataList>
      ),
    },
    {
      id: 'icon',
      title: 'Icon before the label',
      props: {label: 'Verified', icon: <Icon icon="check" size="sm" />},
      source: [
        '<MetadataList>',
        '  <MetadataListItem',
        '    label="Verified"',
        '    icon={<Icon icon="check" size="sm" />}',
        '  >',
        '    <Badge label="Yes" variant="success" />',
        '  </MetadataListItem>',
        '</MetadataList>',
      ].join('\n'),
      render: props => (
        <MetadataList>
          <MetadataListItem {...props} label={props.label ?? 'Verified'}>
            <Badge label="Yes" variant="success" />
          </MetadataListItem>
        </MetadataList>
      ),
    },
  ],
  stories: [
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label: 'Primary escalation contact for weekend and holiday incidents',
        children: 'Platform lead',
      },
    },
    {
      id: 'long-value',
      label: 'Long value',
      props: {
        label: 'Region',
        children:
          'North America, Western Europe and the Asia-Pacific secondary sites, with failover to the central site',
      },
    },
    {
      id: 'unbroken-value',
      label: 'One long unbroken value',
      props: {
        label: 'Checksum',
        children:
          'sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese label and value',
      props: {label: '姓名', children: '李小龍'},
    },
    {
      id: 'arabic',
      label: 'Arabic label and value',
      props: {label: 'الحالة', children: 'مرحبا بالعالم'},
    },
    {
      id: 'empty-value',
      label: 'Empty value',
      props: {label: 'Status', children: ''},
    },
    {
      id: 'empty-label',
      label: 'Empty label',
      props: {label: '', children: 'Active'},
    },
    {
      id: 'icon-long-label',
      label: 'Icon and a long label',
      example: 'icon',
      props: {
        label: 'Verified by the security review board and the release owner',
      },
    },
  ],
});
