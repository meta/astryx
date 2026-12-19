// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/containerInset.ts
 * @input A painted container's padding step
 * @output ContainerInsetContext: the padding a nested Layout's regions use when the Layout sets none
 * @position Core: "without `padding`, its regions use the enclosing Card, Section, or Dialog padding, or the default
 *   inset (spacing 4)". Written by B05 in src/Section/internal/ and moved here at the wave-3 merge so batches that do
 *   not depend on B05 can provide it. Providers: Section (its padding), Dialog/AlertDialog (step 4, the container
 *   inset; their `padding` is web-only, DECISIONS A4), Drawer and BottomSheet (their `padding`, else 4) through B09's
 *   SurfaceContent, which gives every other surface (Popover, HoverCard, Lightbox) `null` so an outer Section's padding
 *   does not leak into it; Card (B11) should provide its padding too. Reader: Layout (B05).
 */
import React from 'react';

/**
 * A spacing step, the same set as Stack's `SpaceStep` (core `gap`/`padding` steps). Declared here so src/internal
 * does not import a component folder; Section and Layout pass their SpaceStep values straight through, so the two
 * cannot drift without a type error.
 */
export type ContainerInsetStep = 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;

export const ContainerInsetContext =
  React.createContext<ContainerInsetStep | null>(null);
ContainerInsetContext.displayName = 'AstryxContainerInsetContext';

export function useContainerInset(): ContainerInsetStep | null {
  return React.useContext(ContainerInsetContext);
}
