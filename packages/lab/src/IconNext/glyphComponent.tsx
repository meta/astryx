// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file glyphComponent.tsx
 * @input A topoicon glyph and a render request (set, variant, pixel size, axis values)
 * @output Exports glyphComponent and GlyphRenderRequest
 * @position Internal to IconNext; builds and caches one SVG component per
 *   glyph and request
 *
 * The icon set renderer writes SVG markup. This module reads that markup back
 * into React elements once, and keeps the component, so a repeat render of the
 * same glyph and values reuses it and React keeps the same element type.
 */

import {createElement, type ReactElement, type Ref, type SVGProps} from 'react';
import type {IconType} from '@astryxdesign/core/Icon';
import {render} from '../topoicon/generate/iconSet';
import type {AxisTypes, IconSet} from '../topoicon/generate/glyphTypes';
import type {TopoiconGlyph} from './glyphs';

/** What to draw for one glyph. */
export interface GlyphRenderRequest {
  set: IconSet<AxisTypes>;
  variant: string;
  sizePx: number;
  axisValues: Readonly<Record<string, number | undefined>>;
}

const cache = new WeakMap<TopoiconGlyph, Map<string, IconType>>();

/** The SVG component for a glyph and request, built once and then reused. */
export function glyphComponent(
  glyph: TopoiconGlyph,
  request: GlyphRenderRequest,
): IconType {
  let byRequest = cache.get(glyph);
  if (byRequest === undefined) {
    byRequest = new Map();
    cache.set(glyph, byRequest);
  }
  const key = requestKey(request);
  let component = byRequest.get(key);
  if (component === undefined) {
    component = buildComponent(glyph, request);
    byRequest.set(key, component);
  }
  return component;
}

function requestKey({set, variant, sizePx, axisValues}: GlyphRenderRequest) {
  const axes = Object.keys(axisValues)
    .filter(name => axisValues[name] !== undefined)
    .sort()
    .map(name => `${name}=${axisValues[name]}`);
  return [set.name, variant, sizePx, ...axes].join('|');
}

function buildComponent(
  glyph: TopoiconGlyph,
  {set, variant, sizePx, axisValues}: GlyphRenderRequest,
): IconType {
  const props: Record<string, unknown> = {variant, size: sizePx};
  for (const name of Object.keys(axisValues)) {
    if (axisValues[name] !== undefined) {
      props[name] = axisValues[name];
    }
  }
  const {svg, style} = render(set, glyph, props);
  const markup = readSvgMarkup(svg);
  function TopoiconSvg({
    ref,
    style: callerStyle,
    ...svgProps
  }: SVGProps<SVGSVGElement> & {ref?: Ref<SVGSVGElement>}) {
    return createElement(
      'svg',
      {
        ...markup.attributes,
        ...svgProps,
        style: {...style, ...callerStyle},
        ref,
      },
      ...markup.children,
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
}

const TAG = /<(\/?)([a-zA-Z]+)((?:\s+[a-zA-Z:-]+="[^"]*")*)\s*(\/?)>/g;
const ATTRIBUTE = /([a-zA-Z:-]+)="([^"]*)"/g;

/**
 * Reads renderer markup into React elements. The renderer writes only
 * `<svg>`, `<g>`, `<path>` and `<title>` with quoted attributes, so a small
 * tag reader is enough. `<title>` is dropped: core Icon owns the label.
 */
export function readSvgMarkup(svg: string): SvgMarkup {
  const root: SvgMarkup = {attributes: {}, children: []};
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
