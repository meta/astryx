// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/seriesLink.ts
 * @input A utility mark definition and the series definition it names
 * @output Link records, the owner lookup, and the link resolver that
 *   `follow()` installs for Chart
 * @position Package-internal; only marks/follow.ts imports it
 *
 * A link holds the owner object, not a key, because series keys are not unique.
 * An owner counts only when it has the owner type and is in the current
 * render's series, so a definition from an earlier render never supplies a
 * value. A link lives on the mark's own definition, as an own enumerable
 * property under a registered key, so a copied or spread-wrapped definition
 * keeps it, and a copied Chart and the package's marks read the same link.
 */

import type {ResolvedPoint, SeriesDef} from '../types';
import {chartsKey, chartsSlot} from '../sharedSlot';
import {linkHook, withLinkedColor, type MarkLinks} from './linkHook';

// Bundlers replace this value at build time. The declaration lets a product
// without Node's types type-check this file.
declare const process: {readonly env: {readonly NODE_ENV?: string}};

/** The utility marks that can name an owner. */
export type LinkKind = 'band' | 'errorBar';

/** The series type that a kind of utility mark can follow. */
export type OwnerKind = 'line' | 'bar';

/** What one kind's resolver changes in one render. */
export interface LinkEffects {
  /** Linked marks to the color their own render paints. */
  colors?: Map<SeriesDef, string>;
  /** Linked marks to the points their own render paints. */
  points?: Map<SeriesDef, ResolvedPoint[]>;
  /** Linked marks to the series they follow in this render. */
  owners?: Map<SeriesDef, SeriesDef>;
  /** The development warning for this kind's broken links, if any. */
  warning?: string;
}

/**
 * Resolves the links of one kind in one render. `linked` holds each mark of
 * this kind that names an owner; `members` is the render's series.
 */
export type KindResolver = (
  linked: readonly SeriesDef[],
  members: ReadonlySet<SeriesDef>,
  resolved: ReadonlyMap<string, ResolvedPoint[]>,
) => LinkEffects;

interface SeriesLink {
  owner: SeriesDef;
  kind: LinkKind;
}

// A registered key, so a copied Chart and the package's marks read one link.
const LINK = /* @__PURE__ */ chartsKey('link', 1);

/**
 * The link that `def` carries as its own property, when the link's kind is
 * the definition's type, else undefined. A definition that inherits a link, or
 * a copy retyped as another mark, has no link.
 */
function linkOf(def: SeriesDef): SeriesLink | undefined {
  if (!Object.hasOwn(def, LINK)) {
    return undefined;
  }
  const link = (def as unknown as Record<symbol, unknown>)[LINK];
  return typeof link === 'object' &&
    link !== null &&
    (link as SeriesLink).kind === def.type
    ? (link as SeriesLink)
    : undefined;
}

const kindResolvers = chartsSlot(
  'link-kinds',
  1,
  () => new Map<LinkKind, KindResolver>(),
  (value): value is Map<LinkKind, KindResolver> => value instanceof Map,
);

/**
 * Records that `def`, a utility mark of `kind`, belongs to `owner`. It
 * installs that kind's resolver and the chart's link resolver first, so the
 * chart that renders `def` resolves it. Internal to follow().
 */
export function linkToSeries(
  def: SeriesDef,
  owner: SeriesDef,
  kind: LinkKind,
  resolver: KindResolver,
): void {
  kindResolvers.set(kind, resolver);
  linkHook.resolve = resolveMarkLinks;
  // An own enumerable property, so object spread copies the link.
  (def as unknown as Record<symbol, SeriesLink>)[LINK] = {owner, kind};
}

/** The result of a link lookup in one render. */
export type LinkedOwner =
  {kind: 'none'} | {kind: 'linked'; owner: SeriesDef} | {kind: 'broken'};

/**
 * Finds the owner that `def` names among `members`, the current render's
 * series. The link is broken when the owner is absent, or when its type is not
 * `ownerKind`.
 */
export function resolveLinkedOwner(
  def: SeriesDef,
  members: ReadonlySet<SeriesDef>,
  ownerKind: OwnerKind,
): LinkedOwner {
  const link = linkOf(def);
  if (!link) {
    return {kind: 'none'};
  }
  return members.has(link.owner) && link.owner.type === ownerKind
    ? {kind: 'linked', owner: link.owner}
    : {kind: 'broken'};
}

/**
 * Runs the resolver of each kind that the render's series links, with only
 * that kind's marks. A series with no linked mark runs no kind resolver.
 */
function resolveMarkLinks(
  series: readonly SeriesDef[],
  resolved: ReadonlyMap<string, ResolvedPoint[]>,
): MarkLinks | undefined {
  const byKind = new Map<LinkKind, SeriesDef[]>();
  for (const def of series) {
    const link = linkOf(def);
    const linked = link && byKind.get(link.kind);
    if (linked) {
      linked.push(def);
    } else if (link) {
      byKind.set(link.kind, [def]);
    }
  }
  if (byKind.size === 0) {
    return undefined;
  }
  const members = new Set(series);
  const colors = new Map<SeriesDef, string>();
  const points = new Map<SeriesDef, ResolvedPoint[]>();
  const owners = new Map<SeriesDef, SeriesDef>();
  const warnings = new Map<string, string>();
  for (const [kind, linked] of byKind) {
    const resolver = kindResolvers.get(kind);
    if (!resolver) {
      if (process.env.NODE_ENV !== 'production') {
        warnings.set(kind, `A ${kind} link has no resolver installed.`);
      }
      continue;
    }
    const effects = resolver(linked, members, resolved);
    effects.colors?.forEach((color, def) => colors.set(def, color));
    effects.points?.forEach((pts, def) => points.set(def, pts));
    effects.owners?.forEach((owner, def) => owners.set(def, owner));
    if (effects.warning) {
      warnings.set(kind, effects.warning);
    }
  }
  return {
    context(def, ctx) {
      const color = colors.get(def);
      return color === undefined ? undefined : withLinkedColor(ctx, color);
    },
    points: def => points.get(def),
    owner: def => owners.get(def),
    warnings,
  };
}
