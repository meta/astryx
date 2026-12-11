// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Animated, StyleSheet, View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {SearchBar, type SearchBarProps} from './SearchBar';

const styles = StyleSheet.create({
  stage: {width: '100%', alignSelf: 'stretch', paddingHorizontal: 16, gap: 12},
});

function FieldDemo(props: Partial<SearchBarProps>): React.JSX.Element {
  const [value, setValue] = React.useState('');
  return (
    <SearchBar
      id="search-field"
      placeholder="Search messages"
      {...props}
      value={value}
      onChange={setValue}
    />
  );
}

/** The collapse at a fixed point of a scroll (a story's stage has no list). */
function CollapseDemo({at}: {at: number}): React.JSX.Element {
  const [progress] = React.useState(() => new Animated.Value(at));
  return (
    <SearchBar
      id="search-collapse"
      placeholder="Search files"
      onClick={() => undefined}
      collapseProgress={progress}
    />
  );
}

export const examples = defineExamples<SearchBarProps>({
  name: 'SearchBar',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Core has no bar search field; the contract is this library’s own, in core TextInput’s words.',
    },
    {
      kind: 'missing',
      text: 'iOS: drawn on the chrome glass with React Native’s TextInput; it is not UISearchBar (no scope bar, tokens or system suggestions).',
    },
    {
      kind: 'missing',
      text: 'Without the engine’s glass view the collapse is a crossfade of the capsule and the circle, not one reshaping glass.',
    },
    {
      kind: 'missing',
      text: 'Large text sizes: the capsule grows with its words; the glyph and the collapsed circle keep their size (the circle shows the large content viewer).',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'A search starter',
      props: {placeholder: 'Search files', onClick: () => undefined},
      render: props => (
        <View style={styles.stage}>
          <SearchBar id="search" placeholder="Search files" {...props} />
        </View>
      ),
    },
    {
      id: 'field',
      title: 'A search field',
      props: {},
      source:
        'const [query, setQuery] = React.useState(\'\');\n<SearchBar placeholder="Search messages" value={query} onChange={setQuery} />',
      render: props => (
        <View style={styles.stage}>
          <FieldDemo {...props} />
        </View>
      ),
    },
    {
      id: 'collapsing',
      title: 'Collapsing into a circle with a scroll',
      props: {},
      source:
        '<SearchBar placeholder="Search files" onClick={startSearch} collapseProgress={scrollY.interpolate({inputRange: [0, 52], outputRange: [0, 1], extrapolate: \'clamp\'})} />',
      render: () => (
        <View style={styles.stage}>
          <CollapseDemo at={0} />
          <CollapseDemo at={0.5} />
          <CollapseDemo at={1} />
        </View>
      ),
    },
  ],
  stories: [
    {
      id: 'collapsed',
      label: 'Collapsed (a circle)',
      props: {
        placeholder: 'Search files',
        onClick: () => undefined,
        isCollapsed: true,
      },
    },
    {
      id: 'collapsed-start',
      label: 'Collapsed at the leading edge',
      props: {
        placeholder: 'Search files',
        onClick: () => undefined,
        isCollapsed: true,
        collapseEdge: 'start',
      },
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        placeholder: 'Search every file shared with the planning committee',
        onClick: () => undefined,
      },
    },
  ],
});
