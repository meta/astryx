// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Type-level assertions for `PresentationKind`, an input union that may grow (a new kind joins with a host revision and
 * `supports(kind)` says whether this binary builds it). Consumer code that switches over it keeps a `default` branch,
 * and then compiles against today's union and any later one. No runtime (the tarball excludes `__tests__`).
 */
import type {PresentationHost, PresentationKind} from '../index';

/** A consumer's switch: some kinds named, the rest (today's and tomorrow's) in `default`. */
export function describeKind(kind: PresentationKind): string {
  switch (kind) {
    case 'sheet':
      return 'detents';
    case 'pageSheet':
    case 'formSheet':
      return 'system sheet';
    case 'fullScreen':
    case 'overFullScreen':
      return 'cover';
    default:
      return 'other';
  }
}

/** Every kind the router maps a modal route onto is a PresentationKind a host can be asked about. */
export const routerKinds: ReadonlyArray<PresentationKind> = [
  'sheet',
  'pageSheet',
  'fullScreen',
  'overFullScreen',
];
export const probe = (host: PresentationHost): boolean[] =>
  routerKinds.map(kind => host.supports(kind));

// prettier-ignore
// @ts-expect-error a kind outside the union is a type error
export const unknownKind: PresentationKind = 'drawer';
