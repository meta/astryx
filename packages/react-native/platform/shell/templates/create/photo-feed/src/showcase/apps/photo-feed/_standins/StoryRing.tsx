// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * StoryRing — the photo feed's story ring, now the library's AvatarRing (gap wave 3 closed G8). M3: the hand-built
 * ring (a border split into the theme's orange and pink, turned a quarter) read as a muddy brown → maroon on device; the
 * library ring is the theme's yellow → orange → pink → purple icon colours as a gradient, with the body-coloured gap,
 * and a thin emphasized-border ring once seen. This file keeps the app's call sites and test ids: `none` (your own
 * story) takes the same room with no ring, so the rail lines up.
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import {AvatarRing} from '../../../../local-components/AvatarRing';

export type StoryRingState = 'unseen' | 'seen' | 'none';

export interface StoryRingProps {
  /** The diameter of the child (an Avatar or art) in dp. */
  size: number;
  state: StoryRingState;
  children: React.ReactNode;
  testID?: string;
}

/** The ring's width and the gap inside it: AvatarRing's (space.s0_5 each). */
export function ringMetrics(a: ReturnType<typeof useAstryx>): {
  ring: number;
  gap: number;
} {
  return {ring: a.tokens.space.s0_5, gap: a.tokens.space.s0_5};
}

export function StoryRing({
  size,
  state,
  children,
  testID,
}: StoryRingProps): React.JSX.Element {
  const a = useAstryx();
  const {ring, gap} = ringMetrics(a);
  const outer = size + (ring + gap) * 2;
  return (
    <View testID={testID} style={[styles.frame, {width: outer, height: outer}]}>
      {state === 'none' ? (
        children
      ) : (
        <AvatarRing
          variant={state}
          {...(testID ? {id: `${testID}-${state}`} : null)}>
          {children}
        </AvatarRing>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {alignItems: 'center', justifyContent: 'center'},
});
