// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {Chip} from './Chip';
import {ChipGroup, type ChipGroupProps} from './ChipGroup';

const GENRES = [
  'Jazz',
  'Ambient',
  'Hip-hop',
  'Classical',
  'Folk',
  'Electronic',
  'Soul',
] as const;

export const examples = defineExamples<ChipGroupProps>({
  name: 'ChipGroup',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Ported from core ToggleButtonGroup; `layout`, and making value/onChange optional, are added here; core’s `orientation` is not offered.',
    },
    {
      kind: 'missing',
      text: 'The scrolling row has no edge fade and no scroll-to-selected on mount.',
    },
    {
      kind: 'missing',
      text: 'Under RTL the scrolling row converts React Native’s offset, which counts from the content’s left edge on iOS and Android, to the start edge (from React Native’s sources, unverified on a device).',
    },
    {
      kind: 'missing',
      text: 'No group role is exposed (React Native has no portable chip-group or radio-group role); the label is read as a leading region name.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['type', 'layout'],
  examples: [
    {
      id: 'default',
      title: 'Filter row, multiple selection',
      props: {
        label: 'Genres',
        type: 'multiple',
        value: ['Jazz'],
        layout: 'scroll',
      },
      source: [
        '<ChipGroup label="Genres" type="multiple" layout="scroll" value={value} onChange={setValue}>',
        '  <Chip value="Jazz" label="Jazz" />',
        '  <Chip value="Ambient" label="Ambient" />',
        '  {/* …more genres */}',
        '</ChipGroup>',
      ].join('\n'),
      render: (props, state) => {
        const [value = [], setValue] = state.useValue(
          'value',
          props.value ?? ['Jazz'],
        );
        return (
          <ChipGroup
            label="Genres"
            type="multiple"
            layout="scroll"
            {...props}
            value={value}
            onChange={setValue}>
            {GENRES.map(genre => (
              <Chip key={genre} value={genre} label={genre} />
            ))}
          </ChipGroup>
        );
      },
    },
    {
      id: 'suggestions',
      title: 'Suggestions with no selection',
      description:
        'Without value/onChange the members are plain chips: here suggestion prompts in a scrolling row.',
      props: {label: 'Suggested prompts', layout: 'scroll'},
      source:
        '<ChipGroup label="Suggested prompts" layout="scroll">\n  <Chip variant="suggestion" label="Plan a weekend trip" onClick={() => …} />\n  {/* …more prompts */}\n</ChipGroup>',
      render: props => (
        <ChipGroup label="Suggested prompts" layout="scroll" {...props}>
          {[
            'Plan a weekend trip',
            'Summarise this thread',
            'Draft a reply',
            'Explain like I’m five',
          ].map(prompt => (
            <Chip
              key={prompt}
              variant="suggestion"
              label={prompt}
              onClick={() => undefined}
            />
          ))}
        </ChipGroup>
      ),
    },
  ],
  stories: [
    {
      id: 'single',
      label: 'Single selection',
      props: {type: 'single', value: ['Folk']},
    },
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {id: 'small', label: 'Small', props: {size: 'sm'}},
    {id: 'large', label: 'Large', props: {size: 'lg'}},
    {id: 'none-selected', label: 'Nothing selected', props: {value: []}},
    {
      id: 'all-selected',
      label: 'Everything selected',
      props: {value: [...GENRES]},
    },
    {
      id: 'single-none',
      label: 'Single selection, nothing selected',
      props: {type: 'single', value: []},
    },
    {
      id: 'disabled-wrap',
      label: 'Disabled, wrapping, with selections',
      props: {isDisabled: true, layout: 'wrap', value: ['Jazz', 'Soul']},
    },
    {
      id: 'wrap-small',
      label: 'Wrapping, small',
      props: {layout: 'wrap', size: 'sm'},
    },
    {
      id: 'wrap-large',
      label: 'Wrapping, large',
      props: {layout: 'wrap', size: 'lg'},
    },
    {
      id: 'suggestions-wrap',
      label: 'Suggestions, wrapping',
      example: 'suggestions',
      props: {layout: 'wrap'},
    },
    {
      id: 'suggestions-disabled',
      label: 'Suggestions, disabled',
      example: 'suggestions',
      props: {isDisabled: true},
    },
    {
      id: 'many-scroll',
      label: 'Thirty chips in a scrolling row',
      render: (props, state) => {
        const [value = [], setValue] = state.useValue('value', ['Genre 1']);
        return (
          <ChipGroup
            {...props}
            label="Genres"
            layout="scroll"
            value={value}
            onChange={setValue}>
            {Array.from({length: 30}, (_, i) => (
              <Chip key={i} value={`Genre ${i + 1}`} label={`Genre ${i + 1}`} />
            ))}
          </ChipGroup>
        );
      },
    },
    {
      id: 'many-wrap',
      label: 'Thirty chips, wrapping',
      render: (props, state) => {
        const [value = [], setValue] = state.useValue('value', ['Genre 1']);
        return (
          <ChipGroup
            {...props}
            label="Genres"
            layout="wrap"
            value={value}
            onChange={setValue}>
            {Array.from({length: 30}, (_, i) => (
              <Chip key={i} value={`Genre ${i + 1}`} label={`Genre ${i + 1}`} />
            ))}
          </ChipGroup>
        );
      },
    },
    {
      id: 'long-labels-wrap',
      label: 'Long chip labels, wrapping',
      render: (props, state) => {
        const [value = [], setValue] = state.useValue('value', [
          'Jazz from the Blue Note years',
        ]);
        return (
          <ChipGroup
            {...props}
            label="Genres"
            layout="wrap"
            value={value}
            onChange={setValue}>
            {[
              'Jazz from the Blue Note years',
              'Ambient music for focused work',
              'Hip-hop',
              'Classical piano and chamber music',
              'Folk',
              'Electronic',
            ].map(genre => (
              <Chip key={genre} value={genre} label={genre} />
            ))}
          </ChipGroup>
        );
      },
    },
    {
      id: 'long-labels-scroll',
      label: 'Long chip labels, scrolling',
      render: (props, state) => {
        const [value = [], setValue] = state.useValue('value', [
          'Jazz from the Blue Note years',
        ]);
        return (
          <ChipGroup
            {...props}
            label="Genres"
            layout="scroll"
            value={value}
            onChange={setValue}>
            {[
              'Jazz from the Blue Note years',
              'Ambient music for focused work',
              'Hip-hop',
              'Classical piano and chamber music',
              'Folk',
              'Electronic',
            ].map(genre => (
              <Chip key={genre} value={genre} label={genre} />
            ))}
          </ChipGroup>
        );
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      render: (props, state) => {
        const [value = [], setValue] = state.useValue('value', ['爵士']);
        return (
          <ChipGroup
            {...props}
            label="音乐类型"
            layout="wrap"
            value={value}
            onChange={setValue}>
            {['爵士', '古典', 'موسيقى', 'جاز'].map(genre => (
              <Chip key={genre} value={genre} label={genre} />
            ))}
          </ChipGroup>
        );
      },
    },
    {
      id: 'one-chip',
      label: 'One chip',
      render: (props, state) => {
        const [value = [], setValue] = state.useValue('value', []);
        return (
          <ChipGroup
            {...props}
            label="Filters"
            layout="wrap"
            value={value}
            onChange={setValue}>
            <Chip value="open" label="Open now" />
          </ChipGroup>
        );
      },
    },
  ],
});
