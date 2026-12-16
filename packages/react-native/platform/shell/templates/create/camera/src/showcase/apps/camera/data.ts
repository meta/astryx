// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Camera app's fixed data and pure helpers (no network, no randomness: the same app on every launch).
import type {CameraFacing, CameraFlash} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {STRINGS} from './strings';

export type CameraMode = 'photo' | 'video' | 'portrait' | 'pano';
export type TimerSeconds = 0 | 3 | 10;

/** The mode strip's order (the system Camera's, trimmed to four). */
export const MODES: readonly CameraMode[] = [
  'video',
  'photo',
  'portrait',
  'pano',
];
export const DEFAULT_MODE: CameraMode = 'photo';

export const MODE_LABELS: Record<CameraMode, string> = {
  photo: STRINGS.modePhoto,
  video: STRINGS.modeVideo,
  portrait: STRINGS.modePortrait,
  pano: STRINGS.modePano,
};

export const FLASH_MODES: readonly CameraFlash[] = ['auto', 'on', 'off'];
export const FLASH_LABELS: Record<CameraFlash, string> = {
  auto: STRINGS.flashAuto,
  on: STRINGS.flashOn,
  off: STRINGS.flashOff,
};

export const TIMERS: readonly TimerSeconds[] = [0, 3, 10];
export const timerLabel = (seconds: TimerSeconds): string =>
  seconds === 0
    ? STRINGS.timerOff
    : formatMessage(STRINGS.timerSeconds, {seconds});

/** The zoom buttons: the lenses of a three-lens phone (0.5× only where the camera has an ultra-wide). */
export const ZOOM_STOPS: readonly number[] = [0.5, 1, 2];
/** Portrait mode uses the main and telephoto framings only (as the system Camera). */
export const PORTRAIT_ZOOM_STOPS: readonly number[] = [1, 2];

/** The mode a swipe across the viewfinder moves to: a swipe toward the leading edge goes forward (to the next mode). */
export function stepMode(mode: CameraMode, step: 1 | -1): CameraMode {
  const index = MODES.indexOf(mode);
  const next = Math.min(MODES.length - 1, Math.max(0, index + step));
  return MODES[next]!;
}

/** The zoom buttons a camera offers in a mode, given its range. */
export function zoomStops(
  mode: CameraMode,
  minZoom: number,
  maxZoom: number,
): number[] {
  const stops = mode === 'portrait' ? PORTRAIT_ZOOM_STOPS : ZOOM_STOPS;
  return stops.filter(stop => stop >= minZoom - 1e-3 && stop <= maxZoom + 1e-3);
}

/** The zoom button that shows the current zoom: the highest stop at or below it. */
export function activeStop(
  stops: readonly number[],
  zoom: number,
): number | undefined {
  let active: number | undefined;
  for (const stop of stops) {
    if (zoom >= stop - 1e-3) {
      active = stop;
    }
  }
  return active ?? stops[0];
}

/** "0.5", "1", "2.4": the zoom as the buttons show it (one decimal below 10, none at a whole number). */
export function formatZoom(zoom: number): string {
  const rounded = Math.round(zoom * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export const clampZoom = (
  zoom: number,
  minZoom: number,
  maxZoom: number,
): number => Math.min(maxZoom, Math.max(minZoom, zoom));

/** "0:07", "1:05:09": elapsed recording time. */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return hours > 0
    ? `${hours}:${two(minutes)}:${two(seconds)}`
    : `${minutes}:${two(seconds)}`;
}

/** A shot's aspect as review draws it (width / height): photos are 3:4 portrait, portrait mode too, pano 3:1. */
export function shotRatio(
  mode: CameraMode,
  width: number,
  height: number,
): number {
  if (mode === 'pano') {
    return 3;
  }
  return width > 0 && height > 0 ? width / height : 3 / 4;
}

export const facingLabel = (facing: CameraFacing): string =>
  facing === 'front' ? STRINGS.facingFront : STRINGS.facingBack;

/** How far (points) a one-finger drag across the viewfinder must travel to change mode. */
export const MODE_SWIPE_DISTANCE = 48;
/** How long the focus square stays after a tap to focus. */
export const FOCUS_SQUARE_MS = 1200;
/** The countdown's tick. */
export const COUNTDOWN_TICK_MS = 1000;
