// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Voice mode (a placeholder): a `fullScreenModal` route over the chat, with Close at the top trailing edge (a
 * non-gesture way out, R19; a full-screen modal has no swipe-down on iOS), the voice orb stand-in breathing to a
 * scripted amplitude, the state as the screen's heading (Listening… / Speaking… / Microphone off, alternating on a
 * script), a line that says this is a placeholder with no speech runtime, and two large controls: Mute (an IconButton
 * toggle: the library plays the `toggle` moment) and End (destructive). No audio is recorded or played.
 */
import React from 'react';
import {View} from 'react-native';
import {Heading, IconButton, Text} from '@astryxdesign/react-native';
import {VoiceOrb} from '../_standins/VoiceOrb';
import type {AssistantScreenProps} from '../nav';
import {STRINGS} from '../strings';
import {useAssistantStyles} from '../styles';
import {useSafeAreaInsets} from '../../../../nav';

/** Listening and speaking alternate on this beat (scripted turn-taking). */
export const VOICE_TURN_MS = 4000;

export function VoiceScreen({
  navigation,
}: AssistantScreenProps<'Voice'>): React.JSX.Element {
  const s = useAssistantStyles();
  const insets = useSafeAreaInsets();
  const [isMuted, setMuted] = React.useState(false);
  const [isSpeaking, setSpeaking] = React.useState(false);
  React.useEffect(() => {
    if (isMuted) {
      return undefined;
    }
    const timer = setInterval(
      () => setSpeaking(current => !current),
      VOICE_TURN_MS,
    );
    return () => clearInterval(timer);
  }, [isMuted]);
  const status = isMuted
    ? STRINGS.voiceMuted
    : isSpeaking
      ? STRINGS.voiceSpeaking
      : STRINGS.voiceListening;
  return (
    <View
      style={[s.voice, {paddingTop: insets.top, paddingBottom: insets.bottom}]}
      testID="assistant-voice-screen">
      <View style={s.voiceTop}>
        <IconButton
          id="assistant-voice-close"
          icon="close"
          label={STRINGS.close}
          variant="secondary"
          onClick={() => navigation.goBack()}
        />
      </View>
      <View style={s.voiceCenter}>
        <VoiceOrb isMuted={isMuted} label={`${STRINGS.orbLabel}, ${status}`} />
        <View style={s.voiceWords}>
          <Heading level={1} type="display-3" justify="center">
            {status}
          </Heading>
          <Text type="supporting" color="secondary" justify="center">
            {STRINGS.voicePlaceholder}
          </Text>
        </View>
      </View>
      <View style={s.voiceControls}>
        <IconButton
          id="assistant-voice-mute"
          icon="microphone"
          label={STRINGS.mute}
          variant="secondary"
          size="xl"
          isPressed={isMuted}
          onPressedChange={setMuted}
        />
        <IconButton
          id="assistant-voice-end"
          icon="close"
          label={STRINGS.endVoice}
          variant="destructive"
          size="xl"
          onClick={() => navigation.goBack()}
        />
      </View>
    </View>
  );
}
