// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {ButtonGroup} from '../ButtonGroup/ButtonGroup';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {ToggleButton} from './ToggleButton';
import {
  ToggleButtonGroup,
  type ToggleButtonGroupProps,
} from './ToggleButtonGroup';
import {TOGGLE_BUTTON_GROUP_CONTRACT} from './ToggleButtonGroup.contract';
import type {ExampleState} from '../examples/types';
import type {ToggleButtonProps} from './ToggleButton';

type Member = Pick<
  ToggleButtonProps,
  'label' | 'icon' | 'children' | 'isDisabled' | 'isLoading'
> & {value: string};

const MONTHS: ReadonlyArray<Member> = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
].map(month => ({label: month, value: month.toLowerCase()}));

/** A story's render: a controlled group of the given members (the default example's selection). */
function group(members: ReadonlyArray<Member>) {
  return (
    props: Partial<ToggleButtonGroupProps>,
    state: ExampleState<ToggleButtonGroupProps>,
  ) => {
    const [value, setValue] = state.useValue('value', props.value ?? ['start']);
    return (
      <ToggleButtonGroup
        {...props}
        label={props.label ?? 'Text alignment'}
        value={value ?? []}
        onChange={setValue}>
        {members.map(({value: memberValue, ...member}) => (
          <ToggleButton key={memberValue} {...member} value={memberValue} />
        ))}
      </ToggleButtonGroup>
    );
  };
}

export const examples = defineExamples<ToggleButtonGroupProps>({
  name: 'ToggleButtonGroup',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'value/onChange use the selected values as a list in both modes (single holds zero or one), not core\'s string | null for type="single": core\'s union has no portable form (type override).',
    },
    {
      kind: 'missing',
      text: 'The group is not a single focus stop with arrow-key movement between members (core roving focus); each member is its own element and focus stop.',
    },
    {
      kind: 'platform',
      text: 'On iOS the group root is a container named by the label (role group), but React Native 0.88 sets no UIAccessibility container type, so VoiceOver is not expected to announce a container’s name on entry; the label stays reachable as the hidden text element read before the first member. Not heard on a device.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['orientation', 'size'],
  examples: [
    {
      id: 'default',
      title: 'Single selection',
      props: {
        ...seed<ToggleButtonGroupProps>(
          'ToggleButtonGroup',
          TOGGLE_BUTTON_GROUP_CONTRACT,
        ),
        label: 'Text alignment',
        value: ['start'],
      },
      source: [
        '<ToggleButtonGroup',
        '  label="Text alignment"',
        '  value={["start"]}',
        '  onChange={setValue}',
        '>',
        '  <ToggleButton label="Start" value="start" />',
        '  <ToggleButton label="Center" value="center" />',
        '  <ToggleButton label="End" value="end" />',
        '</ToggleButtonGroup>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', ['start']);
        return (
          <ToggleButtonGroup
            {...props}
            label={props.label ?? 'Text alignment'}
            value={value ?? []}
            onChange={setValue}>
            <ToggleButton label="Start" value="start" />
            <ToggleButton label="Center" value="center" />
            <ToggleButton label="End" value="end" />
          </ToggleButtonGroup>
        );
      },
    },
    {
      id: 'multiple',
      title: 'Multiple selection',
      props: {label: 'Text style', type: 'multiple', value: ['bold']},
      source: [
        '<ToggleButtonGroup',
        '  label="Text style"',
        '  type="multiple"',
        '  value={["bold"]}',
        '  onChange={setValue}',
        '>',
        '  <ToggleButton label="Bold" value="bold" />',
        '  <ToggleButton label="Italic" value="italic" />',
        '  <ToggleButton label="Underline" value="underline" />',
        '</ToggleButtonGroup>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', ['bold']);
        return (
          <ToggleButtonGroup
            {...props}
            label={props.label ?? 'Text style'}
            value={value ?? []}
            onChange={setValue}>
            <ToggleButton label="Bold" value="bold" />
            <ToggleButton label="Italic" value="italic" />
            <ToggleButton label="Underline" value="underline" />
          </ToggleButtonGroup>
        );
      },
    },
    {
      id: 'in-a-button-group',
      title: 'Toggles in a ButtonGroup',
      description:
        'A ButtonGroup also joins standalone toggles; each keeps its own pressed state.',
      props: {label: 'View'},
      source: [
        '<ButtonGroup',
        '  label="View"',
        '>',
        '  <ToggleButton label="Columns" icon="viewColumns" isPressed />',
        '  <ToggleButton label="Search" icon="search" />',
        '</ButtonGroup>',
      ].join('\n'),
      render: props => (
        <ButtonGroup label={props.label ?? 'View'}>
          <ToggleButton label="Columns" icon="viewColumns" isPressed />
          <ToggleButton label="Search" icon="search" />
        </ButtonGroup>
      ),
    },
  ],
  stories: [
    {id: 'nothing-selected', label: 'Nothing selected', props: {value: []}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'multiple-none',
      label: 'Multiple, nothing selected',
      example: 'multiple',
      props: {value: []},
    },
    {
      id: 'multiple-all',
      label: 'Multiple, all selected',
      example: 'multiple',
      props: {value: ['bold', 'italic', 'underline']},
    },
    {
      id: 'multiple-disabled',
      label: 'Multiple, disabled with a selection',
      example: 'multiple',
      props: {value: ['bold', 'underline'], isDisabled: true},
    },
    {
      id: 'one-member-disabled',
      label: 'One member disabled',
      render: group([
        {label: 'Start', value: 'start'},
        {label: 'Center', value: 'center', isDisabled: true},
        {label: 'End', value: 'end'},
      ]),
    },
    {
      id: 'loading-member',
      label: 'One member loading',
      render: group([
        {label: 'Start', value: 'start'},
        {label: 'Center', value: 'center', isLoading: true},
        {label: 'End', value: 'end'},
      ]),
    },
    {
      id: 'single-member',
      label: 'A single member',
      render: group([{label: 'Start', value: 'start'}]),
    },
    {
      id: 'long-labels',
      label: 'Long member labels',
      render: group([
        {label: 'Align every line to the start edge', value: 'start'},
        {label: 'Center every line in the column', value: 'center'},
        {label: 'Align every line to the end edge', value: 'end'},
      ]),
    },
    {
      id: 'long-labels-vertical',
      label: 'Long member labels, vertical',
      props: {orientation: 'vertical'},
      render: group([
        {label: 'Align every line to the start edge', value: 'start'},
        {label: 'Center every line in the column', value: 'center'},
        {label: 'Align every line to the end edge', value: 'end'},
      ]),
    },
    {
      id: 'chinese-labels',
      label: 'Chinese labels',
      props: {label: '文本对齐'},
      render: group([
        {label: '左对齐', value: 'start'},
        {label: '居中', value: 'center'},
        {label: '右对齐', value: 'end'},
      ]),
    },
    {
      id: 'arabic-labels',
      label: 'Arabic labels',
      props: {label: 'محاذاة النص'},
      render: group([
        {label: 'البداية', value: 'start'},
        {label: 'الوسط', value: 'center'},
        {label: 'النهاية', value: 'end'},
      ]),
    },
    {
      id: 'icon-only-members',
      label: 'Icon-only members',
      props: {label: 'Layout', value: ['grid']},
      render: group([
        {label: 'Grid', value: 'grid', icon: 'grid'},
        {label: 'Table', value: 'table', icon: 'table'},
        {label: 'Columns', value: 'columns', icon: 'viewColumns'},
      ]),
    },
    {
      id: 'icon-and-words-members',
      label: 'Members with icons and words',
      props: {label: 'Layout', value: ['grid']},
      render: group([
        {label: 'Grid', value: 'grid', icon: 'grid', children: 'Grid'},
        {label: 'Table', value: 'table', icon: 'table', children: 'Table'},
        {
          label: 'Columns',
          value: 'columns',
          icon: 'viewColumns',
          children: 'Columns',
        },
      ]),
    },
    {
      id: 'twelve-members',
      label: 'Twelve members',
      props: {label: 'Month', value: ['jan']},
      render: group(MONTHS),
    },
    {
      id: 'twelve-members-vertical',
      label: 'Twelve members, vertical',
      props: {label: 'Month', value: ['jan'], orientation: 'vertical'},
      render: group(MONTHS),
    },
  ],
});
