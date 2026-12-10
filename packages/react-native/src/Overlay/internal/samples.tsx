// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Doc-site and test samples for Overlay: a media stand-in for the base surface, a sample photo (the doc-site examples'
 * base surface: a bundled image, so it looks the same in light and dark, as media does) and a compact action and a
 * caption for the content (AspectRatio, Button and Text ship in other batches). Not exported. The content
 * samples read the theme inside Overlay's MediaTheme, so they take the scrim's on-colours.
 */
import React from 'react';
import {Image, Text, View} from 'react-native';
import {SAMPLE_DUSK} from '../../Lightbox/internal/sampleMedia';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance} from 'react-native';
import {useTargetAudit} from '../../internal/a11y';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {textRamp, textStyle} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {useOverlayStyles} from '../Overlay.styles';

export function MediaSample({
  label = 'Media preview',
}: {
  label?: string;
}): React.JSX.Element {
  const a = useAstryx();
  const styles = useOverlayStyles();
  return (
    <View style={styles.sample.media} testID="overlay-media">
      <Text
        style={[textStyle(a, 'label'), styles.sample.mediaText]}
        {...textRamp('label')}>
        {label}
      </Text>
    </View>
  );
}

/** `label` names the picture for screen readers (the examples pass words that say what it shows). */
export function PhotoSample({label}: {label: string}): React.JSX.Element {
  const styles = useOverlayStyles();
  return (
    <View style={styles.sample.photo} testID="overlay-photo">
      <Image
        source={{uri: SAMPLE_DUSK}}
        style={styles.sample.photoImage}
        resizeMode="cover"
        accessibilityRole="image"
        accessibilityLabel={label}
      />
    </View>
  );
}

export function ActionSample({
  label,
  onClick,
}: {
  label: string;
  onClick?: () => void;
}): React.JSX.Element {
  const a = useAstryx();
  const styles = useOverlayStyles();
  const ref = React.useRef<HostInstance>(null);
  const feedback = usePressFeedback(a.tokens.radius.element);
  useTargetAudit(ref, {component: 'Overlay', part: 'sample-action'});
  return (
    <Pressable
      ref={ref}
      testID="overlay-action"
      accessibilityRole="button"
      onPress={onClick ?? (() => undefined)}
      {...(feedback.androidRipple
        ? {android_ripple: feedback.androidRipple}
        : null)}
      style={styles.sample.action}>
      {state => (
        <>
          <Text
            style={[textStyle(a, 'label'), styles.sample.actionText]}
            {...textRamp('label')}>
            {label}
          </Text>
          {feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}

export function CaptionSample({
  children,
}: {
  children: string;
}): React.JSX.Element {
  const a = useAstryx();
  const styles = useOverlayStyles();
  return (
    <Text
      testID="overlay-caption"
      style={[textStyle(a, 'body'), styles.sample.caption]}
      {...textRamp('body')}>
      {children}
    </Text>
  );
}
