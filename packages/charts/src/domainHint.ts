// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file domainHint.ts
 * @input A series definition and the extent of the fixed values it draws
 * @output The extent that Chart's automatic axis range includes for that
 *   series, such as a reference line's values
 * @position Package-internal; a mark writes a hint and layout.ts reads it
 *
 * A hint lives on the definition as an own enumerable property under a
 * registered key, so a separately evaluated copy of the package reads it, and
 * a shallow copy of the definition keeps it. It records the mark kind that
 * wrote it, and a definition of another type has no hint. It is not a data
 * key, so it reaches no tooltip row or table column.
 */

import type {SeriesDef} from './types';
import {chartsKey} from './sharedSlot';

/** The extent of the fixed values a series draws on one axis. */
export interface DomainHint {
  readonly axis: 'x' | 'y';
  readonly lo: number;
  readonly hi: number;
  /**
   * The ends in the order the mark reads them, when the order matters: a time
   * axis drops both for an invalid first end and only its own for a second.
   */
  readonly ends?: readonly [first: number, second?: number];
}

// A registered key, so every copy of the package reads one hint.
const DOMAIN_HINT = /* @__PURE__ */ chartsKey('domain-hint', 1);

type Stored = DomainHint & {readonly kind: string};

/** Attaches `hint` to `def` for the mark kind `def` has, and returns `def`. */
export function withDomainHint<T extends SeriesDef>(
  def: T,
  hint: DomainHint | undefined,
): T {
  if (hint) {
    (def as unknown as Record<symbol, Stored>)[DOMAIN_HINT] = {
      ...hint,
      kind: def.type,
    };
  }
  return def;
}

/** The hint that `def` carries as its own property for its own type. */
export function domainHintOf(def: SeriesDef): DomainHint | undefined {
  const hint = Object.hasOwn(def, DOMAIN_HINT)
    ? (def as unknown as Record<symbol, Stored | undefined>)[DOMAIN_HINT]
    : undefined;
  return hint?.kind === def.type ? hint : undefined;
}
