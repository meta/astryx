// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {BaseTypeahead, type BaseTypeaheadProps} from './BaseTypeahead';
import {peopleSource} from './internal/samples';

export const examples = defineExamples<BaseTypeaheadProps>({
  name: 'BaseTypeahead',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Items are SearchableItem records ({id, label, auxiliaryData?}); core’s generic item type T has no portable form.',
    },
    {
      kind: 'missing',
      text: 'renderItem is web-only (a render function returning web UI): rows show the item label and auxiliaryData.description.',
    },
    {
      kind: 'missing',
      text: 'anchorRef is web-only: the panel always anchors to the input.',
    },
    {
      kind: 'missing',
      text: 'No arrow-key highlight or Enter-to-pick (core’s hardware-keyboard model).',
    },
    {
      kind: 'missing',
      text: 'The input’s name comes only from ariaLabelledBy, which React Native applies on Android; iOS reads the placeholder.',
    },
    {
      kind: 'platform',
      text: 'Without a LayerProvider the panel is drawn in place under the input and closes only on a pick or Android back.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Bare search input',
      description:
        'No border or token of its own: the caller draws the chrome. Picks are reported through onChange.',
      props: {
        searchSource: peopleSource,
        value: null,
        placeholder: 'Search people…',
        debounceMs: 0,
      },
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <BaseTypeahead',
        '    searchSource={{search: () => …, bootstrap: () => …}}',
        '    value={null}',
        '    placeholder="Search people…"',
        '    debounceMs={0}',
        '    onChange={setValue}',
        '  />',
        '  <Text type="supporting" color="secondary">',
        '    Nothing picked',
        '  </Text>',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? null);
        return (
          <VStack gap={2}>
            <BaseTypeahead
              {...props}
              searchSource={props.searchSource ?? peopleSource}
              value={value ?? null}
              onChange={setValue}
            />
            <Text type="supporting" color="secondary">
              {value ? `Picked: ${value.label}` : 'Nothing picked'}
            </Text>
          </VStack>
        );
      },
    },
  ],
  stories: [
    {
      id: 'entries-on-focus',
      label: 'Suggestions on focus',
      props: {hasEntriesOnFocus: true},
    },
    {
      id: 'min-query-2',
      label: 'Searches from two characters',
      props: {minQueryLength: 2},
    },
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'focusable-disabled',
      label: 'Disabled, still focusable',
      props: {isFocusableDisabled: true},
    },
    {
      id: 'menu-width',
      label: 'Narrow menu, three rows',
      props: {menuWidth: 240, maxMenuItems: 3},
    },
    {id: 'auto-focus', label: 'Focused on mount', props: {hasAutoFocus: true}},
    {
      id: 'picked',
      label: 'A person picked',
      props: {value: {id: 'ada', label: 'Ada Lovelace'}},
    },
    {
      id: 'picked-disabled',
      label: 'A person picked, disabled',
      props: {value: {id: 'ada', label: 'Ada Lovelace'}, isDisabled: true},
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        placeholder:
          'Search people by name, team, office location, manager or the projects they work on',
      },
    },
    {
      id: 'long-picked',
      label: 'Long picked name',
      props: {
        value: {
          id: 'long',
          label:
            'María José Carreño Quiñones de la Torre y Fernández-Villaverde',
        },
      },
    },
    {
      id: 'long-word',
      label: 'Long unbroken placeholder',
      props: {
        placeholder: 'people.directory.example.com/search?team=design-systems',
      },
    },
    {
      id: 'empty-placeholder',
      label: 'No placeholder words',
      props: {placeholder: ''},
    },
    {
      id: 'chinese',
      label: 'Chinese',
      props: {placeholder: '搜索人员…', value: {id: 'li', label: '李小龍'}},
    },
    {
      id: 'arabic',
      label: 'Arabic',
      props: {
        placeholder: 'ابحث عن الأشخاص…',
        value: {id: 'ar', label: 'مرحبا بالعالم'},
      },
    },
    {
      id: 'one-row',
      label: 'At most one row',
      props: {hasEntriesOnFocus: true, maxMenuItems: 1},
    },
    {
      id: 'narrowest-menu',
      label: 'Very narrow menu',
      props: {hasEntriesOnFocus: true, menuWidth: 120},
    },
  ],
});
