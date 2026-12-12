// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {IconButton} from '../IconButton/IconButton';
import {Text} from '../Text/Text';
import {
  BottomAccessory,
  BottomAccessoryPlacementContext,
  useBottomAccessoryPlacement,
  type BottomAccessoryProps,
} from './BottomAccessory';

const styles = StyleSheet.create({
  stage: {width: '100%', alignSelf: 'stretch', paddingHorizontal: 16, gap: 12},
  row: {flexDirection: 'row', alignItems: 'center', gap: 8},
  title: {flex: 1},
});

/** A mini player that drops its title inline (it reads the placement). */
function MiniPlayer(): React.JSX.Element {
  const placement = useBottomAccessoryPlacement();
  return (
    <>
      {placement === 'expanded' ? (
        <View style={styles.title}>
          <Text maxLines={1}>Morning Mix</Text>
        </View>
      ) : (
        <View style={styles.title} />
      )}
      <IconButton
        label="Play"
        icon="play"
        variant="ghost"
        onClick={() => undefined}
      />
      <IconButton
        label="Next"
        icon="next"
        variant="ghost"
        onClick={() => undefined}
      />
    </>
  );
}

export const examples = defineExamples<BottomAccessoryProps>({
  name: 'BottomAccessory',
  catalog: 'library-addition',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'Core has no tab bar accessory; drawn on the chrome glass as iOS 26’s UITabAccessory looks, not the system’s.',
    },
    {
      kind: 'platform',
      text: 'Its move between the placements is a layout swap (springing only where the engine’s glass view animates layout).',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'A mini player above the tab bar',
      props: {},
      source:
        '<TabBar … bottomAccessory={<BottomAccessory label="Now playing, Morning Mix" onClick={openPlayer}><MiniPlayer /></BottomAccessory>} />',
      render: props => (
        <View style={styles.stage}>
          <BottomAccessory
            id="accessory"
            label="Now playing, Morning Mix"
            onClick={() => undefined}
            {...props}>
            <MiniPlayer />
          </BottomAccessory>
        </View>
      ),
    },
    {
      id: 'inline',
      title: 'Inline, beside the minimized bar',
      props: {},
      render: () => (
        <View style={[styles.stage, styles.row]}>
          <BottomAccessoryPlacementContext.Provider value="inline">
            <BottomAccessory
              id="accessory-inline"
              label="Now playing, Morning Mix"
              onClick={() => undefined}>
              <MiniPlayer />
            </BottomAccessory>
          </BottomAccessoryPlacementContext.Provider>
        </View>
      ),
    },
  ],
});
