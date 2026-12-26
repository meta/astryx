// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file glyphComponent.tsx
 * @input A topoicon glyph and a render request (set, variant, pixel size, axis values)
 * @output Exports glyphDrawing, GlyphDrawing and GlyphRenderRequest
 * @position Internal to IconNext; builds and caches one SVG component per
 *   glyph and request
 *
 * The icon set renderer writes SVG markup. This module reads that markup back
 * into React elements once, and keeps the component, so a repeat render of the
 * same glyph and values reuses it and React keeps the same element type.
 */

import {createElement, type ReactElement, type Ref, type SVGProps} from 'react';
import type {IconType} from '@astryxdesign/core/Icon';
import {resolve} from '../topoicon/generate/axes';
import {cssWeightDrawing} from '../topoicon/generate/cssWeight';
import {render, standard} from '../topoicon/generate/iconSet';
import type {AxisTypes, IconSet} from '../topoicon/generate/glyphTypes';
import type {TopoiconGlyph} from './glyphs';
import {outlineProps} from './cssWeight';

/** What to draw for one glyph. */
export interface GlyphRenderRequest {
  set: IconSet<AxisTypes>;
  variant: string;
  sizePx: number;
  axisValues: Readonly<Record<string, number | undefined>>;
}

/** A glyph drawn for one request: its SVG component and its value label. */
export interface GlyphDrawing {
  component: IconType;
  /** The accessible name the glyph's own axes give, such as "Battery 60%". */
  label: string | undefined;
  /** CSS sets the weight: the ink follows the font weight of the `<svg>`. */
  hasCssWeight: boolean;
}

/** Drawings kept per glyph and set. Past this count the oldest is dropped. */
const MAX_DRAWINGS = 64;

type DrawingCache = WeakMap<
  TopoiconGlyph,
  WeakMap<IconSet<AxisTypes>, Map<string, GlyphDrawing | null>>
>;

/**
 * The value under `key` in this JavaScript realm, created on first use.
 * Core has the same helper, but no package entry exposes it to Lab.
 */
function realmValue<T>(
  key: symbol,
  create: () => T,
  accepts: (value: unknown) => value is T,
): T {
  const realm = globalThis as typeof globalThis & {[key: symbol]: unknown};
  if (Object.hasOwn(realm, key)) {
    const existing = realm[key];
    return accepts(existing) ? existing : create();
  }
  const value = create();
  realm[key] = value;
  return value;
}

/**
 * Every copy of IconNext in the page shares one cache. A glyph that one copy
 * draws is not drawn again by another copy.
 */
const cache = realmValue(
  Symbol.for('@astryxdesign/lab/icon-next/glyph-drawings/v2'),
  (): DrawingCache => new WeakMap(),
  (value): value is DrawingCache => value instanceof WeakMap,
);

/**
 * The drawing for a glyph and request, built once and then reused. One drawing
 * serves every weight when CSS can set it. A set with its own axes, the pixel
 * grid, and a glyph that has no weight limits or is drawn per weight need a
 * drawing for each weight.
 */
export function glyphDrawing(
  glyph: TopoiconGlyph,
  request: GlyphRenderRequest,
): GlyphDrawing {
  const {weight: _weight, pixelGrid, ...glyphAxes} = request.axisValues;
  const cssWeight =
    request.set === standard && !pixelGrid
      ? cachedDrawing(
          glyph,
          {...request, axisValues: glyphAxes},
          'css',
          buildCssWeightDrawing,
        )
      : null;
  return cssWeight ?? cachedDrawing(glyph, request, 'drawn', buildDrawing);
}

function cachedDrawing<T extends GlyphDrawing | null>(
  glyph: TopoiconGlyph,
  request: GlyphRenderRequest,
  kind: 'css' | 'drawn',
  build: (glyph: TopoiconGlyph, request: GlyphRenderRequest) => T,
): T {
  let bySet = cache.get(glyph);
  if (bySet === undefined) {
    bySet = new WeakMap();
    cache.set(glyph, bySet);
  }
  let byRequest = bySet.get(request.set);
  if (byRequest === undefined) {
    byRequest = new Map();
    bySet.set(request.set, byRequest);
  }
  const key = requestKey(kind, request);
  const found = byRequest.get(key) as T | undefined;
  if (found !== undefined) {
    // Move the hit to the end, so the least recently used drawing goes first.
    byRequest.delete(key);
    byRequest.set(key, found);
    return found;
  }
  const drawing = build(glyph, request);
  byRequest.set(key, drawing);
  if (byRequest.size > MAX_DRAWINGS) {
    const oldest = byRequest.keys().next();
    if (!oldest.done) {
      byRequest.delete(oldest.value);
    }
  }
  return drawing;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function requestKey(
  kind: string,
  {variant, sizePx, axisValues}: GlyphRenderRequest,
) {
  const axes = Object.keys(axisValues)
    .filter(name => axisValues[name] !== undefined)
    .sort()
    .map(name => [name, axisValues[name]]);
  return JSON.stringify([kind, variant, sizePx, axes]);
}

function buildDrawing(
  glyph: TopoiconGlyph,
  {set, variant, sizePx, axisValues}: GlyphRenderRequest,
): GlyphDrawing {
  const props: Record<string, unknown> = {variant, size: sizePx};
  // Only the set's axes and the glyph's own axes reach the renderer. An axis
  // named like a render option (size, title) cannot change the render.
  const declared = new Set([
    ...Object.keys(set.axes),
    ...(isRecord(glyph.axes) ? Object.keys(glyph.axes) : []),
  ]);
  for (const name of Object.keys(axisValues)) {
    if (axisValues[name] !== undefined && declared.has(name)) {
      props[name] = axisValues[name];
    }
  }
  const {svg, style} = render(set, glyph, props);
  const {attributes, children, title} = readSvgMarkup(svg);
  return {
    component: svgComponent(glyph, attributes, style, children),
    label: title,
    hasCssWeight: false,
  };
}

function buildCssWeightDrawing(
  glyph: TopoiconGlyph,
  {variant, sizePx, axisValues}: GlyphRenderRequest,
): GlyphDrawing | null {
  const drawing = cssWeightDrawing(glyph, variant, sizePx);
  if (drawing === null) {
    return null;
  }
  const {style, label} = resolve(glyph, axisValues, {dev: false});
  const children = createElement(
    'g',
    {transform: drawing.matrix},
    ...readSvgMarkup(drawing.fixed).children,
    createElement(
      'g',
      outlineProps(drawing.maxOutline),
      ...readSvgMarkup(drawing.weighted).children,
    ),
  );
  return {
    component: svgComponent(glyph, {viewBox: '0 0 24 24'}, style, [children]),
    label: label ?? undefined,
    hasCssWeight: true,
  };
}

function svgComponent(
  glyph: TopoiconGlyph,
  attributes: Record<string, string>,
  style: Record<string, string | number>,
  children: ReactElement[],
): IconType {
  function TopoiconSvg({
    ref,
    style: callerStyle,
    ...svgProps
  }: SVGProps<SVGSVGElement> & {ref?: Ref<SVGSVGElement>}) {
    return createElement(
      'svg',
      {
        ...attributes,
        ...svgProps,
        style: {...style, ...callerStyle},
        ref,
      },
      ...children,
    );
  }
  TopoiconSvg.displayName = `Topoicon(${glyph.name})`;
  return TopoiconSvg;
}

/** The `<svg>` attributes IconNext keeps; size and a11y come from core Icon. */
const KEPT_SVG_ATTRIBUTES = new Set(['viewBox', 'shapeRendering', 'fill']);

interface SvgMarkup {
  attributes: Record<string, string>;
  children: ReactElement[];
  /** The text of the `<title>`, which core Icon renders as `label`. */
  title: string | undefined;
}

const TAG = /<(\/?)([a-zA-Z]+)((?:\s+[a-zA-Z:-]+="[^"]*")*)\s*(\/?)>/g;
const ATTRIBUTE = /([a-zA-Z:-]+)="([^"]*)"/g;
const TITLE = /<title>([^<]*)<\/title>/;

/**
 * Reads renderer markup into React elements. The renderer writes only
 * `<svg>`, `<g>`, `<path>` and `<title>` with quoted attributes, so a small
 * tag reader is enough. The `<title>` text is returned, not rendered: core
 * Icon owns the label.
 */
export function readSvgMarkup(svg: string): SvgMarkup {
  const titleText = TITLE.exec(svg)?.[1];
  const root: SvgMarkup = {
    attributes: {},
    children: [],
    title: titleText === undefined ? undefined : unescapeAttribute(titleText),
  };
  const stack: Array<{
    tag: string;
    attributes: Record<string, string>;
    children: ReactElement[];
  }> = [];
  let skipDepth = 0;
  let key = 0;
  for (const match of svg.matchAll(TAG)) {
    const [, closing, tag, rawAttributes, selfClosing] = match;
    if (tag === 'title') {
      skipDepth += closing ? -1 : selfClosing ? 0 : 1;
      continue;
    }
    if (skipDepth > 0) {
      continue;
    }
    if (tag === 'svg') {
      if (!closing) {
        for (const [name, value] of readAttributes(rawAttributes)) {
          if (KEPT_SVG_ATTRIBUTES.has(name)) {
            root.attributes[name] = value;
          }
        }
      }
      continue;
    }
    if (closing) {
      const node = stack.pop();
      if (node !== undefined) {
        const element = createElement(
          node.tag,
          {...node.attributes, key: key++},
          ...node.children,
        );
        (stack.at(-1)?.children ?? root.children).push(element);
      }
      continue;
    }
    const attributes = Object.fromEntries(readAttributes(rawAttributes));
    if (selfClosing) {
      (stack.at(-1)?.children ?? root.children).push(
        createElement(tag, {...attributes, key: key++}),
      );
    } else {
      stack.push({tag, attributes, children: []});
    }
  }
  return root;
}

function* readAttributes(raw: string): Generator<[string, string]> {
  for (const [, name, value] of raw.matchAll(ATTRIBUTE)) {
    if (name === 'xmlns' || name.startsWith('xmlns:')) {
      continue;
    }
    yield [reactAttributeName(name), unescapeAttribute(value)];
  }
}

/** `fill-rule` → `fillRule`; `viewBox` and plain names stay. */
function reactAttributeName(name: string): string {
  return name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function unescapeAttribute(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}
