// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {IconButton} from '../IconButton/IconButton';
import {ButtonGroup, type ButtonGroupProps} from './ButtonGroup';
import {BUTTON_GROUP_CONTRACT} from './ButtonGroup.contract';

export const examples = defineExamples<ButtonGroupProps>({
  name: 'ButtonGroup',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'The group is not a single focus stop with arrow-key movement between members (core roving focus); each member is its own element and focus stop.',
    },
    {
      kind: 'missing',
      text: 'On iOS the group root is a container named by the label (role group), but React Native 0.88 sets no UIAccessibility container type, so VoiceOver is not expected to announce a container’s name on entry; the label stays reachable as the hidden text element read before the first member. Not heard on a device.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['orientation', 'size', 'elevation'],
  examples: [
    {
      id: 'default',
      title: 'Button group',
      props: {...seed<ButtonGroupProps>('ButtonGroup', BUTTON_GROUP_CONTRACT)},
      source: [
        '<ButtonGroup',
        '  label="Actions"',
        '>',
        '  <Button label="Copy" />',
        '  <Button label="Cut" />',
        '  <Button label="Paste" />',
        '</ButtonGroup>',
      ].join('\n'),
      render: props => (
        <ButtonGroup {...props} label={props.label ?? 'Actions'}>
          <Button label="Copy" />
          <Button label="Cut" />
          <Button label="Paste" />
        </ButtonGroup>
      ),
    },
    {
      id: 'icon-buttons',
      title: 'Icon buttons',
      description: 'Each icon button is named by its label.',
      props: {label: 'History'},
      source: [
        '<ButtonGroup',
        '  label="History"',
        '>',
        '  <IconButton label="Previous" icon="chevronLeft" />',
        '  <IconButton label="Next" icon="chevronRight" />',
        '</ButtonGroup>',
      ].join('\n'),
      render: props => (
        <ButtonGroup {...props} label={props.label ?? 'History'}>
          <IconButton label="Previous" icon="chevronLeft" />
          <IconButton label="Next" icon="chevronRight" />
        </ButtonGroup>
      ),
    },
    {
      id: 'member-size',
      title: 'A member keeps its own size',
      description: 'The group is sm; Play sets its own size (lg).',
      props: {label: 'Playback', size: 'sm'},
      source: [
        '<ButtonGroup',
        '  label="Playback"',
        '  size="sm"',
        '>',
        '  <IconButton label="Previous" icon="previous" />',
        '  <IconButton label="Play" icon="play" size="lg" />',
        '  <IconButton label="Next" icon="next" />',
        '</ButtonGroup>',
      ].join('\n'),
      render: props => (
        <ButtonGroup {...props} label={props.label ?? 'Playback'}>
          <IconButton label="Previous" icon="previous" />
          <IconButton label="Play" icon="play" size="lg" />
          <IconButton label="Next" icon="next" />
        </ButtonGroup>
      ),
    },
  ],
  stories: [
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'icon-buttons-disabled',
      label: 'Icon buttons, disabled',
      example: 'icon-buttons',
      props: {isDisabled: true},
    },
    {
      id: 'vertical-icons',
      label: 'Vertical icon buttons',
      example: 'icon-buttons',
      props: {orientation: 'vertical'},
    },
    {
      id: 'single',
      label: 'One button',
      render: props => (
        <ButtonGroup {...props} label={props.label ?? 'Actions'}>
          <Button label="Copy" />
        </ButtonGroup>
      ),
    },
    {
      id: 'long-labels',
      label: 'Long button labels',
      render: props => (
        <ButtonGroup {...props} label={props.label ?? 'Actions'}>
          <Button label="Copy the link to this document" />
          <Button label="Move to the shared team folder" />
          <Button label="Download as PDF" />
        </ButtonGroup>
      ),
    },
    {
      id: 'long-labels-vertical',
      label: 'Long labels, vertical',
      props: {orientation: 'vertical'},
      render: props => (
        <ButtonGroup {...props} label={props.label ?? 'Actions'}>
          <Button label="Copy the link to this document" />
          <Button label="Move to the shared team folder with everyone on the project" />
          <Button label="Download" />
        </ButtonGroup>
      ),
    },
    {
      id: 'many',
      label: 'Twelve buttons',
      render: props => (
        <ButtonGroup {...props} label={props.label ?? 'Months'}>
          {[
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
          ].map(month => (
            <Button key={month} label={month} />
          ))}
        </ButtonGroup>
      ),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      render: props => (
        <ButtonGroup {...props} label={props.label ?? '操作'}>
          <Button label="复制" />
          <Button label="قص" />
          <Button label="粘贴" />
        </ButtonGroup>
      ),
    },
    {
      id: 'mixed',
      label: 'Buttons and icon buttons together',
      props: {size: 'lg', elevation: 'high'},
      render: props => (
        <ButtonGroup {...props} label={props.label ?? 'Formatting'}>
          <IconButton label="Bold" icon="richtext:bold" />
          <Button label="Paragraph" />
          <IconButton label="More" icon="moreVertical" />
        </ButtonGroup>
      ),
    },
    {
      id: 'small-disabled-elevated',
      label: 'Small, elevated and disabled',
      props: {size: 'sm', elevation: 'med', isDisabled: true},
    },
  ],
});
