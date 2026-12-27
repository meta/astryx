// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {CheckboxList} from './CheckboxList';
import {CheckboxListItem, type CheckboxListItemProps} from './CheckboxListItem';
import {CHECKBOX_LIST_ITEM_CONTRACT} from './CheckboxListItem.contract';

/** Collection mode: the list's value array decides every item; isChecked/onCheck are ignored. */
function Plans(props: Partial<CheckboxListItemProps>): React.JSX.Element {
  const [value, setValue] = React.useState<readonly string[]>(['pro']);
  return (
    <CheckboxList label="Plans to compare" value={value} onChange={setValue}>
      <CheckboxListItem label="Free" value="free" />
      {/* core's rich label `Pro plan <Badge/>` with aria-label: here the words are the label and the badge is endContent. */}
      <CheckboxListItem
        {...props}
        label="Pro plan"
        value="pro"
        endContent={<Badge label="Recommended" />}
      />
      <CheckboxListItem
        label="Enterprise"
        value="enterprise"
        description="Contact sales"
      />
    </CheckboxList>
  );
}

export const examples = defineExamples<CheckboxListItemProps>({
  name: 'CheckboxListItem',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'label is plain words: core’s rich ReactNode label (with links or buttons inside) and aria-label are web-only; put a Badge or count in endContent.',
    },
    {
      kind: 'missing',
      text: 'The row is one element, so a control inside endContent is not reached separately by VoiceOver or TalkBack (touch still reaches it).',
    },
    {
      kind: 'missing',
      text: 'Inside the library’s List (core standalone mode) the row does not read List’s density; it uses the balanced default.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Standalone item in a list',
      props: {
        ...seed<CheckboxListItemProps>(
          'CheckboxListItem',
          CHECKBOX_LIST_ITEM_CONTRACT,
        ),
        label: 'Show completed tasks',
        isChecked: false,
      },
      source: [
        '<CheckboxList',
        '  label="View options"',
        '>',
        '  <CheckboxListItem',
        '    label="Show completed tasks"',
        '    isChecked={false}',
        '    onCheck={setIsChecked}',
        '  />',
        '</CheckboxList>',
      ].join('\n'),
      render: (props, state) => {
        const [isChecked, setChecked] = state.useValue(
          'isChecked',
          props.isChecked ?? false,
        );
        return (
          <CheckboxList label="View options">
            <CheckboxListItem
              {...props}
              label={props.label ?? 'Show completed tasks'}
              isChecked={isChecked ?? false}
              onCheck={setChecked}
            />
          </CheckboxList>
        );
      },
    },
    {
      id: 'rich-label',
      title: 'Collection mode with a badge',
      description:
        'core’s “Rich label with an overriding accessible name”: the badge moves to endContent and the words name the checkbox.',
      props: {},
      source: [
        '<CheckboxList',
        '  label="Plans to compare"',
        '  value={["pro"]}',
        '  onChange={setValue}',
        '>',
        '  <CheckboxListItem label="Free" value="free" />',
        '  <CheckboxListItem',
        '    label="Pro plan"',
        '    value="pro"',
        '    endContent={<Badge label="Recommended" />}',
        '  />',
        '  <CheckboxListItem',
        '    label="Enterprise"',
        '    value="enterprise"',
        '    description="Contact sales"',
        '  />',
        '</CheckboxList>',
      ].join('\n'),
      render: props => <Plans {...props} />,
    },
  ],
  stories: [
    {id: 'checked', label: 'Checked', props: {isChecked: true}},
    {
      id: 'indeterminate',
      label: 'Indeterminate',
      props: {isChecked: 'indeterminate'},
    },
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'Includes tasks closed this week'},
    },
    {
      id: 'end-content',
      label: 'Count badge at the end',
      props: {endContent: <Badge label="12" />},
    },
    {
      id: 'first-line',
      label: 'Long label, box on the first line',
      props: {
        align: 'first-line',
        label:
          'Show tasks that were completed by anyone on the team, including archived projects',
      },
    },
    {
      id: 'start',
      label: 'Box at the top',
      props: {align: 'start', description: 'Aligned to the top of the text'},
    },
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'loading',
      label: 'Loading',
      props: {isLoading: true, isChecked: true},
    },
    {
      id: 'disabled-checked',
      label: 'Disabled, checked',
      props: {isDisabled: true, isChecked: true},
    },
    {
      id: 'loading-unchecked',
      label: 'Loading, unchecked',
      props: {isLoading: true, isChecked: false},
    },
    {
      id: 'long-label-centered',
      label: 'Long label, box centred',
      props: {
        label:
          'Show tasks that were completed by anyone on the team, including archived projects and tasks closed by automation',
      },
    },
    {
      id: 'long-everything',
      label: 'Long label, description and end content',
      props: {
        align: 'first-line',
        label:
          'Show tasks that were completed by anyone on the team, including archived projects',
        description:
          'Archived projects are read-only; their completed tasks still count toward the weekly report sent every Monday.',
        endContent: <Badge label="1,284" />,
      },
    },
    {
      id: 'long-word',
      label: 'A very long word',
      props: {
        label:
          'Donaudampfschifffahrtsgesellschaftskapitänswitwenrentenauszahlungsstelle',
      },
    },
    {
      id: 'long-badge',
      label: 'Long end badge',
      props: {endContent: <Badge label="Recommended for teams" />},
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {
        label: '显示已完成的任务',
        description: 'يشمل المهام المغلقة هذا الأسبوع',
      },
    },
    {
      id: 'disabled-description',
      label: 'Disabled with a description and badge',
      props: {
        isDisabled: true,
        description: 'Managed by your workspace admin',
        endContent: <Badge label="Admin" />,
      },
    },
    {
      id: 'rich-label-disabled',
      label: 'Collection mode, disabled item',
      example: 'rich-label',
      props: {isDisabled: true},
    },
    {
      id: 'rich-label-loading',
      label: 'Collection mode, loading item',
      example: 'rich-label',
      props: {isLoading: true},
    },
  ],
});
