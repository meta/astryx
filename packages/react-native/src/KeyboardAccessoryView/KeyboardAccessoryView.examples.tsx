// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import {ChatComposer} from '../Chat/ChatComposer';
import {defineExamples} from '../examples/defineExamples';
import {
  KeyboardAccessoryView,
  type KeyboardAccessoryViewProps,
} from './KeyboardAccessoryView';

const styles = StyleSheet.create({
  stage: {width: '100%', alignSelf: 'stretch'},
  dock: {paddingHorizontal: 12, paddingBottom: 8},
});

function ComposerDemo(
  props: Partial<KeyboardAccessoryViewProps>,
): React.JSX.Element {
  const [value, setValue] = React.useState('');
  return (
    <KeyboardAccessoryView {...props}>
      <View style={styles.dock}>
        <ChatComposer
          id="accessory-composer"
          value={value}
          onChange={setValue}
          onSubmit={() => setValue('')}
          placeholder="Message"
          density="compact"
        />
      </View>
    </KeyboardAccessoryView>
  );
}

export const examples = defineExamples<KeyboardAccessoryViewProps>({
  name: 'KeyboardAccessoryView',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Core has no keyboard-docked container (ChatLayout docks its composer itself on the web); not React Native’s deprecated InputAccessoryView — the content stays in the app’s hierarchy.',
    },
    {
      kind: 'missing',
      text: 'iOS: the content follows the keyboard frame by frame during an interactive dismissal through the platform’s keyboard dock; Android moves it at the start and end of a keyboard change (the per-frame IME inset host is a later release).',
    },
    {
      kind: 'platform',
      text: 'Inside a drawn bottom sheet: a tall sheet’s footer is a KeyboardAccessoryView (it rides the keyboard; the sheet keeps its place); a hug sheet’s footer moves with the panel, on the keyboard’s curve on iOS.',
    },
    {
      kind: 'platform',
      text: 'chrome="glass" is the library’s chrome glass (the platform’s glass view where present); it paints solid while the keyboard is up and inside a sheet, never glass on another material.',
    },
    {
      kind: 'missing',
      text: 'On a tabbed screen with a floating TabBar the app wraps the accessory in a View whose bottom margin is the bar’s height (TabBar onHeightChange); the accessory does not read the tab bar itself.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'A composer docked above the keyboard',
      props: {},
      source:
        '<KeyboardAccessoryView>\n  <ChatComposer value={draft} onChange={setDraft} onSubmit={send} />\n</KeyboardAccessoryView>',
      render: props => (
        <View style={styles.stage}>
          <ComposerDemo {...props} />
        </View>
      ),
    },
    {
      id: 'glass-bar',
      title: 'On a glass bar down to the keyboard',
      props: {chrome: 'glass'},
      source:
        '<KeyboardAccessoryView chrome="glass">\n  <ChatComposer value={draft} onChange={setDraft} onSubmit={send} />\n</KeyboardAccessoryView>',
      render: props => (
        <View style={styles.stage}>
          <ComposerDemo {...props} />
        </View>
      ),
    },
    {
      id: 'flush',
      title: 'Flush with the bottom (a sheet footer that pads itself)',
      props: {restsAboveSafeArea: false},
      render: props => (
        <View style={styles.stage}>
          <ComposerDemo {...props} />
        </View>
      ),
    },
  ],
  stories: [
    {
      id: 'flush-rest',
      label: 'Resting flush with the bottom',
      props: {restsAboveSafeArea: false},
    },
    {id: 'solid-bar', label: 'On a solid bar', props: {chrome: 'solid'}},
  ],
});
