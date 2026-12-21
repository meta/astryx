// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Icon} from '../Icon/Icon';
import {StatusDot} from '../StatusDot/StatusDot';
import {Text} from '../Text/Text';
import {List} from './List';
import {ListItem, type ListItemProps} from './ListItem';
import {LIST_ITEM_CONTRACT} from './ListItem.contract';

export const examples = defineExamples<ListItemProps>({
  name: 'ListItem',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'isSelected is exposed as the selected state: React Native has no aria-current, which core uses for the current row',
    },
  ],
  nativeAdditions: ['toggle row'],
  platforms: ['ios', 'android'],
  grid: ['align'],
  examples: [
    {
      id: 'default',
      title: 'List item',
      props: {
        ...seed<ListItemProps>('ListItem', LIST_ITEM_CONTRACT),
        label: 'List item',
      },
      source: '<List><ListItem label="List item" /></List>',
      render: props => (
        <List>
          <ListItem {...props} label={props.label ?? 'List item'} />
        </List>
      ),
    },
    {
      id: 'slots',
      title: 'Start and end content',
      props: {label: 'Release notes', description: 'Version 2.4'},
      source: [
        '<List>',
        '  <ListItem',
        '    label="Release notes"',
        '    description="Version 2.4"',
        '    startContent={<Icon icon="info" size="sm" color="secondary" />}',
        '    endContent={<Badge label="New" variant="success" />}',
        '  />',
        '</List>',
      ].join('\n'),
      render: props => (
        <List>
          <ListItem
            {...props}
            label={props.label ?? 'Release notes'}
            startContent={<Icon icon="info" size="sm" color="secondary" />}
            endContent={<Badge label="New" variant="success" />}
          />
        </List>
      ),
    },
    {
      id: 'pressable',
      title: 'Press and link',
      description:
        'onClick makes the row one button; href makes it one link opened through LinkProvider.',
      props: {label: 'Notifications', isSelected: false},
      source: [
        '<List>',
        '  <ListItem',
        '    label="Notifications"',
        '    isSelected={false}',
        '    onClick={() => …}',
        '  />',
        '  <ListItem',
        '    label="Privacy policy"',
        '    href="https://example.com/privacy"',
        '    endContent={<Icon icon="chevronRight" size="sm" color="secondary" />}',
        '  />',
        '</List>',
      ].join('\n'),
      render: (props, state) => {
        const [isSelected, setSelected] = state.useValue('isSelected', false);
        return (
          <List>
            <ListItem
              {...props}
              label={props.label ?? 'Notifications'}
              isSelected={isSelected ?? false}
              onClick={() => setSelected(!(isSelected ?? false))}
            />
            <ListItem
              label="Privacy policy"
              href="https://example.com/privacy"
              endContent={
                <Icon icon="chevronRight" size="sm" color="secondary" />
              }
            />
          </List>
        );
      },
    },
    {
      id: 'long-press',
      title: 'Long press and spoken-only state',
      description:
        'Passed to Item: onLongPress after a 500 ms hold (the release does not also run onClick); stateLabel spoken after the name, never drawn.',
      props: {
        label: 'So What',
        description: 'Tap or hold the row',
        stateLabel: 'Now playing',
      },
      source: [
        '<List>',
        '  <ListItem',
        '    label="So What"',
        '    description="Tap or hold the row"',
        '    stateLabel="Now playing"',
        '    onClick={() => …}',
        '    onLongPress={() => …}',
        '  />',
        '</List>',
      ].join('\n'),
      render: (props, state) => {
        const [last, setLast] = state.useValue(
          'description',
          'Tap or hold the row',
        );
        return (
          <List>
            <ListItem
              {...props}
              label={props.label ?? 'So What'}
              description={last ?? 'Tap or hold the row'}
              onClick={() => setLast('Tapped')}
              onLongPress={() => setLast('Held')}
            />
          </List>
        );
      },
    },
    {
      id: 'first-line',
      title: 'Marks level with the first line',
      props: {
        align: 'first-line',
        label:
          'The nightly build is waiting for a reviewer to approve the release branch merge',
      },
      source: [
        '<List>',
        '  <ListItem',
        '    align="first-line"',
        '    label="The nightly build is waiting for a reviewer to approve the release branch merge"',
        '    startContent={<StatusDot variant="warning" label="Waiting" />}',
        '    endContent={<Text type="supporting" color="secondary">5m</Text>}',
        '  />',
        '</List>',
      ].join('\n'),
      render: props => (
        <List>
          <ListItem
            {...props}
            label={props.label ?? 'Waiting'}
            startContent={<StatusDot variant="warning" label="Waiting" />}
            endContent={
              <Text type="supporting" color="secondary">
                5m
              </Text>
            }
          />
        </List>
      ),
    },
  ],
  stories: [
    {id: 'selected', label: 'Selected', props: {isSelected: true}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'Secondary words'},
    },
    {
      id: 'pressable-selected',
      label: 'Pressable, selected',
      example: 'pressable',
      props: {isSelected: true},
    },
    {
      id: 'long-label',
      label: 'Long label, wraps',
      props: {
        label:
          'Quarterly planning notes for the regional design and engineering offsite in the spring',
      },
    },
    {
      id: 'long-label-and-description',
      label: 'Long label and description',
      props: {
        label:
          'Quarterly planning notes for the regional design and engineering offsite',
        description:
          'Shared with 14 people, last edited by the facilitator on Tuesday afternoon after the long review session',
      },
    },
    {
      id: 'long-text-with-slots',
      label: 'Long text with start and end content',
      example: 'slots',
      props: {
        label:
          'Release notes for version 2.4, including every migration step and known issue',
        description:
          'Published this morning by the platform team for every workspace',
      },
    },
    {
      id: 'unbroken-word',
      label: 'One long unbroken word',
      props: {
        label:
          'https://files.example.com/shared/quarterly-planning/regional-offsite/final-notes-v12.pdf',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese label and description',
      props: {label: '李小龍', description: '武術家與演員'},
    },
    {
      id: 'arabic',
      label: 'Arabic label and description',
      props: {label: 'مرحبا بالعالم', description: 'رسالة جديدة'},
    },
    {id: 'single-character', label: 'One character', props: {label: 'A'}},
    {id: 'empty-label', label: 'Empty label', props: {label: ''}},
    {
      id: 'selected-disabled',
      label: 'Selected and disabled',
      props: {isSelected: true, isDisabled: true},
    },
    {
      id: 'disabled-with-slots',
      label: 'Disabled, with start and end content',
      example: 'slots',
      props: {isDisabled: true},
    },
    {
      id: 'selected-with-slots',
      label: 'Selected, with start and end content',
      example: 'slots',
      props: {isSelected: true},
    },
    {
      id: 'align-start-long',
      label: 'Marks at the top of a wrapped label',
      example: 'first-line',
      props: {align: 'start'},
    },
    {
      id: 'align-center-long',
      label: 'Marks centred on a wrapped label',
      example: 'first-line',
      props: {align: 'center'},
    },
    {
      id: 'link-row-disabled',
      label: 'Link row, disabled',
      render: props => (
        <List>
          <ListItem
            {...props}
            label="Privacy policy"
            href="https://example.com/privacy"
            isDisabled
            endContent={
              <Icon icon="chevronRight" size="sm" color="secondary" />
            }
          />
        </List>
      ),
    },
    {
      id: 'long-end-content',
      label: 'Long end content',
      render: props => (
        <List>
          <ListItem
            {...props}
            label="Storage"
            endContent={
              <Text type="supporting" color="secondary">
                12.4 GB of 15 GB used across photos, mail and drive
              </Text>
            }
          />
        </List>
      ),
    },
    {
      id: 'label-end-badge',
      label: 'Badge after the label, pressable and toggle rows',
      render: props => (
        <List
          variant="insetGrouped"
          hasDividers
          density="table"
          rowMinHeight={50}>
          <ListItem
            {...props}
            label="Record audio"
            startContent={
              <Icon icon="microphone" size="sm" color="secondary" />
            }
            labelEndContent={<Badge label="Beta" appearance="outline" />}
            onClick={() => undefined}
          />
          <ListItem
            label="Ask by voice for a summary of everything shared with you this week"
            labelEndContent={<Badge label="Beta" appearance="outline" />}
            toggle={{isOn: true, onChange: () => undefined}}
          />
        </List>
      ),
    },
    {
      id: 'swipe-actions',
      label: 'Swipe actions on both sides',
      render: props => (
        <List>
          <ListItem
            {...props}
            label="Weekly report"
            description="Swipe either way"
            swipeActions={{
              leading: [
                {
                  id: 'pin',
                  label: 'Pin',
                  onActivate: () => undefined,
                  variant: 'accent',
                },
              ],
              trailing: [
                {id: 'archive', label: 'Archive', onActivate: () => undefined},
                {
                  id: 'delete',
                  label: 'Delete',
                  onActivate: () => undefined,
                  variant: 'destructive',
                  hasRemoval: true,
                },
              ],
            }}
          />
        </List>
      ),
    },
  ],
});
