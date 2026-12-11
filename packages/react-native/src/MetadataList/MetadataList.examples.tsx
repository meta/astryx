// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Icon} from '../Icon/Icon';
import {HStack} from '../HStack/HStack';
import {Link} from '../Link/Link';
import {StatusDot} from '../StatusDot/StatusDot';
import {Text} from '../Text/Text';
import {MetadataList, type MetadataListProps} from './MetadataList';
import {METADATA_LIST_CONTRACT} from './MetadataList.contract';
import {MetadataListItem} from './MetadataListItem';

const ENTRIES = [
  ['Status', 'Active'],
  ['Owner', 'Release team'],
  ['Region', 'North America'],
  ['Updated', 'Mar 21, 2025'],
  ['Version', '2.4.1'],
  ['Visibility', 'Internal'],
] as const;

const LONG_ENTRIES = [
  [
    'Primary escalation contact for weekend and holiday incidents',
    'The regional infrastructure on-call rotation, then the platform lead',
  ],
  [
    'Region',
    'North America, Western Europe and the Asia-Pacific secondary sites',
  ],
  [
    'Checksum',
    'sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
  ],
] as const;
const MANY_ENTRIES = Array.from(
  {length: 24},
  (_, index) => [`Field ${index + 1}`, `Value ${index + 1}`] as const,
);

/** A list of [label, value] entries with the given props. */
const entryList = (entries: ReadonlyArray<readonly [string, string]>) =>
  function EntryList(props: Partial<MetadataListProps>): React.ReactElement {
    return (
      <MetadataList {...props}>
        {entries.map(([label, value]) => (
          <MetadataListItem key={label} label={label}>
            {value}
          </MetadataListItem>
        ))}
      </MetadataList>
    );
  };

export const examples = defineExamples<MetadataListProps>({
  name: 'MetadataList',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "columns as a number (an exact column count) is not offered: the mixed union keeps its 'single' | 'multi' arm (a mixed number-or-name union has no portable form)",
    },
    {
      kind: 'missing',
      text: 'label.width takes dp only; CSS length strings are not offered',
    },
    {
      kind: 'platform',
      text: 'the title is not linked to the entries as their name (React Native has no aria-labelledby); it is read first',
    },
    {
      kind: 'platform',
      text: 'at the largest text sizes labels sit above their values whatever label.position asks (core keeps the start column)',
    },
  ],
  platforms: ['ios', 'android'],
  covers: ['MetadataListItem'],
  grid: ['orientation', 'columns'],
  examples: [
    {
      id: 'default',
      title: 'Metadata list',
      props: {
        ...seed<MetadataListProps>('MetadataList', METADATA_LIST_CONTRACT),
      },
      source: [
        '<MetadataList>',
        '  <MetadataListItem label="Status">Active</MetadataListItem>',
        '  <MetadataListItem label="Owner">',
        '    Release team',
        '  </MetadataListItem>',
        '  <MetadataListItem label="Region">',
        '    North America',
        '  </MetadataListItem>',
        '  <MetadataListItem label="Updated">',
        '    Mar 21, 2025',
        '  </MetadataListItem>',
        '</MetadataList>',
      ].join('\n'),
      render: props => (
        <MetadataList {...props}>
          {ENTRIES.slice(0, 4).map(([label, value]) => (
            <MetadataListItem key={label} label={label}>
              {value}
            </MetadataListItem>
          ))}
        </MetadataList>
      ),
    },
    {
      id: 'title-and-rich-values',
      title: 'Title, icons and rich values',
      description:
        'A title above the entries; icons before labels; a badge, a status and a link as values.',
      props: {title: 'Deployment'},
      source: [
        '<MetadataList',
        '  title="Deployment"',
        '>',
        '  <MetadataListItem',
        '    label="Status"',
        '    icon={<Icon icon="success" size="sm" />}',
        '  >',
        '    <Badge label="Healthy" variant="success" />',
        '  </MetadataListItem>',
        '  <MetadataListItem',
        '    label="Alerts"',
        '    icon={<Icon icon="warning" size="sm" />}',
        '  >',
        '    <HStack gap={2} vAlign="center">',
        '      <StatusDot variant="warning" label="Warning" />',
        '      <Text>2 open</Text>',
        '    </HStack>',
        '  </MetadataListItem>',
        '  <MetadataListItem',
        '    label="Runbook"',
        '    icon={<Icon icon="externalLink" size="sm" />}',
        '  >',
        '    <Link',
        '      href="https://example.com/runbook"',
        '      hasUnderline',
        '    >',
        '      Open the runbook',
        '    </Link>',
        '  </MetadataListItem>',
        '  <MetadataListItem label="Started">',
        '    Mar 21, 2025, 2:51 PM',
        '  </MetadataListItem>',
        '</MetadataList>',
      ].join('\n'),
      render: props => (
        <MetadataList {...props}>
          <MetadataListItem
            label="Status"
            icon={<Icon icon="success" size="sm" />}>
            <Badge label="Healthy" variant="success" />
          </MetadataListItem>
          <MetadataListItem
            label="Alerts"
            icon={<Icon icon="warning" size="sm" />}>
            <HStack gap={2} vAlign="center">
              <StatusDot variant="warning" label="Warning" />
              <Text>2 open</Text>
            </HStack>
          </MetadataListItem>
          <MetadataListItem
            label="Runbook"
            icon={<Icon icon="externalLink" size="sm" />}>
            <Link href="https://example.com/runbook" hasUnderline>
              Open the runbook
            </Link>
          </MetadataListItem>
          <MetadataListItem label="Started">
            Mar 21, 2025, 2:51 PM
          </MetadataListItem>
        </MetadataList>
      ),
    },
    {
      id: 'collapse',
      title: 'Collapse long lists',
      description:
        'maxNumOfItems shows the first entries and a toggle for the rest.',
      props: {maxNumOfItems: 3},
      source: [
        '<MetadataList',
        '  maxNumOfItems={3}',
        '>',
        '  <MetadataListItem label="Status">Active</MetadataListItem>',
        '  <MetadataListItem label="Owner">',
        '    Release team',
        '  </MetadataListItem>',
        '  <MetadataListItem label="Region">',
        '    North America',
        '  </MetadataListItem>',
        '  <MetadataListItem label="Updated">',
        '    Mar 21, 2025',
        '  </MetadataListItem>',
        '  <MetadataListItem label="Version">2.4.1</MetadataListItem>',
        '  <MetadataListItem label="Visibility">',
        '    Internal',
        '  </MetadataListItem>',
        '</MetadataList>',
      ].join('\n'),
      render: props => (
        <MetadataList {...props}>
          {ENTRIES.map(([label, value]) => (
            <MetadataListItem key={label} label={label}>
              {value}
            </MetadataListItem>
          ))}
        </MetadataList>
      ),
    },
  ],
  stories: [
    {
      id: 'top-labels',
      label: 'Labels above values',
      props: {label: {position: 'top'}},
    },
    {
      id: 'label-width',
      label: 'Label column 140 wide',
      props: {label: {width: 140}},
    },
    {
      id: 'narrow-label-column',
      label: 'Very narrow label column',
      props: {label: {width: 40}},
    },
    {
      id: 'wide-label-column',
      label: 'Very wide label column',
      props: {label: {width: 280}},
    },
    {
      id: 'long-text',
      label: 'Long labels and values',
      render: entryList(LONG_ENTRIES),
    },
    {
      id: 'long-text-top-labels',
      label: 'Long labels and values, labels above',
      props: {label: {position: 'top'}},
      render: entryList(LONG_ENTRIES),
    },
    {
      id: 'long-text-two-columns',
      label: 'Long labels and values, two columns',
      props: {columns: 'multi'},
      render: entryList(LONG_ENTRIES),
    },
    {
      id: 'long-text-horizontal',
      label: 'Long labels and values, horizontal',
      props: {orientation: 'horizontal'},
      render: entryList(LONG_ENTRIES),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic entries',
      render: entryList([
        ['姓名', '李小龍'],
        ['الحالة', 'مرحبا بالعالم'],
        ['Mixed', '李小龍 · مرحبا'],
      ]),
    },
    {
      id: 'single-entry',
      label: 'One entry',
      render: entryList([['Status', 'Active']]),
    },
    {
      id: 'empty',
      label: 'No entries',
      render: props => <MetadataList {...props}>{[]}</MetadataList>,
    },
    {
      id: 'empty-value',
      label: 'Empty value',
      render: entryList([
        ['Status', ''],
        ['Owner', 'Release team'],
      ]),
    },
    {id: 'many-entries', label: '24 entries', render: entryList(MANY_ENTRIES)},
    {
      id: 'many-entries-two-columns',
      label: '24 entries, two columns',
      props: {columns: 'multi'},
      render: entryList(MANY_ENTRIES),
    },
    {
      id: 'collapse-to-one',
      label: 'Collapsed to one entry',
      example: 'collapse',
      props: {maxNumOfItems: 1},
    },
    {
      id: 'collapse-not-needed',
      label: 'Limit above the entry count',
      example: 'collapse',
      props: {maxNumOfItems: 20},
    },
    {
      id: 'long-title',
      label: 'Long title',
      example: 'title-and-rich-values',
      props: {
        title:
          'Production deployment for the regional checkout service, second attempt after rollback',
      },
    },
    {
      id: 'rich-values-two-columns',
      label: 'Rich values, two columns',
      example: 'title-and-rich-values',
      props: {columns: 'multi'},
    },
    {
      id: 'rich-values-horizontal',
      label: 'Rich values, horizontal',
      example: 'title-and-rich-values',
      props: {orientation: 'horizontal'},
    },
  ],
});
