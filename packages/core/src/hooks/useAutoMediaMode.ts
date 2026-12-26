// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useAutoMediaMode.ts
 * @input Ref to the element whose backdrop should be measured
 * @output 'dark' | 'light' | null (not yet measurable)
 * @position Internal; powers `MediaTheme mode="auto"`. Not exported from the
 *   package. Sibling to useImageMode, which does the same for images.
 */

// The hook measures what the browser painted and does not trust a token's
// name. `--color-background-inverted` need not be inverted: a theme can make
// it pale grey, and a fixed `mode="dark"` then paints white text on it at
// 1.25:1. The surface color is a runtime value, so only a measurement can
// catch this.
//
// The answer can be `'off'` when the surface's own text already reads on it.
// A dark page already resolves those tokens to the media context's values,
// so a chromatic but legible surface loses nothing.

import {useRef, useState} from 'react';
import type {RefObject} from 'react';
import type {RGBA} from '../utils/color';
import {parseColor} from '../utils/color';
import {compositeOver} from '../theme/contrast';
import {useThemeIdentity} from '../theme/useTheme';
import {useIsomorphicLayoutEffect} from './useIsomorphicLayoutEffect';
import {
  pickMediaMode,
  type DetectedMediaMode,
  type MediaSidePicker,
} from './mediaSide';

/** Read a computed `color(srgb r g b / a)`, whose channels run from 0 to 1. */
function parseSrgbFunction(value: string): RGBA | null {
  const body = /^color\(srgb ([^)]+)\)$/.exec(value)?.[1];
  if (body === undefined) {
    return null;
  }
  // A missing channel is written `none` and paints as 0.
  const [r, g, b, a = 1] = body.split(/[ /]+/).map(part => Number(part) || 0);
  // A wide-gamut color can lie outside sRGB.
  const channel = (value: number) => Math.min(Math.max(value, 0), 1) * 255;
  return {r: channel(r), g: channel(g), b: channel(b), a};
}

/**
 * Resolve CSS colors to what they paint, through a hidden probe.
 * `getPropertyValue` returns a token's specified text, and Astryx tokens are
 * `light-dark(a, b)` pairs that resolve only in a real property. The probe
 * sets each color as `color` and reads the computed value. `display: none`
 * keeps the probe out of layout, so this costs a style recalc and no reflow.
 */
function resolvePaintedColors(
  host: HTMLElement,
  colors: ReadonlyArray<string>,
): (RGBA | null)[] {
  const probe = document.createElement('span');
  probe.style.display = 'none';
  host.appendChild(probe);
  const compute = (color: string): string => {
    probe.style.color = color;
    return getComputedStyle(probe).color;
  };
  try {
    // A computed color keeps its color space, so `oklch()` stays `oklch()` and
    // parseColor cannot read it. A mix of the color with itself converts it.
    return colors.map(
      color =>
        parseColor(color) ??
        parseColor(compute(color)) ??
        parseSrgbFunction(compute(`color-mix(in srgb, ${color}, ${color})`)),
    );
  } finally {
    probe.remove();
  }
}

/**
 * The computed background colors behind an element, topmost first: its own,
 * then each ancestor's down to the first opaque one.
 *
 * Returns null for a `background-image` (gradient, photo, video poster)
 * anywhere in the chain. Its pixels need sampling, which is `useImageMode`'s
 * job and needs CORS access the stylesheet cannot give us.
 */
function readBackdropLayers(element: HTMLElement): string[] | null {
  const layers: string[] = [];
  let node: HTMLElement | null = element;

  while (node !== null) {
    const {backgroundColor, backgroundImage} = getComputedStyle(node);
    if (backgroundImage !== 'none') {
      return null;
    }
    layers.push(backgroundColor);
    // A computed color states its alpha only when it is not opaque: as
    // `rgba()`, or after a slash in every newer syntax.
    if (!/^rgba\(|\//.test(backgroundColor)) {
      break;
    }
    node = node.parentElement;
  }
  return layers;
}

/**
 * The color that the layers paint together, composited down onto the last.
 * Returns null when the last layer is not opaque, where the paint is the
 * browser canvas, or when a layer could not be read.
 */
function compositeLayers(layers: ReadonlyArray<RGBA | null>): RGBA | null {
  const above = [...layers];
  const base = above.pop() ?? null;
  return above.reduceRight(
    (backdrop, layer) => backdrop && layer && compositeOver(layer, backdrop),
    base === null || base.a < 1 ? null : base,
  );
}

/**
 * Detect the media context for the element's surroundings.
 *
 * Measures `ref`'s PARENT, never `ref` itself: MediaTheme sets its media
 * attribute on its own element, so measuring that would feed the decision
 * back into its own input and let it oscillate. The parent owns the
 * background and sits outside the media context, so both inputs stay
 * independent of the result.
 *
 * Returns null until a measurement succeeds — on the server, before the
 * layout effect runs, and whenever the backdrop is not knowable from CSS.
 * The caller renders its fallback for those.
 */
export function useAutoMediaMode(
  ref: RefObject<HTMLElement | null>,
  isEnabled: boolean,
): DetectedMediaMode | null {
  return useMeasuredMediaMode(
    () => ref.current?.parentElement ?? null,
    isEnabled,
    pickMediaMode,
  );
}

/**
 * Detect the media side for the surface `ref` paints itself, by `pick`.
 * Returns null until a measurement succeeds, as useAutoMediaMode does.
 */
export function useSurfaceMediaMode(
  ref: RefObject<HTMLElement | null>,
  isEnabled: boolean,
  pick: MediaSidePicker,
): DetectedMediaMode | null {
  return useMeasuredMediaMode(() => ref.current, isEnabled, pick);
}

function useMeasuredMediaMode(
  surfaceOf: () => HTMLElement | null,
  isEnabled: boolean,
  pick: MediaSidePicker,
): DetectedMediaMode | null {
  const [detected, setDetected] = useState<DetectedMediaMode | null>(null);
  // The painted colors change only with the backdrop, the theme, or the
  // color mode.
  const {theme, mode} = useThemeIdentity();
  const lastRef = useRef<{
    layers: string;
    theme: unknown;
    mode: string;
  } | null>(null);

  // Effect: synchronizes the media mode with the painted color behind the
  // element. Not a callback, ref callback or CSS because a surface color is a
  // painted value, and it changes when a prop on some ancestor changes. No
  // event or dependency that this hook can name catches that. So the
  // measurement runs on each render, and it skips its expensive half when
  // nothing moved (see the early return below).
  useIsomorphicLayoutEffect(() => {
    const surface = surfaceOf();
    if (!isEnabled || surface === null) {
      return;
    }

    const layers = readBackdropLayers(surface);
    if (layers === null) {
      return;
    }

    // The probe adds a node and forces another style resolution. Skip it when
    // neither the painted backdrop nor the theme moved, which is the usual
    // case.
    const layersKey = layers.join();
    const last = lastRef.current;
    if (
      last !== null &&
      last.layers === layersKey &&
      last.theme === theme &&
      last.mode === mode
    ) {
      return;
    }
    lastRef.current = {layers: layersKey, theme, mode};

    const [ambient, onDark, onLight, ...painted] = resolvePaintedColors(
      surface,
      [
        'var(--color-text-primary)',
        'var(--color-on-dark)',
        'var(--color-on-light)',
        ...layers,
      ],
    );
    const background = compositeLayers(painted);
    if (background === null) {
      return;
    }
    const next = pick(background, ambient, onDark, onLight);
    if (next === null) {
      return;
    }

    // eslint-disable-next-line @eslint-react/set-state-in-effect -- the mode is derived from painted DOM colors
    setDetected(current => (current === next ? current : next));
  });

  // A disabled hook must not answer with a value measured while it was on.
  return isEnabled ? detected : null;
}
