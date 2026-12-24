// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/pointModeHook.ts
 * @input Nothing; a dot factory installs point mode when it registers a dot
 * @output The realm-shared slot that holds the installed point mode, and the
 *   shapes ChartTooltip uses to call it
 * @position Package-internal; ChartTooltip reads it, pointMode.tsx fills it
 *
 * ChartTooltip imports only this slot, not point mode. The dot factories
 * bring point mode and install it when they register a dot, so a page without
 * a dot mark ships none of its code. A chart's series are built before it
 * renders, so point mode is in place for the first render of a dot chart.
 */

import type {ReactNode} from 'react';
import type {ChartPointerInput} from '../ChartContext';
import type {ChartTooltipPlacement, ChartTooltipProps} from '../ChartTooltip';
import type {EligibilityContext} from '../pointPick';
import type {
  ChartMargin,
  ChartPointerEvent,
  ResolvedPoint,
  SeriesDef,
} from '../types';
import {chartsSlot} from '../sharedSlot';

/** What the point index is built from. */
export interface PointIndexInputs extends EligibilityContext {
  readonly series: readonly SeriesDef[];
  readonly resolved: ReadonlyMap<string, ResolvedPoint[]>;
}

/** Where a picked dot sits, for placing its card and highlight. */
export interface PointTarget {
  readonly series: SeriesDef;
  readonly dataIndex: number;
  readonly px: number;
  readonly py: number;
  readonly radius: number;
}

/** A pick: the series definition object and the datum index. */
export interface PointPickState {
  readonly series: SeriesDef;
  readonly dataIndex: number;
}

/** The plot position of the highlight above WebGL overlay canvases. */
export interface RingOverlay {
  readonly left: number;
  readonly top: number;
}

/** A picked dot that is still eligible after the latest data and layout. */
export interface LivePick {
  readonly def: SeriesDef;
  readonly point: ResolvedPoint;
  readonly radius: number;
}

/** What one card placement reads from the tooltip at the time it runs. */
export interface PointCardView {
  readonly cardRef: {readonly current: HTMLDivElement | null};
  readonly svgRef: {readonly current: SVGSVGElement | null};
  readonly margin: ChartMargin;
  readonly placement: ChartTooltipPlacement;
  readonly showHoverDots: boolean;
  readonly render: ChartTooltipProps['render'];
  readonly chartSeries: readonly SeriesDef[];
  hideLayer(): void;
  showLayer(): void;
  setCardPosition(
    update: (current: {x: number; y: number}) => {x: number; y: number},
  ): void;
  setRingOverlay(
    update: (current: RingOverlay | null) => RingOverlay | null,
  ): void;
}

/** What the card showed when the tooltip last committed. */
export interface PointCardState {
  readonly render: ChartTooltipProps['render'];
  readonly showHoverDots: boolean;
  readonly placement: ChartTooltipPlacement;
  readonly hidden: boolean;
  readonly cardRef: {readonly current: HTMLDivElement | null};
}

/** Places the card for a target, synchronously or with the next commit. */
export type PlacePointCard = (target: PointTarget, sync: boolean) => void;

/**
 * The point-mode state of one mounted ChartTooltip: its pick, its index and
 * the card placement it last made.
 */
export interface PointSession {
  /** Marks placement stale on page scroll and window resize. Returns cleanup. */
  watchViewport(): () => void;
  /**
   * Builds the index for `inputs` when the browser is idle, so the first hover
   * only queries it. Returns cleanup.
   */
  prebuild(inputs: PointIndexInputs): () => void;
  /** Whether a move with this input is a hover that point mode handles. */
  hovers(input: ChartPointerInput | null): boolean;
  /** Drops the index when the chart stops being a point chart. */
  releaseIndex(): void;
  place(view: PointCardView, target: PointTarget, sync: boolean): void;
  /** Picks for a hover move and commits the new pick before paint. */
  move(
    e: ChartPointerEvent,
    inputs: PointIndexInputs,
    shownSeries: ReadonlySet<SeriesDef>,
    hideLayer: () => void,
    setPick: (pick: PointPickState | null) => void,
    place: PlacePointCard,
  ): void;
  /** Forgets the pick for a move that point mode does not handle. */
  dropPick(): boolean;
  /**
   * Re-places the card once when its border box changes size. Returns
   * cleanup.
   */
  observeCard(
    host: HTMLElement,
    place: {readonly current: PlacePointCard},
  ): () => void;
  /** Opens, closes or re-places the card after a commit the handler did not make. */
  syncCard(
    live: LivePick | null,
    card: PointCardState,
    hideLayer: () => void,
    place: PlacePointCard,
  ): void;
}

/** Point mode, as a dot factory installs it. */
export interface PointMode {
  /** Whether every primary series came from a built-in dot factory. */
  isPointModeChart(series: readonly SeriesDef[]): boolean;
  /** A new session for one mounted ChartTooltip. */
  session(): PointSession;
  /** The pick, when it is still on the chart, shown and eligible. */
  livePick(
    pick: PointPickState,
    chartSeries: readonly SeriesDef[],
    resolved: ReadonlyMap<string, ResolvedPoint[]>,
    shownSeries: ReadonlySet<SeriesDef>,
    ctx: EligibilityContext,
  ): LivePick | null;
  /** The highlight ring at the picked dot, inside the plot. */
  ring(live: LivePick): ReactNode;
  /** The highlight ring above WebGL overlay canvases, in the chart's parent. */
  overlayRing(
    live: LivePick,
    ring: RingOverlay,
    width: number,
    height: number,
    portalTarget: HTMLElement,
  ): ReactNode;
}

interface PointModeHook {
  mode: PointMode | undefined;
}

/** The installed point mode, shared by every copy of the package. */
export const pointModeHook: PointModeHook = chartsSlot(
  'point-mode',
  1,
  (): PointModeHook => ({mode: undefined}),
  (value): value is PointModeHook =>
    typeof value === 'object' && value !== null && 'mode' in value,
);
