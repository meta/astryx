// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Text as RNText, View} from 'react-native';
import {
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  IconButton,
  Text,
  Timer,
} from '@astryxdesign/react-native';
import type {CameraFlash} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {FLASH_LABELS, FLASH_MODES, TIMERS, timerLabel} from '../data';
import type {CameraMode, TimerSeconds} from '../data';
import {STRINGS} from '../strings';

const useTopBarStyles = createStyles(a => {
  const {space, color, radius} = a.tokens;
  return {
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: space.s4,
      paddingVertical: space.s2,
      minHeight: space.s11 + space.s4,
      gap: space.s2,
    },
    // While recording the bar holds only the time, centred (the system Camera's place for it).
    barRecording: {justifyContent: 'center'},
    group: {flexDirection: 'row', alignItems: 'center', gap: space.s2},
    recording: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'center',
      gap: space.s2,
      paddingHorizontal: space.s3,
      paddingVertical: space.s1,
      borderRadius: radius.full,
      backgroundColor: color.error,
    },
    dot: {
      width: space.s2,
      height: space.s2,
      borderRadius: radius.full,
      backgroundColor: color.onDark,
    },
  };
});

export interface TopBarProps {
  mode: CameraMode;
  flash: CameraFlash;
  onFlash: (flash: CameraFlash) => void;
  hasFlash: boolean;
  isLive: boolean;
  onLive: (isLive: boolean) => void;
  isHdr: boolean;
  onHdr: (isHdr: boolean) => void;
  timer: TimerSeconds;
  onTimer: (timer: TimerSeconds) => void;
  /** While recording: when it started (the bar shows the elapsed time only). */
  recordingSince: number | null;
  isBusy: boolean;
}

export function TopBar({
  mode,
  flash,
  onFlash,
  hasFlash,
  isLive,
  onLive,
  isHdr,
  onHdr,
  timer,
  onTimer,
  recordingSince,
  isBusy,
}: TopBarProps): React.JSX.Element {
  const s = useTopBarStyles();
  if (recordingSince !== null) {
    return (
      <View style={[s.bar, s.barRecording]} testID="camera-top-bar">
        <View
          style={s.recording}
          accessible
          accessibilityLabel={STRINGS.recording}
          accessibilityLiveRegion="none"
          testID="camera-recording-time">
          <View style={s.dot} />
          <Timer
            startTime={recordingSince}
            format="clock"
            type="label"
            color="primary"
          />
        </View>
      </View>
    );
  }
  // Flash and Timer hang their menus off the same glass IconButton as Live Photo and HDR, so on iOS every chrome glyph
  // keeps its size in its 44 pt circle at every text size and a long press shows the Large Content Viewer (AX5: the
  // menu's built-in trigger grew the bolt and timer past their circles).
  const flashLabel = formatMessage(STRINGS.flashTrigger, {
    value: FLASH_LABELS[flash],
  });
  const timerTriggerLabel = formatMessage(STRINGS.timerTrigger, {
    value: timerLabel(timer),
  });
  const hdrGlyph = (
    // A glyph, not words: it keeps its size in the fixed icon button at every text size, as the image glyphs beside it
    // do (AX5: it grew past the button and read "HI"; shrink-to-fit drew nothing there). Scaling is off on an outer
    // React Native text and the library text inside inherits it, keeping the button's colour.
    <RNText
      allowFontScaling={false}
      numberOfLines={1}
      testID="camera-hdr-glyph">
      <Text type="label" weight="bold" color="inherit">
        {STRINGS.hdrGlyph}
      </Text>
    </RNText>
  );
  return (
    <View
      style={s.bar}
      accessibilityRole="toolbar"
      accessibilityLabel={STRINGS.topBar}
      testID="camera-top-bar">
      <DropdownMenu
        id="camera-flash"
        items={[]}
        button={{label: flashLabel}}
        isDisabled={!hasFlash || isBusy}
        renderTrigger={({onClick, isDisabled}) => (
          <IconButton
            id="camera-flash-button"
            label={flashLabel}
            icon={flash === 'off' ? 'camera:flashOff' : 'camera:flash'}
            variant="ghost"
            surface="glass"
            onClick={onClick}
            isDisabled={isDisabled}
          />
        )}
        hasChevron={false}
        alignment="start">
        <DropdownMenuRadioGroup
          label={STRINGS.flash}
          value={flash}
          onChange={value => onFlash(value as CameraFlash)}>
          {FLASH_MODES.map(value => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              label={FLASH_LABELS[value]}
              icon={value === 'off' ? 'camera:flashOff' : 'camera:flash'}
            />
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenu>
      <View style={s.group}>
        {mode === 'photo' ? (
          <IconButton
            id="camera-live"
            label={STRINGS.livePhoto}
            icon="camera:live"
            variant="ghost"
            surface="glass"
            isPressed={isLive}
            onPressedChange={onLive}
            isDisabled={isBusy}
          />
        ) : null}
        <IconButton
          id="camera-hdr"
          label={STRINGS.hdr}
          icon={hdrGlyph}
          variant="ghost"
          surface="glass"
          isPressed={isHdr}
          onPressedChange={onHdr}
          isDisabled={isBusy}
        />
      </View>
      <DropdownMenu
        id="camera-timer"
        items={[]}
        button={{label: timerTriggerLabel}}
        isDisabled={isBusy || mode === 'pano'}
        renderTrigger={({onClick, isDisabled}) => (
          <IconButton
            id="camera-timer-button"
            label={timerTriggerLabel}
            icon={timer === 0 ? 'camera:timerOff' : 'camera:timer'}
            variant="ghost"
            surface="glass"
            onClick={onClick}
            isDisabled={isDisabled}
          />
        )}
        hasChevron={false}
        alignment="end">
        <DropdownMenuRadioGroup
          label={STRINGS.timer}
          value={String(timer)}
          onChange={value => onTimer(Number(value) as TimerSeconds)}>
          {TIMERS.map(value => (
            <DropdownMenuRadioItem
              key={value}
              value={String(value)}
              label={
                value === 0
                  ? STRINGS.timerOff
                  : formatMessage(STRINGS.timerSecondsLong, {seconds: value})
              }
              icon={value === 0 ? 'camera:timerOff' : 'camera:timer'}
            />
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenu>
    </View>
  );
}
