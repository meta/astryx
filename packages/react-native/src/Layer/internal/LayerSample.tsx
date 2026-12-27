// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Doc-site and test sample for LayerProvider: a control whose long press shows the provider's tooltip surface
 * through `useTooltipTrigger` (the path Button and every later control take), and a toggle that presents and
 * dismisses a layer through `useLayer()`. Not exported.
 */
import React from 'react';
import {Text, View} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance} from 'react-native';
import {useTargetAudit} from '../../internal/a11y';
import {useTooltipTrigger} from '../../internal/tooltip';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {textRamp, textStyle} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {useLayer} from '../LayerProvider';
import {useLayerProviderStyles} from '../LayerProvider.styles';

const NOTE_KEY = 'layer-sample-note';

function SampleButton({
  label,
  onPress,
  tooltip,
  testID,
}: {
  label: string;
  onPress?: () => void;
  tooltip?: string;
  testID: string;
}): React.JSX.Element {
  const a = useAstryx();
  const styles = useLayerProviderStyles();
  const ref = React.useRef<HostInstance>(null);
  const feedback = usePressFeedback(a.tokens.radius.element);
  const trigger = useTooltipTrigger(tooltip, ref);
  useTargetAudit(ref, {component: 'LayerProvider', part: 'sample-trigger'});
  return (
    <Pressable
      ref={ref}
      testID={testID}
      accessibilityRole="button"
      {...trigger}
      {...(onPress ? {onPress} : null)}
      {...(feedback.androidRipple
        ? {android_ripple: feedback.androidRipple}
        : null)}
      style={styles.sample.trigger}>
      {state => (
        <>
          <Text
            style={[textStyle(a, 'label'), styles.sample.label]}
            {...textRamp('label')}>
            {label}
          </Text>
          {feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}

function Note(): React.JSX.Element {
  const a = useAstryx();
  const styles = useLayerProviderStyles();
  return (
    <View style={styles.sample.note} testID="layer-sample-note">
      <Text
        style={[textStyle(a, 'supporting'), styles.sample.noteText]}
        {...textRamp('supporting')}>
        A layer above the app
      </Text>
    </View>
  );
}

export function LayerSample({
  presentOnMount = false,
}: {
  presentOnMount?: boolean;
}): React.JSX.Element {
  const styles = useLayerProviderStyles();
  const layer = useLayer();
  const [presented, setPresented] = React.useState(presentOnMount);
  React.useEffect(() => {
    if (presented) {
      layer.present(NOTE_KEY, () => <Note />);
    } else {
      layer.dismiss(NOTE_KEY);
    }
  }, [layer, presented]);
  React.useEffect(() => () => layer.dismiss(NOTE_KEY), [layer]);
  return (
    <View style={styles.sample.column}>
      <SampleButton
        testID="layer-sample-tooltip"
        label="Long-press for a hint"
        tooltip="Any control’s tooltip shows here"
      />
      <SampleButton
        testID="layer-sample-toggle"
        label={presented ? 'Dismiss the layer' : 'Present a layer'}
        onPress={() => setPresented(value => !value)}
      />
    </View>
  );
}
