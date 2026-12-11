// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The safe-area vocabulary (the names react-native-safe-area-context uses, so moving an app over is an import
 * swap). Plain TypeScript over React Native's own types only — no platform type in any signature — so the library can
 * re-export this module's app-facing names unchanged.
 */
import type * as React from 'react';
import type {ViewProps} from 'react-native';

/** Insets in points (dp on Android) from each edge. */
export interface EdgeInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

/** A frame in points (dp): the provider's in its window, or the window's own. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** A provider's (or the window's) safe area and frame. */
export interface Metrics {
  readonly insets: EdgeInsets;
  readonly frame: Rect;
}

export type Edge = 'top' | 'right' | 'bottom' | 'left';

/**
 * How an edge applies its inset: `additive` (inset + the style's own padding or margin), `maximum` (the larger of the
 * two) or `off` (the style's value alone).
 */
export type EdgeMode = 'off' | 'additive' | 'maximum';

/** The edges a `SafeAreaView` pads: a list (those edges `additive`, the rest `off`) or a mode per edge (unnamed: `off`). */
export type Edges =
  ReadonlyArray<Edge> | Readonly<Partial<Record<Edge, EdgeMode>>>;

export interface SafeAreaProviderProps extends ViewProps {
  readonly children?: React.ReactNode;
  /**
   * The numbers the subtree starts with before the provider's first measurement: default the enclosing provider's, else
   * `initialWindowMetrics` (the right values for a provider that fills the window). Pass `null` to start from zeros.
   */
  readonly initialMetrics?: Metrics | null;
  /** @deprecated Use `initialMetrics`. Removed in 0.8.0. */
  readonly initialSafeAreaInsets?: EdgeInsets | null;
  /** Each native measurement (insets and frame), as the provider puts it in context. Not in react-native-safe-area-context. */
  readonly onMetricsChange?: (metrics: Metrics) => void;
}

export interface SafeAreaViewProps extends ViewProps {
  readonly children?: React.ReactNode;
  /** `padding` (default) or `margin`. */
  readonly mode?: 'padding' | 'margin';
  /** Default: every edge `additive`. */
  readonly edges?: Edges;
}
