// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {HStack} from '../HStack/HStack';
import {Chip, type ChipProps} from './Chip';

export const examples = defineExamples<ChipProps>({
  name: 'Chip',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Built over core Token: the variant set and the filter selection pair are this library’s own; Token’s `color` and `isLabelHidden` are not offered.',
    },
    {
      kind: 'missing',
      text: 'No elevated chip style and no avatar slot for input chips (an icon only).',
    },
    {
      kind: 'missing',
      text: 'The filter check replaces the leading icon at once; no check animation.',
    },
    {
      kind: 'missing',
      text: 'Not Compose FilterChip/AssistChip or a UIKit control: drawn with Views.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['variant', 'size'],
  examples: [
    {
      id: 'default',
      title: 'Filter chip',
      description: 'A checkbox: pressing turns it on (with a check) and off.',
      props: {label: 'Open now', variant: 'filter'},
      render: (props, state) => {
        const [isSelected = false, setSelected] = state.useValue(
          'isSelected',
          props.isSelected ?? false,
        );
        return (
          <Chip
            label="Open now"
            variant="filter"
            {...props}
            isSelected={isSelected}
            onSelectedChange={setSelected}
          />
        );
      },
    },
    {
      id: 'variants',
      title: 'Assist, suggestion and input chips',
      props: {},
      source: [
        '<HStack gap={2} wrap="wrap">',
        '  <Chip variant="assist" label="Directions" icon="arrowUp" onClick={() => …} />',
        '  <Chip variant="suggestion" label="What can you do?" onClick={() => …} />',
        '  <Chip variant="input" label="Ada Park" onRemove={() => …} />',
        '  <Chip variant="assist" label="Website" href="https://example.com" icon="externalLink" />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2} wrap="wrap">
          <Chip
            variant="assist"
            label="Directions"
            icon="arrowUp"
            onClick={() => undefined}
            {...props}
          />
          <Chip
            variant="suggestion"
            label="What can you do?"
            onClick={() => undefined}
            {...props}
          />
          <Chip
            variant="input"
            label="Ada Park"
            onRemove={() => undefined}
            {...props}
          />
          <Chip
            variant="assist"
            label="Website"
            href="https://example.com"
            icon="externalLink"
            {...props}
          />
        </HStack>
      ),
    },
    {
      id: 'end-content',
      title: 'Trailing count',
      description: 'The description is read as the chip’s accessibility hint.',
      props: {label: 'Sort', variant: 'assist'},
      render: props => (
        <HStack gap={2}>
          <Chip
            label="Sort"
            variant="assist"
            endContent={<Badge label="3" />}
            description="Opens the sort options"
            onClick={() => undefined}
            {...props}
          />
        </HStack>
      ),
    },
  ],
  stories: [
    {id: 'selected', label: 'Selected', props: {isSelected: true}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'disabled-selected',
      label: 'Disabled, selected',
      props: {isDisabled: true, isSelected: true},
    },
    {
      id: 'with-icon',
      label: 'Filter with an icon',
      props: {icon: 'calendar', label: 'This week'},
    },
    {
      id: 'with-icon-selected',
      label: 'Filter with an icon, selected (check replaces it)',
      props: {icon: 'calendar', label: 'This week', isSelected: true},
    },
    {
      id: 'small-selected',
      label: 'Small, selected',
      props: {size: 'sm', isSelected: true},
    },
    {
      id: 'large-selected',
      label: 'Large, selected',
      props: {size: 'lg', isSelected: true},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label: 'Open now and taking reservations for groups of eight or more',
      },
    },
    {
      id: 'long-word',
      label: 'A very long word',
      props: {label: 'Donaudampfschifffahrtsgesellschaftskapitän'},
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {label: '营业中 · مفتوح الآن'},
    },
    {id: 'one-letter', label: 'One letter', props: {label: 'A'}},
    {
      id: 'with-description',
      label: 'With a description (hint)',
      props: {description: 'Shows only places open right now'},
    },
    {
      id: 'input-long',
      label: 'Input chip with a long name',
      render: props => (
        <Chip
          {...props}
          variant="input"
          label="Ada Park-Lovelace (Finance, Europe and Middle East)"
          onRemove={() => undefined}
        />
      ),
    },
    {
      id: 'input-disabled',
      label: 'Input chip, disabled',
      render: props => (
        <Chip
          {...props}
          variant="input"
          label="Ada Park"
          isDisabled
          onRemove={() => undefined}
        />
      ),
    },
    {
      id: 'input-icon',
      label: 'Input chip with an icon',
      render: props => (
        <Chip
          {...props}
          variant="input"
          label="Ada Park"
          icon="person"
          onRemove={() => undefined}
        />
      ),
    },
    {
      id: 'assist-link-disabled',
      label: 'Link chip, disabled',
      render: props => (
        <Chip
          {...props}
          variant="assist"
          label="Website"
          icon="externalLink"
          href="https://example.com"
          isDisabled
        />
      ),
    },
    {
      id: 'suggestion-long',
      label: 'Long suggestion',
      render: props => (
        <Chip
          {...props}
          variant="suggestion"
          label="Summarise the last three weeks of this thread for someone who just joined the team"
          onClick={() => undefined}
        />
      ),
    },
    {
      id: 'end-content-long',
      label: 'Trailing count with a long label',
      example: 'end-content',
      props: {label: 'Sort by distance, then rating, then price'},
    },
    {
      id: 'end-content-disabled',
      label: 'Trailing count, disabled',
      example: 'end-content',
      props: {isDisabled: true},
    },
    {
      id: 'variants-small',
      label: 'Assist, suggestion and input, small',
      example: 'variants',
      props: {size: 'sm'},
    },
    {
      id: 'variants-large',
      label: 'Assist, suggestion and input, large',
      example: 'variants',
      props: {size: 'lg'},
    },
    {
      id: 'variants-disabled',
      label: 'Assist, suggestion and input, disabled',
      example: 'variants',
      props: {isDisabled: true},
    },
    {
      id: 'many',
      label: 'Twenty-four chips, wrapping',
      render: props => (
        <HStack gap={2} wrap="wrap">
          {Array.from({length: 24}, (_, i) => (
            <Chip
              key={i}
              {...props}
              label={`Filter ${i + 1}`}
              isSelected={i % 3 === 0}
              onSelectedChange={() => undefined}
            />
          ))}
        </HStack>
      ),
    },
  ],
});
