// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Doc-site stage for Toast examples (not exported): a bounded preview with its own LayerProvider, so the toast region
 * sits inside the preview instead of the screen (as B04's LayerProvider examples own theirs), and a button that raises
 * the toast again after it hides. With `placements` a second button moves the stack through the six positions (core's four corners plus centred top and bottom)
 * (the provider's `toast.position`).
 */
import React from 'react';
import {View} from 'react-native';
import {Button} from '../../Button/Button';
import {LayerProvider} from '../../Layer/LayerProvider';
import type {LayerToastConfig} from '../../Layer/LayerProvider.contract';
import {useToastStyles} from '../Toast.styles';

type Position = NonNullable<LayerToastConfig['position']>;
const ORDER: readonly Position[] = [
  'bottomEnd',
  'bottom',
  'bottomStart',
  'topStart',
  'top',
  'topEnd',
];
/** The button's words for each position (left and right as a left-to-right reader sees them), not the prop's camelCase. */
const WORDS: Readonly<Record<Position, string>> = {
  bottomEnd: 'bottom right',
  bottomStart: 'bottom left',
  topStart: 'top left',
  topEnd: 'top right',
  bottom: 'bottom centre',
  top: 'top centre',
};

export function ToastStage({
  children,
  placements = false,
}: {
  children: (key: number) => React.ReactNode;
  placements?: boolean;
}): React.JSX.Element {
  const styles = useToastStyles();
  const [round, setRound] = React.useState(0);
  const [position, setPosition] = React.useState<Position>('bottomEnd');
  const next = ORDER[(ORDER.indexOf(position) + 1) % ORDER.length]!;
  const controls = (
    <View style={styles.sample.controls}>
      <Button
        label="Show again"
        variant="secondary"
        size="sm"
        onClick={() => setRound(value => value + 1)}
      />
      {placements ? (
        <Button
          label={`Move to ${WORDS[next]}`}
          variant="secondary"
          size="sm"
          onClick={() => setPosition(next)}
        />
      ) : null}
    </View>
  );
  // The toasts' layer is the area under the controls, never the controls' own: a fixed-height stage let a taller face
  // (Y2K's Poppins) or larger text push the toast over the "Show again" button (visual audit VA-41).
  return (
    <View style={styles.sample.stage}>
      {controls}
      <View style={styles.sample.toastArea} testID="toast-stage-area">
        {placements ? (
          <LayerProvider toast={{position}}>{children(round)}</LayerProvider>
        ) : (
          <LayerProvider>{children(round)}</LayerProvider>
        )}
      </View>
    </View>
  );
}
