// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxSafeArea`: the safe-area module — the capability shape plus the window's metrics now
 * (`windowMetrics()`: the native side keeps them live), and `initialWindowMetrics`, the same numbers read once when this
 * file loads (react-native-safe-area-context's export of that name). Null without the module (web, Jest, an older
 * binary) or before the app has a window.
 *
 *   import {initialWindowMetrics, SafeAreaProvider} from '@astryxdesign/react-native';
 *   <SafeAreaProvider initialMetrics={initialWindowMetrics}>…</SafeAreaProvider>; // the default anyway
 */
import type {AstryxCapability} from '../capability';
import {moduleVersion} from '../modules';
import {LAUNCH_MEASURES, measureFirstRead} from '../performance/launch';
import type {Spec as SafeAreaSpec} from '../specs/NativeAstryxSafeArea';
import {safeAreaModule} from './module';
import type {EdgeInsets, Metrics, Rect} from './types';

let override: SafeAreaSpec | null | undefined;
const module = (): SafeAreaSpec | null =>
  override !== undefined ? override : safeAreaModule;

const finite = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/**
 * The module's constants. The first read in the runtime is a launch measure (`astryx.launch.safe-area-constants`),
 * whichever call makes it: normally `initialWindowMetrics` below, when this file loads while the bundle is still loading.
 */
const readConstants = (spec: SafeAreaSpec): unknown =>
  measureFirstRead(LAUNCH_MEASURES.safeAreaConstants, 'AstryxSafeArea', () =>
    spec.getConstants(),
  );

/**
 * The constants' `initialWindowMetrics`, or null when absent or malformed (never throws). Read afresh each call: the
 * native side keeps it live (the window now, not at launch), so a provider mounted after a rotation starts right.
 */
export function metricsFrom(spec: SafeAreaSpec | null): Metrics | null {
  return spec === null ? null : parseMetrics(spec);
}

function parseMetrics(spec: SafeAreaSpec): Metrics | null {
  let raw: unknown;
  try {
    raw = (readConstants(spec) as {initialWindowMetrics?: unknown})
      .initialWindowMetrics;
  } catch {
    return null;
  }
  const value = raw as
    | {insets?: Record<string, unknown>; frame?: Record<string, unknown>}
    | null
    | undefined;
  const top = finite(value?.insets?.top);
  const right = finite(value?.insets?.right);
  const bottom = finite(value?.insets?.bottom);
  const left = finite(value?.insets?.left);
  const x = finite(value?.frame?.x);
  const y = finite(value?.frame?.y);
  const width = finite(value?.frame?.width);
  const height = finite(value?.frame?.height);
  if (
    top === null ||
    right === null ||
    bottom === null ||
    left === null ||
    x === null ||
    y === null ||
    width === null ||
    height === null
  )
    return null;
  const insets: EdgeInsets = {top, right, bottom, left};
  const frame: Rect = {x, y, width, height};
  return {insets, frame};
}

/** @internal Test seam (`/testing`): replace the module (`undefined` restores it, `null` simulates its absence). */
export function setSafeAreaModuleForTesting(
  next: SafeAreaSpec | null | undefined,
): void {
  override = next;
}

/** The shape of `AstryxSafeArea` (what apps program against; `/testing` ships `mockSafeArea()` for it). */
export interface AstryxSafeAreaApi extends AstryxCapability {
  /** The window's safe-area insets and frame now (read from the native side each call); null without the module or a window. */
  windowMetrics(): Metrics | null;
}

export const AstryxSafeArea: AstryxSafeAreaApi = {
  isAvailable: () => module() !== null,
  version: () => {
    const spec = module();
    return spec === null
      ? null
      : moduleVersion({getConstants: () => readConstants(spec)});
  },
  windowMetrics: () => metricsFrom(module()),
};

/**
 * The window's safe area and frame when this file loaded (react-native-safe-area-context's name and meaning: a load-time
 * constant). `SafeAreaProvider` does not use it: it reads `AstryxSafeArea.windowMetrics()` when it mounts, so a provider
 * mounted after a rotation starts from the numbers of now. Null without the module or a window.
 */
export const initialWindowMetrics: Metrics | null = metricsFrom(safeAreaModule);
