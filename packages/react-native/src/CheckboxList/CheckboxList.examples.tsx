// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {CheckboxList, type CheckboxListProps} from './CheckboxList';
import {CHECKBOX_LIST_CONTRACT} from './CheckboxList.contract';
import {CheckboxListItem} from './CheckboxListItem';

const CHANNELS = [
  {value: 'email', label: 'Email', description: 'A summary every morning'},
  {value: 'push', label: 'Push notifications'},
  {
    value: 'sms',
    label: 'Text messages',
    description: 'Carrier rates may apply',
  },
] as const;

const FILTERS = ['Open', 'In review', 'Closed'] as const;

/** core's select-all: a standalone item (isChecked/onCheck) inside a list with no value array. */
function SelectAllFilters(
  props: Partial<CheckboxListProps>,
): React.JSX.Element {
  const [chosen, setChosen] = React.useState<readonly string[]>(['Open']);
  const all =
    chosen.length === FILTERS.length
      ? true
      : chosen.length === 0
        ? false
        : 'indeterminate';
  const set = (filter: string, checked: boolean) =>
    setChosen(current =>
      checked
        ? [...current, filter]
        : current.filter(entry => entry !== filter),
    );
  return (
    <CheckboxList {...props} label={props.label ?? 'Status'}>
      <CheckboxListItem
        label="All statuses"
        isChecked={all}
        onCheck={checked => setChosen(checked ? [...FILTERS] : [])}
      />
      {FILTERS.map(filter => (
        <CheckboxListItem
          key={filter}
          label={filter}
          isChecked={chosen.includes(filter)}
          onCheck={checked => set(filter, checked)}
        />
      ))}
    </CheckboxList>
  );
}

export const examples = defineExamples<CheckboxListProps>({
  name: 'CheckboxList',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'changeAction (optimistic async change with a pending spinner on the toggled item) is web-only: it returns a promise; set isLoading on the item while your own change is pending.',
    },
    {
      kind: 'platform',
      text: 'disabledMessage shows on a long press of an item and is each item’s accessibility hint; core shows it on hover and keyboard focus.',
    },
    {
      kind: 'platform',
      text: 'isReadOnly blocks presses and keeps full colour, but React Native has no read-only accessibility state to tell screen readers.',
    },
    {
      kind: 'platform',
      text: 'The group has no group role: React Native 0.88 has none for a checkbox group, so the label and description are read as text before the items.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['density'],
  examples: [
    {
      id: 'default',
      title: 'Notification channels',
      props: {
        ...seed<CheckboxListProps>('CheckboxList', CHECKBOX_LIST_CONTRACT),
        label: 'Notify me by',
        value: ['email'],
      },
      source: [
        '<CheckboxList',
        '  label="Notify me by"',
        '  value={["email"]}',
        '  onChange={setValue}',
        '>',
        '  <CheckboxListItem',
        '    value="email"',
        '    label="Email"',
        '    description="A summary every morning"',
        '  />',
        '  <CheckboxListItem value="push" label="Push notifications" />',
        '  <CheckboxListItem',
        '    value="sms"',
        '    label="Text messages"',
        '    description="Carrier rates may apply"',
        '  />',
        '</CheckboxList>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? []);
        return (
          <CheckboxList
            {...props}
            label={props.label ?? 'Notify me by'}
            value={value ?? []}
            onChange={setValue}>
            {CHANNELS.map(channel => (
              <CheckboxListItem
                key={channel.value}
                value={channel.value}
                label={channel.label}
                {...('description' in channel
                  ? {description: channel.description}
                  : null)}
              />
            ))}
          </CheckboxList>
        );
      },
    },
    {
      id: 'select-all',
      title: 'Select all (standalone items)',
      description:
        'No value array: each item keeps its own isChecked and onCheck.',
      props: {label: 'Status'},
      source: [
        '<CheckboxList',
        '  label="Status"',
        '>',
        '  <CheckboxListItem',
        '    label="All statuses"',
        '    isChecked="indeterminate"',
        '    onCheck={() => …}',
        '  />',
        '  <CheckboxListItem label="Open" isChecked onCheck={() => …} />',
        '  <CheckboxListItem',
        '    label="In review"',
        '    isChecked={false}',
        '    onCheck={() => …}',
        '  />',
        '  <CheckboxListItem',
        '    label="Closed"',
        '    isChecked={false}',
        '    onCheck={() => …}',
        '  />',
        '</CheckboxList>',
      ].join('\n'),
      render: props => <SelectAllFilters {...props} />,
    },
  ],
  stories: [
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'Choose at least one'},
    },
    {id: 'label-hidden', label: 'Label hidden', props: {isLabelHidden: true}},
    {id: 'dividers', label: 'Dividers', props: {hasDividers: true}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'disabled-with-reason',
      label: 'Disabled with a reason',
      props: {isDisabled: true, disabledMessage: 'Notifications are paused'},
    },
    {id: 'read-only', label: 'Read-only', props: {isReadOnly: true}},
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Choose at least one channel'}},
    },
    {
      id: 'warning',
      label: 'Warning',
      props: {
        status: {
          type: 'warning',
          message: 'Text messages may be delayed abroad',
        },
      },
    },
    {
      id: 'success',
      label: 'Success',
      props: {status: {type: 'success', message: 'Preferences saved'}},
    },
    {
      id: 'status-no-message',
      label: 'Error with no message',
      props: {status: {type: 'error'}},
    },
    {
      id: 'all-checked',
      label: 'All checked',
      props: {value: ['email', 'push', 'sms']},
    },
    {id: 'none-checked', label: 'None checked', props: {value: []}},
    {
      id: 'compact-dividers',
      label: 'Compact with dividers',
      props: {density: 'compact', hasDividers: true},
    },
    {
      id: 'spacious-dividers',
      label: 'Spacious with dividers',
      props: {density: 'spacious', hasDividers: true},
    },
    {
      id: 'long-label',
      label: 'Long group label and description',
      props: {
        label:
          'Tell us every way you would like to hear about orders, deliveries, returns and account security',
        description:
          'You can change this at any time in Settings, and security alerts are always sent by email.',
      },
    },
    {
      id: 'disabled-error',
      label: 'Disabled with an error',
      props: {
        isDisabled: true,
        status: {type: 'error', message: 'Choose at least one channel'},
      },
    },
    {
      id: 'many-items',
      label: 'Twenty-four items',
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', ['topic-3']);
        return (
          <CheckboxList
            {...props}
            label="Topics"
            value={value ?? []}
            onChange={setValue}>
            {Array.from({length: 24}, (_, i) => (
              <CheckboxListItem
                key={i}
                value={`topic-${i + 1}`}
                label={`Topic ${i + 1}`}
              />
            ))}
          </CheckboxList>
        );
      },
    },
    {
      id: 'long-items',
      label: 'Long item labels and descriptions',
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', ['digest']);
        return (
          <CheckboxList
            {...props}
            label="Notify me by"
            value={value ?? []}
            onChange={setValue}
            hasDividers>
            <CheckboxListItem
              value="digest"
              label="A daily digest of every order, delivery, return and refund on your account"
              description="Sent at 7 AM in your time zone, with a link to each order’s tracking page and receipt."
            />
            <CheckboxListItem
              value="url"
              label="https://example.com/account/notifications/preferences/orders-and-deliveries"
            />
            <CheckboxListItem
              value="word"
              label="Donaudampfschifffahrtsgesellschaftskapitänswitwenrentenauszahlungsstelle"
            />
          </CheckboxList>
        );
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', ['email']);
        return (
          <CheckboxList
            {...props}
            label="通知方式"
            description="اختر طريقة واحدة على الأقل"
            value={value ?? []}
            onChange={setValue}>
            <CheckboxListItem
              value="email"
              label="电子邮件"
              description="每天早上一封摘要"
            />
            <CheckboxListItem value="sms" label="رسائل نصية" />
          </CheckboxList>
        );
      },
    },
    {
      id: 'item-states',
      label: 'Disabled, loading and indeterminate items',
      render: () => (
        <CheckboxList label="Sync">
          <CheckboxListItem
            label="Contacts"
            isChecked
            onCheck={() => undefined}
          />
          <CheckboxListItem
            label="Calendars"
            isChecked="indeterminate"
            onCheck={() => undefined}
          />
          <CheckboxListItem
            label="Photos"
            isLoading
            isChecked
            onCheck={() => undefined}
          />
          <CheckboxListItem
            label="Messages"
            isDisabled
            isChecked={false}
            onCheck={() => undefined}
          />
        </CheckboxList>
      ),
    },
    {
      id: 'one-item',
      label: 'One item',
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', []);
        return (
          <CheckboxList
            {...props}
            label="Agreement"
            value={value ?? []}
            onChange={setValue}>
            <CheckboxListItem value="terms" label="I agree to the terms" />
          </CheckboxList>
        );
      },
    },
  ],
});
