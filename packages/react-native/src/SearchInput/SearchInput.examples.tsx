// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Avatar} from '../Avatar/Avatar';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {Item} from '../Item/Item';
import {VStack} from '../VStack/VStack';
import {SearchInput, type SearchInputProps} from './SearchInput';

const PLACES = [
  'Harbour Café',
  'North Pier',
  'Lighthouse Museum',
  'Market Hall',
];

export const examples = defineExamples<SearchInputProps>({
  name: 'SearchInput',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'The fill follows the surface under it (muted on the page; on a sheet, dialog or popover a translucent fill, iOS’s tertiarySystemFill model); its faint-fill edge uses an approximate lightness step, not a measured contrast judgement on device.',
    },
    {
      kind: 'platform',
      text: 'Core 0.7.17’s search input is TextInput type="search", which keeps the text field’s look; this phone search field keeps TextInput’s names (label, value, onChange, placeholder, onEnter, isDisabled, hasAutoFocus, onFocus/onBlur, presentation) and adds onCancel, cancelLabel, hasCancel, hasPersistentCancel and endContent.',
    },
    {
      kind: 'missing',
      text: 'The default field is drawn over React Native’s TextInput (not UISearchBar, which lives in a navigation item); presentation native is the system’s own field (UISearchTextField on iOS, Material 3’s filled search box on Android) with the way out beside it, which does not animate. No scope bar, no tokens (use Tokenizer), no suggestions view of its own (the results are the app’s list).',
    },
    {
      kind: 'missing',
      text: 'Cancel (iOS) slides in on the theme’s fast timing; whether that matches UIKit’s animation is not measured. Android’s search bar does not expand into Material’s full-screen search view.',
    },
    {
      kind: 'missing',
      text: 'On iOS the capsule narrows and Cancel slides on the native driver, but the text inside takes its new width at once: a long query that scrolls re-flows in one step rather than with the capsule.',
    },
  ],
  nativeAdditions: ['native presentation'],
  platforms: ['ios', 'android'],
  grid: [],
  examples: [
    {
      id: 'default',
      title: 'Search with live results',
      description:
        'Focusing it shows Cancel (iOS) or Back (Android); either clears the query and ends the search.',
      props: {label: 'Search places', value: '', placeholder: 'Search Maps'},
      source: [
        '<SearchInput',
        '  label="Search places"',
        '  placeholder="Search Maps"',
        '  value={query}',
        '  onChange={setQuery}',
        '  endContent={<Avatar name="Ada Park" size="md" />}',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [query = '', setQuery] = state.useValue(
          'value',
          props.value ?? '',
        );
        const shown = PLACES.filter(place =>
          place.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
        );
        return (
          <VStack gap={2}>
            <SearchInput
              {...props}
              label={props.label ?? 'Search places'}
              value={query}
              onChange={setQuery}
              endContent={<Avatar name="Ada Park" size="md" />}
            />
            {shown.map(place => (
              <Item key={place} label={place} />
            ))}
          </VStack>
        );
      },
    },
  ],
  stories: [
    {id: 'query', label: 'With a query', props: {value: 'pier'}},
    {
      id: 'no-cancel',
      label: 'No Cancel (the screen has its own way out)',
      props: {hasCancel: false, value: 'pier'},
    },
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    // Edge cases.
    {id: 'no-results', label: 'Query with no results', props: {value: 'zzz'}},
    {
      id: 'long-query',
      label: 'Long query',
      props: {
        value:
          'coffee shops with outdoor seating and free wifi open after midnight near the waterfront',
      },
    },
    {
      id: 'unbroken-query',
      label: 'Unbroken URL query',
      props: {
        value:
          'https://maps.example.com/place/ferry-building-marketplace/@37.7955,-122.3937',
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese query',
      props: {value: '渡轮大厦', placeholder: '搜索地图'},
    },
    {
      id: 'arabic',
      label: 'Arabic placeholder',
      props: {placeholder: 'ابحث في الخرائط'},
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        placeholder:
          'Search for places, addresses, saved lists and the people you share them with',
      },
    },
    {
      id: 'no-placeholder',
      label: 'No placeholder, no end content',
      render: props => (
        <SearchInput label={props.label ?? 'Search places'} value="" />
      ),
    },
    {
      id: 'disabled-query',
      label: 'Disabled with a query',
      props: {isDisabled: true, value: 'pier'},
    },
    {id: 'auto-focus', label: 'Autofocus', props: {hasAutoFocus: true}},
    {
      id: 'persistent-cancel',
      label: 'Cancel kept while unfocused',
      props: {hasPersistentCancel: true, value: 'pier'},
    },
    {
      id: 'no-end-content',
      label: 'No end content',
      render: props => (
        <SearchInput
          {...props}
          label={props.label ?? 'Search places'}
          value={props.value ?? ''}
        />
      ),
    },
    {
      id: 'wide-end-content',
      label: 'Wide end content',
      render: props => (
        <SearchInput
          {...props}
          label={props.label ?? 'Search places'}
          value={props.value ?? 'pier'}
          endContent={
            <Button label="Saved places" variant="secondary" size="sm" />
          }
        />
      ),
    },
  ],
});
