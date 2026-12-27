// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {MultiSelector, type MultiSelectorProps} from './MultiSelector';
import {MULTI_SELECTOR_CONTRACT} from './MultiSelector.contract';
import {MultiSelectorListPreview} from './internal/ListPreview';

const FRUIT = [
  {value: 'apple', label: 'Apple'},
  {value: 'orange', label: 'Orange'},
  {value: 'banana', label: 'Banana'},
  {value: 'cherry', label: 'Cherry'},
  {value: 'kiwi', label: 'Kiwi', disabled: true},
];

const COUNTRIES = [
  'Argentina',
  'Australia',
  'Austria',
  'Belgium',
  'Brazil',
  'Canada',
  'Chile',
  'China',
  'Colombia',
  'Denmark',
  'Egypt',
  'Finland',
  'France',
  'Germany',
  'Greece',
  'India',
  'Indonesia',
  'Ireland',
  'Italy',
  'Japan',
  'Kenya',
  'Mexico',
  'Morocco',
  'Netherlands',
  'New Zealand',
  'Nigeria',
  'Norway',
  'Peru',
  'Poland',
  'Portugal',
  'South Africa',
  'Spain',
  'Sweden',
  'Switzerland',
  'Thailand',
  'Turkey',
  'Ukraine',
  'United Kingdom',
  'United States',
  'Vietnam',
].map(name => ({value: name.toLowerCase().replace(/ /g, '-'), label: name}));
const LONG_OPTIONS = [
  {
    value: 'north',
    label: 'North-west coastal distribution centre and overflow warehouse',
  },
  {
    value: 'east',
    label: 'Eastern region retail stores, including the airport concessions',
  },
  {
    value: 'url',
    label:
      'https://inventory.example.com/regions/south/warehouses/central-depot',
  },
];
const NON_LATIN_OPTIONS = [
  {value: 'li', label: '李小龍'},
  {value: 'ar', label: 'مرحبا بالعالم'},
  {value: 'mixed', label: 'Mixed 李小龍 · مرحبا'},
];

/**
 * A tag list the create row adds to (the caller adds the option in the same update, as core asks). The open list is
 * drawn under the control (internal/ListPreview) with "design" typed, so its Create row shows.
 */
function Tags(props: Partial<MultiSelectorProps>): React.JSX.Element {
  const [options, setOptions] = React.useState([
    {value: 'bug', label: 'bug'},
    {value: 'docs', label: 'docs'},
  ]);
  const [value, setValue] = React.useState<ReadonlyArray<string>>(['bug']);
  const onChange: MultiSelectorProps['onChange'] = (next, change) => {
    if (change?.type === 'create') {
      setOptions(current => [
        ...current,
        {value: change.query, label: change.query},
      ]);
    }
    setValue(next);
  };
  return (
    <View>
      <MultiSelector
        {...props}
        label="Tags"
        options={options}
        value={value}
        hasSearch
        hasCreate
        triggerDisplay="labels"
        onChange={onChange}
      />
      <MultiSelectorListPreview
        label="Tags"
        options={options}
        value={value}
        hasSearch
        hasCreate
        query="design"
        onChange={onChange}
      />
    </View>
  );
}

export const examples = defineExamples<MultiSelectorProps>({
  name: 'MultiSelector',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'options take option objects only: core’s plain strings, dividers, sections and the per-option `action` node have no portable form.',
    },
    {
      kind: 'missing',
      text: 'formatValue, changeAction, renderOption, renderTrigger and handleRef are web-only (they return values, promises or web UI, or reference web elements).',
    },
    {
      kind: 'missing',
      text: 'No arrow-key or grid keyboard model in the panel (core’s hardware-keyboard behaviour).',
    },
    {
      kind: 'platform',
      text: 'Read-only is not conveyed to screen readers (React Native has no read-only state); the trigger only stops opening.',
    },
    {
      kind: 'platform',
      text: 'disabledMessage shows on a long press and is the accessibility hint; core shows it on hover/keyboard focus.',
    },
    {
      kind: 'platform',
      text: 'Without a LayerProvider the popover panel is drawn in place under the control: no flip, no clamp, no outside-tap dismissal.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size', 'variant'],
  examples: [
    {
      id: 'default',
      title: 'Closed field',
      props: {
        ...seed<MultiSelectorProps>('MultiSelector', MULTI_SELECTOR_CONTRACT),
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? []);
        return (
          <MultiSelector
            {...props}
            label={props.label ?? 'Fruit'}
            options={props.options ?? FRUIT}
            value={value ?? []}
            onChange={next => setValue(next)}
          />
        );
      },
    },
    {
      id: 'select-all-search',
      title: 'Select all and search',
      description: 'Select all is mixed while only some options are picked.',
      props: {
        label: 'Fruit',
        options: FRUIT,
        value: ['apple'],
        hasSelectAll: true,
        hasSearch: true,
        indicatorPosition: 'end',
      },
      source: [
        '// MultiSelectorListPreview is the doc site’s static drawing of the open list; in an app it opens from the MultiSelector.',
        '<>',
        '  <MultiSelector',
        '    label="Fruit"',
        '    options={[',
        '      {value: "apple", label: "Apple"},',
        '      {value: "orange", label: "Orange"},',
        '      {value: "banana", label: "Banana"},',
        '      {value: "cherry", label: "Cherry"},',
        '      {value: "kiwi", label: "Kiwi", disabled: true},',
        '    ]}',
        '    value={["apple"]}',
        '    hasSelectAll',
        '    hasSearch',
        '    indicatorPosition="end"',
        '    onChange={() => …}',
        '  />',
        '  <MultiSelectorListPreview',
        '    label="Fruit"',
        '    options={[',
        '      {value: "apple", label: "Apple"},',
        '      {value: "orange", label: "Orange"},',
        '      {value: "banana", label: "Banana"},',
        '      {value: "cherry", label: "Cherry"},',
        '      {value: "kiwi", label: "Kiwi", disabled: true},',
        '    ]}',
        '    value={["apple"]}',
        '    onChange={() => …}',
        '    hasSelectAll',
        '    hasSearch',
        '    indicatorPosition="end"',
        '  />',
        '</>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? []);
        const shared = {
          label: props.label ?? 'Fruit',
          options: props.options ?? FRUIT,
          value: value ?? [],
          onChange: (next: ReadonlyArray<string>) => setValue(next),
        };
        return (
          <View>
            <MultiSelector {...props} {...shared} />
            <MultiSelectorListPreview
              {...shared}
              hasSelectAll={props.hasSelectAll}
              hasSearch={props.hasSearch}
              indicatorPosition={props.indicatorPosition}
            />
          </View>
        );
      },
    },
    {
      id: 'create',
      title: 'Create from search',
      description: 'Typed text that matches no option offers a Create row.',
      props: {},
      source: [
        '// MultiSelectorListPreview is the doc site’s static drawing of the open list; in an app it opens from the MultiSelector.',
        '<>',
        '  <MultiSelector',
        '    label="Tags"',
        '    options={[',
        '      {value: "bug", label: "bug"},',
        '      {value: "docs", label: "docs"},',
        '    ]}',
        '    value={["bug"]}',
        '    hasSearch',
        '    hasCreate',
        '    triggerDisplay="labels"',
        '    onChange={() => …}',
        '  />',
        '  <MultiSelectorListPreview',
        '    label="Tags"',
        '    options={[',
        '      {value: "bug", label: "bug"},',
        '      {value: "docs", label: "docs"},',
        '    ]}',
        '    value={["bug"]}',
        '    hasSearch',
        '    hasCreate',
        '    query="design"',
        '    onChange={() => …}',
        '  />',
        '</>',
      ].join('\n'),
      render: props => <Tags {...props} />,
    },
    {
      id: 'bottom-sheet',
      title: 'Bottom sheet',
      description: 'The list opens in a bottom sheet.',
      props: {
        label: 'Fruit',
        options: FRUIT,
        value: ['apple', 'cherry'],
        triggerDisplay: 'badges',
        presentation: 'bottom-sheet',
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? []);
        return (
          <MultiSelector
            {...props}
            label={props.label ?? 'Fruit'}
            options={props.options ?? FRUIT}
            value={value ?? []}
            onChange={next => setValue(next)}
          />
        );
      },
    },
  ],
  stories: [
    {id: 'selected', label: 'Selected', props: {value: ['apple', 'banana']}},
    {
      id: 'labels',
      label: 'Selected, shown as labels',
      props: {value: ['apple', 'banana'], triggerDisplay: 'labels'},
    },
    {
      id: 'badges',
      label: 'Selected, shown as badges, two at most',
      props: {
        options: FRUIT,
        value: ['apple', 'orange', 'banana', 'cherry'],
        triggerDisplay: 'badges',
        maxBadges: 2,
      },
    },
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'Pick any number'},
    },
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Label hidden', props: {isLabelHidden: true}},
    {
      id: 'clear',
      label: 'Clear button',
      props: {value: ['apple'], hasClear: true},
    },
    {
      id: 'disabled',
      label: 'Disabled',
      props: {
        isDisabled: true,
        value: ['apple'],
        disabledMessage: 'Locked by your admin',
      },
    },
    {
      id: 'read-only',
      label: 'Read-only',
      props: {isReadOnly: true, value: ['apple']},
    },
    {id: 'loading', label: 'Loading', props: {isLoading: true}},
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Pick at least one'}},
    },
    {
      id: 'warning-detached',
      label: 'Warning, detached message',
      props: {
        status: {type: 'warning', message: 'Many selected'},
        statusVariant: 'detached',
        value: ['apple', 'orange'],
      },
    },
    {
      id: 'success-tooltip',
      label: 'Success, message in a tooltip',
      props: {
        status: {type: 'success', message: 'Saved'},
        statusVariant: 'tooltip',
      },
    },
    {id: 'start-icon', label: 'Start icon', props: {startIcon: 'funnel'}},
    {id: 'default-open', label: 'Open at first', props: {isDefaultOpen: true}},
    {
      id: 'empty',
      label: 'No options',
      props: {options: [], emptyText: 'No fruit in stock'},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Fruit to include in the weekly delivery for the office kitchen on the third floor',
      },
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        placeholder:
          'Choose every fruit the office kitchen should receive this week',
      },
    },
    {
      id: 'long-options-labels',
      label: 'Long options, shown as labels',
      props: {
        label: 'Regions',
        options: LONG_OPTIONS,
        value: ['north', 'east', 'url'],
        triggerDisplay: 'labels',
      },
    },
    {
      id: 'long-options-badges',
      label: 'Long options, shown as badges',
      props: {
        label: 'Regions',
        options: LONG_OPTIONS,
        value: ['north', 'east', 'url'],
        triggerDisplay: 'badges',
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic options',
      props: {
        label: '名字 · الأسماء',
        options: NON_LATIN_OPTIONS,
        value: ['li', 'ar'],
        triggerDisplay: 'labels',
      },
    },
    {
      id: 'many-options-open',
      label: '40 options with search, open',
      props: {
        label: 'Countries',
        options: COUNTRIES,
        hasSearch: true,
        hasSelectAll: true,
        isDefaultOpen: true,
      },
    },
    {
      id: 'many-selected-count',
      label: '12 selected, shown as a count',
      props: {
        label: 'Countries',
        options: COUNTRIES,
        value: COUNTRIES.slice(0, 12).map(option => option.value),
      },
    },
    {
      id: 'many-selected-labels',
      label: '12 selected, shown as labels',
      props: {
        label: 'Countries',
        options: COUNTRIES,
        value: COUNTRIES.slice(0, 12).map(option => option.value),
        triggerDisplay: 'labels',
      },
    },
    {
      id: 'many-selected-badges',
      label: '12 selected, shown as badges',
      props: {
        label: 'Countries',
        options: COUNTRIES,
        value: COUNTRIES.slice(0, 12).map(option => option.value),
        triggerDisplay: 'badges',
      },
    },
    {
      id: 'one-badge',
      label: 'Badges, one at most',
      props: {
        value: ['apple', 'orange', 'banana'],
        triggerDisplay: 'badges',
        maxBadges: 1,
      },
    },
    {
      id: 'all-selected',
      label: 'Every option selected',
      props: {
        value: ['apple', 'orange', 'banana', 'cherry'],
        triggerDisplay: 'labels',
      },
    },
    {
      id: 'all-disabled-options',
      label: 'Every option disabled',
      props: {
        options: FRUIT.map(option => ({...option, disabled: true})),
        isDefaultOpen: true,
      },
    },
    {
      id: 'single-option',
      label: 'One option',
      props: {options: [{value: 'apple', label: 'Apple'}], isDefaultOpen: true},
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'Pick at least one fruit, and no more than three, before the order closes on Thursday at noon',
        },
      },
    },
    {
      id: 'error-disabled',
      label: 'Error, disabled',
      props: {
        isDisabled: true,
        value: ['apple'],
        status: {type: 'error', message: 'Pick at least one'},
      },
    },
    {
      id: 'loading-selected',
      label: 'Loading, with a selection',
      props: {isLoading: true, value: ['apple', 'banana']},
    },
    {
      id: 'read-only-badges',
      label: 'Read-only, badges',
      props: {
        isReadOnly: true,
        value: ['apple', 'banana'],
        triggerDisplay: 'badges',
      },
    },
    {
      id: 'required-description-error',
      label: 'Required, description and error',
      props: {
        isRequired: true,
        description: 'Pick any number',
        status: {type: 'error', message: 'Pick at least one'},
      },
    },
    {
      id: 'icon-clear-labels',
      label: 'Start icon, clear button and labels',
      props: {
        startIcon: 'funnel',
        hasClear: true,
        value: ['apple', 'banana', 'cherry'],
        triggerDisplay: 'labels',
      },
    },
    {
      id: 'open-select-all-end',
      label: 'Open, select all, checks at the end',
      props: {
        hasSelectAll: true,
        value: ['apple'],
        indicatorPosition: 'end',
        isDefaultOpen: true,
      },
    },
    {
      id: 'adaptive',
      label: 'Adaptive presentation',
      example: 'bottom-sheet',
      props: {presentation: 'adaptive'},
    },
    {
      id: 'bottom-sheet-many',
      label: 'Bottom sheet, 40 options',
      example: 'bottom-sheet',
      props: {options: COUNTRIES, value: [], hasSearch: true},
    },
  ],
});
