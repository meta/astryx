// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/linkHook.ts
 * @input Nothing; a mark factory installs the resolver when it records a link
 * @output The realm-shared slot through which Chart resolves linked marks,
 *   the render-context key that carries a linked color, the key of the
 *   handle that `follow()` creates, and the handle consumption that the
 *   utility marks share
 * @position Package-internal; Chart reads it, marks/seriesLink.ts fills it
 *
 * Chart and the utility marks import only this slot, not the link resolver.
 * `follow()` brings the resolver and installs it when a mark records a link.
 * A chart's series are built before it renders, so the resolver is in place
 * for the first render.
 */

import type {ResolvedPoint, SeriesContext, SeriesDef} from '../types';
import {chartsKey, chartsSlot} from '../sharedSlot';
import type {LinkKind} from './seriesLink';

/** What linked marks change in one render. */
export interface MarkLinks {
  /** The render context of a linked mark, or undefined to keep the chart's. */
  context(def: SeriesDef, ctx: SeriesContext): SeriesContext | undefined;
  /**
   * The points a linked mark paints, or undefined to keep its own. For paint
   * only: the pointer stream and the chart context keep the laid-out points.
   */
  points(def: SeriesDef): ResolvedPoint[] | undefined;
  /** The series a linked mark follows in this render, or undefined. */
  owner(def: SeriesDef): SeriesDef | undefined;
  /** The development warning for each kind of mark with a broken link. */
  warnings: ReadonlyMap<string, string>;
}

/** Resolves a render's linked marks; undefined when no series holds a link. */
export type LinkResolver = (
  series: readonly SeriesDef[],
  resolved: ReadonlyMap<string, ResolvedPoint[]>,
) => MarkLinks | undefined;

interface LinkHook {
  resolve: LinkResolver | undefined;
}

/** The installed link resolver, shared by every copy of the package. */
export const linkHook = chartsSlot(
  'link-hook',
  1,
  (): LinkHook => ({resolve: undefined}),
  (value): value is LinkHook =>
    typeof value === 'object' && value !== null && 'resolve' in value,
);

// A registered key, so a copied Chart and the package's marks agree on it.
const LINKED_COLOR = /* @__PURE__ */ chartsKey('link-color', 1);

/** The render context for a linked mark: the chart context plus its color. */
export function withLinkedColor(
  ctx: SeriesContext,
  color: string,
): SeriesContext {
  const linked: SeriesContext & Record<symbol, unknown> = {
    ...ctx,
    [LINKED_COLOR]: color,
  };
  return linked;
}

/** The color that the link resolver put on a render context. */
export function linkedColorOf(
  ctx: SeriesContext | undefined,
): string | undefined {
  const color = (ctx as Record<symbol, unknown> | undefined)?.[LINKED_COLOR];
  return typeof color === 'string' ? color : undefined;
}

/** Records that `mark` follows a series. `kind` names the mark's factory. */
export type AttachLink = (mark: SeriesDef, kind: LinkKind) => void;

// A registered key, so a handle from a copied follow() works in the package's
// marks and the other way round.
const FOLLOW_HANDLE = /* @__PURE__ */ chartsKey('follow', 1);

/** The handle `follow()` returns, carrying `attach` under the handle key. */
export function followHandle(attach: AttachLink): object {
  return {[FOLLOW_HANDLE]: attach};
}

/**
 * Attaches `mark` to the handle that a mark's `series` option holds, when
 * `follow()` made it. `series` is absent only when it is `undefined`. Any
 * other value that is not a handle calls `onMisuse`, which marks pass only in
 * development, so a production build drops the warning and its text.
 */
export function attachSeries(
  mark: SeriesDef,
  kind: LinkKind,
  series: unknown,
  onMisuse?: () => void,
): void {
  if (series === undefined) {
    return;
  }
  // A primitive has no own handle key, so reading through it is safe.
  const attach = (series as Record<symbol, unknown> | null)?.[FOLLOW_HANDLE];
  if (typeof attach === 'function') {
    (attach as AttachLink)(mark, kind);
  } else {
    onMisuse?.();
  }
}
