// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file layerScopedContext.tsx
 * @input Surface-scoped React contexts and layer content
 * @output Private context creation, whole-value content boundary, and the
 *   layer's hidden position marker
 * @position Surface membership; unrelated contexts retain their owners
 */

import * as stylex from '@stylexjs/stylex';
import {
  createContext,
  useState,
  type Context,
  type ReactNode,
  type Ref,
} from 'react';
import {createSharedContext} from '../utils/sharedContext';
import {realmValue, sharedKey} from '../utils/sharedRealm';

type Reset = (children: ReactNode) => ReactNode;
/**
 * The reset of each layer-scoped context from every copy of Core on this
 * React. A layer boundary from any of those copies resets them all, and never
 * renders another React's contexts.
 */
const resetsByReact = realmValue(
  sharedKey('layer-scoped-context-resets', 2),
  () => new WeakMap<typeof createContext, Map<Context<unknown>, Reset>>(),
  value => value instanceof WeakMap,
);
let resets = resetsByReact.get(createContext);
if (resets == null) {
  resets = new Map();
  resetsByReact.set(createContext, resets);
}
const reactResets = resets;

/**
 * Create a surface-scoped context whose whole default applies in a new layer.
 * The name and version register it like `createSharedContext`.
 */
export function createLayerScopedContext<T>(
  name: string,
  version: number,
  defaultValue: T,
): Context<T> {
  const Context = createSharedContext(name, version, defaultValue);
  if (!reactResets.has(Context as Context<unknown>)) {
    reactResets.set(Context as Context<unknown>, children => (
      <Context value={defaultValue}>{children}</Context>
    ));
  }
  return Context;
}

export function LayerContentBoundary({
  children,
}: {
  children: ReactNode;
}): ReactNode {
  // Keep the provider chain stable for this mount: lazy imports must not
  // remount existing content and discard its state or focus.
  const [resetChain] = useState(() => [...reactResets.values()]);
  return resetChain.reduceRight(
    (content, reset): ReactNode => reset(content),
    children,
  );
}

const markerStyles = stylex.create({
  // Keep the position marker out of its row. An app rule can style every
  // child of the row, such as `.row > * { display: inline-flex }`. The app
  // then wins `display`. The marker stays fixed at its containing block's
  // start, hidden and transparent to presses. So it takes no space, paints
  // nothing and adds no overflow. A rule that also sets `position`, an inset,
  // `visibility` or `pointer-events` wins that property.
  marker: {
    display: 'none',
    position: 'fixed',
    insetInlineStart: 0,
    insetBlockStart: 0,
    width: 0,
    height: 0,
    overflow: 'hidden',
    visibility: 'hidden',
    pointerEvents: 'none',
  },
});

/**
 * The hidden marker a layer renders after its trigger. A tooltip's trigger
 * part renders it until the layer does, so the trigger's siblings stay the
 * same when the layer loads.
 */
export function LayerPositionMarker({
  ref,
}: {
  ref?: Ref<HTMLTemplateElement>;
}): ReactNode {
  return <template ref={ref} {...stylex.props(markerStyles.marker)} />;
}
