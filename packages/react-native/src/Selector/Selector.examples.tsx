// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {ScrollView, View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {IconButton} from '../IconButton/IconButton';
import {SelectorListPreview} from './internal/ListPreview';
import {Selector, type SelectorProps} from './Selector';
import {SELECTOR_CONTRACT} from './Selector.contract';
import type {SelectorBodyProps} from './Selector.shared';
import {useSelectorStyles} from './Selector.styles';

const FRUIT = [
  {value: 'apple', label: 'Apple'},
  {value: 'orange', label: 'Orange'},
  {value: 'banana', label: 'Banana'},
];

const COUNTRIES = [
  {value: 'ar', label: 'Argentina'},
  {value: 'au', label: 'Australia'},
  {value: 'br', label: 'Brazil'},
  {value: 'ca', label: 'Canada'},
  {value: 'de', label: 'Germany'},
  {value: 'in', label: 'India'},
  {value: 'jp', label: 'Japan'},
  {value: 'mx', label: 'Mexico'},
  {value: 'nz', label: 'New Zealand'},
  {value: 'us', label: 'United States'},
];

const LONG_OPTIONS = [
  {
    value: 'long',
    label:
      'Organic Honeycrisp apples from the Yakima Valley, picked this week and delivered chilled',
  },
  {
    value: 'url',
    label:
      'https://grove.example.com/catalog/apples/honeycrisp/organic/yakima-valley-2026-harvest',
  },
  {value: 'short', label: 'Apple'},
];

const MANY_OPTIONS = Array.from({length: 50}, (_, index) => ({
  value: `w-${index + 1}`,
  label: `Warehouse ${index + 1}`,
}));

/** A toolbar row: a secondary selector beside a secondary button, a ghost selector beside a ghost button; one line that scrolls when it does not fit. */
function Toolbar(props: Partial<SelectorProps>): React.JSX.Element {
  const [sort, setSort] = React.useState('recent');
  const [view, setView] = React.useState('list');
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <HStack gap={2}>
        <IconButton label="Filter" icon="funnel" variant="secondary" />
        <Selector
          {...props}
          label="Sort"
          isLabelHidden
          variant="secondary"
          options={[
            {value: 'recent', label: 'Newest'},
            {value: 'name', label: 'Name'},
          ]}
          value={sort}
          onChange={setSort}
        />
        <Selector
          {...props}
          label="View"
          isLabelHidden
          variant="ghost"
          options={[
            {value: 'list', label: 'List'},
            {value: 'grid', label: 'Grid'},
          ]}
          value={view}
          onChange={setView}
        />
        <IconButton label="Search" icon="search" variant="ghost" />
      </HStack>
    </ScrollView>
  );
}

/** iOS pop-up: the control, with the open list drawn over it (internal/ListPreview). */
function PopUpOpen({
  control,
  list,
}: {
  control: React.ReactNode;
  list: React.ReactNode;
}): React.JSX.Element {
  const styles = useSelectorStyles();
  return (
    <View style={styles.sample.over}>
      <View style={styles.sample.under}>{control}</View>
      {list}
    </View>
  );
}

/** On iOS the module resolves to Selector.ios.tsx, on Android to Selector.android.tsx; both accept their menuStyle. */
const PlatformSelector =
  Selector as unknown as React.ComponentType<SelectorBodyProps>;

export const examples = defineExamples<SelectorProps>({
  name: 'Selector',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'options take option objects only: core’s plain strings, dividers ({type: "divider"}) and sections ({type: "section"}) have no portable form, and an option’s description, icon and secondary control are web-only (upstream additions).',
    },
    {
      kind: 'missing',
      text: 'renderOption and renderValue are web-only (render functions returning web UI); rows always show the option label.',
    },
    {
      kind: 'platform',
      text: 'Clearing reports "" through onChange; core reports null (the portable callback takes a string).',
    },
    {
      kind: 'missing',
      text: 'No keyboard typeahead on the closed trigger and no arrow-key highlight in the panel (core’s hardware-keyboard model).',
    },
    {
      kind: 'missing',
      text: 'iOS menuStyle="popUp" opens the drawn panel over the control but does not move the selected row over the trigger as UIKit does.',
    },
    {
      kind: 'platform',
      text: 'iOS system menu (SystemMenuProvider with the platform package): only a pullDown or popUp list of at most 8 options with no search, no clear button and not loading opens as UIKit’s menu (both styles anchor UIKit’s menu at the control; UIKit’s pop-up title-changing button is not used, since the control is Astryx’s); longer, searchable or clearable lists keep the drawn panel.',
    },
    {
      kind: 'platform',
      text: 'Read-only is not conveyed to screen readers (React Native has no read-only state); the trigger only stops opening.',
    },
    {
      kind: 'missing',
      text: 'disabledMessage shows on a long press and is the accessibility hint; core shows it on hover/keyboard focus.',
    },
    {
      kind: 'platform',
      text: 'Without a LayerProvider the panel is drawn in place under the control: no flip, no clamp, no outside-tap dismissal.',
    },
    {
      kind: 'platform',
      text: 'The open anchored list is an accessibility modal on iOS (the layer host takes accessibilityViewIsModal; focus moves to the selected row, escape closes it). TalkBack has no sibling-modal equivalent here, so on Android the page beside the list stays reachable; whether VoiceOver stays inside was checked in the simulator’s accessibility tree, not heard on a device.',
    },
  ],
  nativeAdditions: ['iOS system menu'],
  platforms: ['ios', 'android'],
  grid: ['size', 'variant'],
  examples: [
    {
      id: 'default',
      title: 'Selector',
      props: {...seed<SelectorProps>('Selector', SELECTOR_CONTRACT)},
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value);
        return (
          <Selector
            {...props}
            label={props.label ?? 'Fruit'}
            options={props.options ?? FRUIT}
            {...(value !== undefined ? {value} : null)}
            onChange={setValue}
          />
        );
      },
    },
    {
      id: 'search',
      title: 'Searchable list',
      description: 'The match count is announced as you type.',
      props: {
        label: 'Country',
        options: COUNTRIES,
        hasSearch: true,
        placeholder: 'Choose a country',
        searchPlaceholder: 'Search countries',
      },
      source: [
        '// SelectorListPreview is the doc site’s static drawing of the open list; in an app it opens from the Selector.',
        '<>',
        '  <Selector',
        '    label="Country"',
        '    options={[',
        '      {value: "ar", label: "Argentina"},',
        '      {value: "au", label: "Australia"},',
        '      {value: "br", label: "Brazil"},',
        '      {value: "ca", label: "Canada"},',
        '      {value: "de", label: "Germany"},',
        '      {value: "in", label: "India"},',
        '      {value: "jp", label: "Japan"},',
        '      {value: "mx", label: "Mexico"},',
        '      {value: "nz", label: "New Zealand"},',
        '      {value: "us", label: "United States"},',
        '    ]}',
        '    hasSearch',
        '    placeholder="Choose a country"',
        '    searchPlaceholder="Search countries"',
        '    onChange={setValue}',
        '  />',
        '  <SelectorListPreview',
        '    label="Country"',
        '    options={[',
        '      {value: "ar", label: "Argentina"},',
        '      {value: "au", label: "Australia"},',
        '      {value: "br", label: "Brazil"},',
        '      {value: "ca", label: "Canada"},',
        '      {value: "de", label: "Germany"},',
        '      {value: "in", label: "India"},',
        '      {value: "jp", label: "Japan"},',
        '      {value: "mx", label: "Mexico"},',
        '      {value: "nz", label: "New Zealand"},',
        '      {value: "us", label: "United States"},',
        '    ]}',
        '    onChange={setValue}',
        '    hasSearch',
        '    searchPlaceholder="Search countries"',
        '    query="an"',
        '  />',
        '</>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value);
        const shared = {
          label: props.label ?? 'Country',
          options: props.options ?? COUNTRIES,
          ...(value !== undefined ? {value} : null),
          onChange: setValue,
        };
        return (
          <View>
            <Selector {...props} {...shared} />
            <SelectorListPreview
              {...shared}
              hasSearch={props.hasSearch}
              searchPlaceholder={props.searchPlaceholder}
              emptySearchText={props.emptySearchText}
              query="an"
            />
          </View>
        );
      },
    },
    {
      id: 'disabled-options',
      title: 'Disabled options',
      description: 'A disabled option keeps its place and cannot be picked.',
      props: {
        label: 'Shipping',
        options: [
          {value: 'standard', label: 'Standard'},
          {value: 'express', label: 'Express', disabled: true},
          {value: 'pickup', label: 'Store pickup'},
        ],
        value: 'standard',
      },
      source: [
        '// SelectorListPreview is the doc site’s static drawing of the open list; in an app it opens from the Selector.',
        '<>',
        '  <Selector',
        '    label="Shipping"',
        '    options={[',
        '      {value: "standard", label: "Standard"},',
        '      {value: "express", label: "Express", disabled: true},',
        '      {value: "pickup", label: "Store pickup"},',
        '    ]}',
        '    value="standard"',
        '    onChange={setValue}',
        '  />',
        '  <SelectorListPreview',
        '    label="Shipping"',
        '    options={[',
        '      {value: "standard", label: "Standard"},',
        '      {value: "express", label: "Express", disabled: true},',
        '      {value: "pickup", label: "Store pickup"},',
        '    ]}',
        '    value="standard"',
        '    onChange={setValue}',
        '  />',
        '</>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value);
        const shared = {
          label: props.label ?? 'Shipping',
          options: props.options ?? [],
          ...(value !== undefined ? {value} : null),
          onChange: setValue,
        };
        return (
          <View>
            <Selector {...props} {...shared} />
            <SelectorListPreview {...shared} />
          </View>
        );
      },
    },
    {
      id: 'toolbar',
      title: 'Toolbar selectors',
      description: 'Secondary and ghost selectors beside matching buttons.',
      props: {},
      source: [
        '<ScrollView',
        '  horizontal',
        '  showsHorizontalScrollIndicator={false}',
        '>',
        '  <HStack gap={2}>',
        '    <IconButton',
        '      label="Filter"',
        '      icon="funnel"',
        '      variant="secondary"',
        '    />',
        '    <Selector',
        '      label="Sort"',
        '      isLabelHidden',
        '      variant="secondary"',
        '      options={[',
        '        {value: "recent", label: "Newest"},',
        '        {value: "name", label: "Name"},',
        '      ]}',
        '      value="recent"',
        '      onChange={setValue}',
        '    />',
        '    <Selector',
        '      label="View"',
        '      isLabelHidden',
        '      variant="ghost"',
        '      options={[',
        '        {value: "list", label: "List"},',
        '        {value: "grid", label: "Grid"},',
        '      ]}',
        '      value="list"',
        '      onChange={setValue}',
        '    />',
        '    <IconButton label="Search" icon="search" variant="ghost" />',
        '  </HStack>',
        '</ScrollView>',
      ].join('\n'),
      render: props => <Toolbar {...props} />,
    },
    {
      id: 'ios-pop-up',
      title: 'iOS pop-up menu',
      description: 'menuStyle="popUp" opens the list over the control.',
      platforms: ['ios'],
      props: {
        label: 'Fruit',
        options: FRUIT,
        value: 'orange',
        isLabelHidden: true,
      },
      source: [
        '// SelectorListPreview is the doc site’s static drawing of the open list; in an app it opens from the Selector.',
        '<>',
        '  <Selector',
        '    label="Fruit"',
        '    options={[',
        '      {value: "apple", label: "Apple"},',
        '      {value: "orange", label: "Orange"},',
        '      {value: "banana", label: "Banana"},',
        '    ]}',
        '    value="orange"',
        '    isLabelHidden',
        '    onChange={setValue}',
        '    menuStyle="popUp"',
        '  />',
        '  <SelectorListPreview',
        '    label="Fruit"',
        '    options={[',
        '      {value: "apple", label: "Apple"},',
        '      {value: "orange", label: "Orange"},',
        '      {value: "banana", label: "Banana"},',
        '    ]}',
        '    value="orange"',
        '    onChange={setValue}',
        '    isOver',
        '  />',
        '</>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value);
        const shared = {
          label: props.label ?? 'Fruit',
          options: props.options ?? FRUIT,
          ...(value !== undefined ? {value} : null),
          onChange: setValue,
        };
        return (
          <PopUpOpen
            control={
              <PlatformSelector {...props} {...shared} menuStyle="popUp" />
            }
            list={<SelectorListPreview {...shared} isOver />}
          />
        );
      },
    },
    {
      id: 'android-bottom-sheet',
      title: 'Android bottom sheet',
      description: 'menuStyle="bottomSheet" opens the list in a bottom sheet.',
      platforms: ['android'],
      props: {label: 'Fruit', options: FRUIT, value: 'orange'},
      source: [
        '<Selector',
        '  label="Fruit"',
        '  options={[',
        '    {value: "apple", label: "Apple"},',
        '    {value: "orange", label: "Orange"},',
        '    {value: "banana", label: "Banana"},',
        '  ]}',
        '  value="orange"',
        '  onChange={setValue}',
        '  menuStyle="bottomSheet"',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value);
        return (
          <PlatformSelector
            {...props}
            label={props.label ?? 'Fruit'}
            options={props.options ?? FRUIT}
            {...(value !== undefined ? {value} : null)}
            onChange={setValue}
            menuStyle="bottomSheet"
          />
        );
      },
    },
  ],
  stories: [
    {id: 'selected', label: 'Selected', props: {value: 'orange'}},
    {
      id: 'placeholder',
      label: 'Placeholder',
      props: {placeholder: 'Choose a fruit'},
    },
    {
      id: 'description',
      label: 'Description',
      props: {description: 'Used for the smoothie of the day'},
    },
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Hidden label', props: {isLabelHidden: true}},
    {
      id: 'clear',
      label: 'Clear button',
      props: {value: 'apple', hasClear: true},
    },
    {
      id: 'disabled',
      label: 'Disabled',
      props: {
        isDisabled: true,
        value: 'banana',
        disabledMessage: 'Fruit is fixed for this order',
      },
    },
    {
      id: 'read-only',
      label: 'Read-only',
      props: {isReadOnly: true, value: 'banana'},
    },
    {id: 'loading', label: 'Loading', props: {isLoading: true}},
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Pick a fruit'}},
    },
    {
      id: 'warning-detached',
      label: 'Warning, detached message',
      props: {
        value: 'banana',
        status: {type: 'warning', message: 'Low stock'},
        statusVariant: 'detached',
      },
    },
    {
      id: 'success-tooltip',
      label: 'Success, message in a tooltip',
      props: {
        value: 'apple',
        status: {type: 'success', message: 'In season'},
        statusVariant: 'tooltip',
      },
    },
    {
      id: 'indicator-start',
      label: 'Check mark at the start',
      props: {value: 'apple', indicatorPosition: 'start'},
    },
    {id: 'start-icon', label: 'Start icon', props: {startIcon: 'funnel'}},
    {
      id: 'empty',
      label: 'No options',
      props: {options: [], emptyText: 'No fruit in stock'},
    },
    {
      id: 'search-empty-search-text',
      label: 'Search, custom no-match text',
      example: 'search',
      props: {emptySearchText: 'No country matches'},
    },
    // Moved off the page (more than six examples).
    {
      id: 'no-match',
      label: 'Search with no match',
      props: {
        label: 'Country',
        options: COUNTRIES,
        hasSearch: true,
        placeholder: 'Choose a country',
        searchPlaceholder: 'Search countries',
        emptySearchText: 'No country matches',
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value);
        const shared = {
          label: props.label ?? 'Country',
          options: props.options ?? COUNTRIES,
          ...(value !== undefined ? {value} : null),
          onChange: setValue,
        };
        return (
          <View>
            <Selector {...props} {...shared} />
            <SelectorListPreview
              {...shared}
              hasSearch={props.hasSearch}
              searchPlaceholder={props.searchPlaceholder}
              emptySearchText={props.emptySearchText}
              query="Atlantis"
            />
          </View>
        );
      },
    },
    // Edge cases.
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Which fruit should go into the smoothie of the day for the morning menu?',
      },
    },
    {
      id: 'long-value',
      label: 'Long selected option',
      props: {options: LONG_OPTIONS, value: 'long'},
    },
    {
      id: 'long-value-icon-clear',
      label: 'Long selected option with icon and clear button',
      props: {
        options: LONG_OPTIONS,
        value: 'long',
        startIcon: 'funnel',
        hasClear: true,
      },
    },
    {
      id: 'unbroken-value',
      label: 'Unbroken selected option',
      props: {options: LONG_OPTIONS, value: 'url'},
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic options',
      props: {
        label: '水果 · فاكهة',
        options: [
          {value: 'apple', label: '苹果'},
          {value: 'orange', label: 'برتقال'},
          {value: 'mixed', label: 'Banana · 香蕉 · موز'},
        ],
        value: 'orange',
      },
    },
    {
      id: 'many-options',
      label: '50 options',
      props: {label: 'Warehouse', options: MANY_OPTIONS, value: 'w-37'},
    },
    {
      id: 'many-options-search',
      label: '50 options with search',
      example: 'search',
      props: {label: 'Warehouse', options: MANY_OPTIONS, value: 'w-37'},
    },
    {
      id: 'one-option',
      label: 'One option',
      props: {options: [{value: 'apple', label: 'Apple'}], value: 'apple'},
    },
    {
      id: 'all-disabled',
      label: 'Every option disabled',
      example: 'disabled-options',
      props: {
        options: FRUIT.map(option => ({...option, disabled: true})),
        value: 'orange',
      },
    },
    {
      id: 'unknown-value',
      label: 'Value not among the options',
      props: {value: 'mango'},
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        placeholder: 'Choose the fruit that goes into the smoothie of the day',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'We use this fruit for the smoothie of the day at every location, and the menu boards update automatically at 6 AM local time.',
      },
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'Pick a fruit that is in stock at every location; banana is sold out in three of the five stores this week.',
        },
      },
    },
    {
      id: 'disabled-error',
      label: 'Disabled with an error',
      props: {
        isDisabled: true,
        value: 'banana',
        status: {type: 'error', message: 'Banana is sold out'},
      },
    },
    {
      id: 'read-only-clear',
      label: 'Read-only with a clear button',
      props: {isReadOnly: true, value: 'banana', hasClear: true},
    },
    {
      id: 'loading-value',
      label: 'Loading with a value',
      props: {isLoading: true, value: 'apple'},
    },
    {
      id: 'loading-disabled',
      label: 'Loading, disabled',
      props: {isLoading: true, isDisabled: true},
    },
    {
      id: 'hidden-label-error',
      label: 'Hidden label with an error',
      props: {
        isLabelHidden: true,
        status: {type: 'error', message: 'Pick a fruit'},
      },
    },
    {
      id: 'everything',
      label: 'Required, description, icon, clear button and error',
      props: {
        isRequired: true,
        description: 'Used for the smoothie of the day',
        startIcon: 'funnel',
        hasClear: true,
        value: 'banana',
        status: {type: 'error', message: 'Banana is sold out'},
      },
    },
    {
      id: 'small-icon-clear',
      label: 'Small with icon and clear button',
      props: {size: 'sm', startIcon: 'funnel', hasClear: true, value: 'apple'},
    },
    {
      id: 'large-icon-clear',
      label: 'Large with icon and clear button',
      props: {size: 'lg', startIcon: 'funnel', hasClear: true, value: 'apple'},
    },
    {
      id: 'ghost-long-value',
      label: 'Ghost, long selected option',
      props: {variant: 'ghost', options: LONG_OPTIONS, value: 'long'},
    },
  ],
});
