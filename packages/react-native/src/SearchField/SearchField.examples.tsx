// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Avatar} from '../Avatar/Avatar';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {Item} from '../Item/Item';
import {VStack} from '../VStack/VStack';
import {View} from 'react-native';
import {useAstryx} from '../theme/useAstryx';
import {SearchField, type SearchFieldProps} from './SearchField';

const PLACES = [
  'Harbour Café',
  'North Pier',
  'Lighthouse Museum',
  'Market Hall',
];

/** The page's body colour behind a story (a story card is the surface colour). */
function PageBody({children}: {children: React.ReactNode}): React.JSX.Element {
  const a = useAstryx();
  return (
    <View
      style={{
        backgroundColor: a.tokens.color.backgroundBody,
        padding: a.tokens.space.s3,
        borderRadius: a.tokens.radius.inner,
      }}>
      {children}
    </View>
  );
}

export const examples = defineExamples<SearchFieldProps>({
  name: 'SearchField',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'fill="auto" compares against the page’s body colour (a navigation header’s search), so on a card it can match the card: pass muted or surface there. Its faint-fill edge (a hairline in the emphasized border colour) uses an approximate lightness step (about three quarters of iOS’s own search field’s), not a measured contrast judgement on device. iOS: the Increase Contrast edge is on the field itself, so while Cancel slides in it steps to the new width at the layout change instead of following the capsule.',
    },
    {
      kind: 'missing',
      text: 'Core 0.7.17’s search input is TextInput type="search"; this in-content search bar keeps TextInput’s names (label, value, onChange, placeholder, onEnter, isDisabled, hasAutoFocus, onFocus/onBlur) and adds onCancel and trailing.',
    },
    {
      kind: 'missing',
      text: 'Drawn over React Native’s TextInput: not UISearchBar (it lives in a navigation item; use the native header search bar there) and not Compose’s SearchBar; no scope bar, no tokens (use Tokenizer), no suggestions view of its own (the results are the app’s list).',
    },
    {
      kind: 'missing',
      text: 'Cancel (iOS) slides in on the theme’s fast timing; whether that matches UIKit’s animation is not measured. Android’s search bar does not expand into Material’s full-screen search view.',
    },
    {
      kind: 'missing',
      text: 'On iOS the capsule narrows and Cancel slides on the native driver, but the text inside takes its new width at once (as Cancel starts to come, or once it has gone): a long query that scrolls re-flows in one step rather than with the capsule.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: [],
  examples: [
    {
      id: 'default',
      title: 'Search with live results',
      description:
        'Focusing it shows Cancel (iOS) or Back (Android); either clears the query.',
      props: {label: 'Search places', value: '', placeholder: 'Search Maps'},
      source: [
        '<SearchField',
        '  label="Search places"',
        '  placeholder="Search Maps"',
        '  value={query}',
        '  onChange={setQuery}',
        '  trailing={<Avatar name="Ada Park" size="md" />}',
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
            <SearchField
              {...props}
              label={props.label ?? 'Search places'}
              value={query}
              onChange={setQuery}
              trailing={<Avatar name="Ada Park" size="md" />}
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
    {id: 'fill-surface', label: 'Surface fill', props: {fill: 'surface'}},
    {
      id: 'fill-auto',
      label: 'Auto fill (on the page’s own background)',
      props: {fill: 'auto'},
      // On the page's body colour, as a navigation header's search sits (a story card is the surface colour).
      render: (props, state) => {
        const [query = '', setQuery] = state.useValue(
          'value',
          props.value ?? '',
        );
        return (
          <PageBody>
            <SearchField
              {...props}
              label={props.label ?? 'Search places'}
              value={query}
              onChange={setQuery}
            />
          </PageBody>
        );
      },
    },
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
      label: 'No placeholder, no trailing content',
      render: props => (
        <SearchField label={props.label ?? 'Search places'} value="" />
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
      id: 'no-trailing',
      label: 'No trailing content',
      render: props => (
        <SearchField
          {...props}
          label={props.label ?? 'Search places'}
          value={props.value ?? ''}
        />
      ),
    },
    {
      id: 'wide-trailing',
      label: 'Wide trailing content',
      render: props => (
        <SearchField
          {...props}
          label={props.label ?? 'Search places'}
          value={props.value ?? 'pier'}
          trailing={
            <Button label="Saved places" variant="secondary" size="sm" />
          }
        />
      ),
    },
  ],
});
