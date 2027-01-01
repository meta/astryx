// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file readSvg.ts
 * @input The text of one SVG file that a person chose
 * @output Exports `readSvg`: the shapes that the file paints, as plain data
 * @position TopoIcon playground upload; needs DOMParser, so it runs on the page
 *
 * The file is not trusted. DOMParser makes a document without a window: it
 * runs no script and loads nothing, and no node of it goes into the page.
 * A feature that the converter cannot draw throws `RefusedSvg`.
 */

import {parse as parsePath} from '../../../../../../../../packages/lab/src/topoicon/generate/modulate';
import {readColor} from './cssColor';

/** An SVG matrix: `[a, b, c, d, e, f]`. */
export type Matrix = [number, number, number, number, number, number];

export interface Stroke {
  width: number;
  cap: 'butt' | 'round' | 'square';
  join: 'miter' | 'round' | 'bevel';
  miterLimit: number;
}

/** One painted shape, in its own coordinates. */
export interface Shape {
  /** Absolute M, L, C, Q, A and Z commands. */
  d: string;
  /** From the shape to the 24 unit frame. */
  matrix: Matrix;
  fill: 'nonzero' | 'evenodd' | null;
  stroke: Stroke | null;
}

/** The painted shapes of one file. */
export interface SvgDrawing {
  /** The view box in the 24 unit frame: x, y, width, height. */
  frame: [number, number, number, number];
  shapes: Shape[];
}

/** Why a file is not converted. The message is for the person who chose it. */
export class RefusedSvg extends Error {}

export const LIMITS = {
  fileBytes: 256 * 1024,
  /** Characters of path data in one file. */
  pathLength: 40_000,
  /** Lines and curves of one drawing. */
  segments: 4000,
  elements: 2000,
  depth: 40,
  /** How far from the frame a point may be, in frame units. */
  reach: 2400,
} as const;

const FRAME = 24;
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const HTML_NAMESPACE = 'http://www.w3.org/1999/xhtml';
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

const GROUPS = new Set(['g', 'a']);
/** Elements that paint nothing where they stand. */
const NOT_PAINTED = new Set([
  'title',
  'desc',
  'metadata',
  'defs',
  'symbol',
  'clipPath',
  'mask',
  'marker',
  'pattern',
  'filter',
  'linearGradient',
  'radialGradient',
  'view',
  // One with content is refused before.
  'style',
]);
const REFUSED: Readonly<Record<string, string>> = {
  text: 'it has text, which needs a font',
  use: 'it repeats a shape with <use>',
  svg: 'it has an SVG inside the SVG',
  switch: 'it has a <switch>',
};
/** Refused also where nothing is painted: these can change the rest. */
const REFUSED_ANYWHERE: Readonly<Record<string, string>> = {
  script: 'it has a script',
  image: 'it has a bitmap image',
  foreignObject: 'it has embedded HTML',
  link: 'it has a style sheet',
  animate: 'it is animated',
  animateColor: 'it is animated',
  animateTransform: 'it is animated',
  animateMotion: 'it is animated',
  set: 'it is animated',
  discard: 'it is animated',
};
/** CSS properties that move or change a shape, with the values that do not. */
const REFUSED_STYLES: ReadonlyArray<
  readonly [name: string, reason: string, plain: readonly string[]]
> = [
  ...['transform', 'translate', 'rotate', 'scale', 'offset', 'offset-path'].map(
    name => [name, 'it has a CSS transform', ['none']] as const,
  ),
  ['zoom', 'it has a CSS transform', ['1', '100%', 'normal']],
  ...['mask-image', '-webkit-mask', '-webkit-mask-image'].map(
    name => [name, 'it has a mask', ['none']] as const,
  ),
  ['-webkit-clip-path', 'it has a clip path', ['none']],
  ['mix-blend-mode', 'it blends its colours', ['normal']],
  ['marker', 'it has line markers', ['none']],
  ['all', 'it resets its style', []],
  ['content-visibility', 'it hides a part with CSS', ['visible', 'auto']],
];
/** Plain CSS lengths need a unit here. As attributes they do not. */
const GEOMETRY = new Set([
  'x',
  'y',
  'width',
  'height',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
]);
/** Attributes that are no CSS property. */
const ONLY_ATTRIBUTES = new Set(['x1', 'y1', 'x2', 'y2']);

/** Properties that children take from their parent, with their first values. */
const INHERITED = {
  color: 'black',
  fill: 'black',
  'fill-opacity': '1',
  'fill-rule': 'nonzero',
  stroke: 'none',
  'stroke-dasharray': 'none',
  'stroke-linecap': 'butt',
  'stroke-linejoin': 'miter',
  'stroke-miterlimit': '4',
  'stroke-opacity': '1',
  'stroke-width': '1',
  'marker-start': 'none',
  'marker-mid': 'none',
  'marker-end': 'none',
  visibility: 'visible',
};
type InheritedName = keyof typeof INHERITED;
type Paint = Record<InheritedName, string>;
const INHERITED_NAMES = Object.keys(INHERITED) as InheritedName[];

const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi;
const ONE_LENGTH = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?(?:px)?$/i;

const ONE_SHARE = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%)?$/i;

function refuse(reason: string): never {
  throw new RefusedSvg(reason);
}

const quoted = (name: string, value: string): string =>
  `${name}="${value.slice(0, 20)}"`;

const isNone = (value: string | null | undefined): boolean =>
  !value || value === 'none';

// ----------------------------------------------------------------- values

function lengthOf(value: string, name: string): number {
  const length = ONE_LENGTH.test(value.trim()) ? parseFloat(value) : NaN;
  return Number.isFinite(length)
    ? length
    : refuse(`${quoted(name, value)} is not a plain number`);
}

function numbersOf(text: string): number[] {
  if (/[^\s,]/.test(text.replace(NUMBER, ' '))) {
    refuse('a list of numbers is not valid');
  }
  const numbers = (text.match(NUMBER) ?? []).map(Number);
  return numbers.every(Number.isFinite)
    ? numbers
    : refuse('a number is out of range');
}

function opacityOf(value: string): number {
  const [, number, unit] = ONE_SHARE.exec(value.trim()) ?? [];
  return number === undefined
    ? refuse('an opacity is not a number')
    : Math.min(1, Math.max(0, Number(number) / (unit ? 100 : 1)));
}

/** One of the words that a property can have. */
function wordOf<T extends string>(
  value: string,
  name: string,
  words: readonly T[],
): T {
  return (
    words.find(word => word === value.toLowerCase()) ??
    refuse(`${quoted(name, value)} is not known`)
  );
}

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

const move = (x: number, y: number): Matrix => [1, 0, 0, 1, x, y];

/** One function of a transform attribute, or null when its numbers do not fit. */
function transformStep(name: string, v: number[]): Matrix | null {
  const tan = (degrees: number): number => Math.tan((degrees * Math.PI) / 180);
  const count = v.length;
  if (name === 'matrix' && count === 6) {
    return v as Matrix;
  }
  if (name === 'translate' && (count === 1 || count === 2)) {
    return move(v[0], v[1] ?? 0);
  }
  if (name === 'scale' && (count === 1 || count === 2)) {
    return [v[0], 0, 0, v[1] ?? v[0], 0, 0];
  }
  if (name === 'rotate' && (count === 1 || count === 3)) {
    const angle = (v[0] * Math.PI) / 180;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const [x, y] = [v[1] ?? 0, v[2] ?? 0];
    return multiply(
      multiply(move(x, y), [cos, sin, -sin, cos, 0, 0]),
      move(-x, -y),
    );
  }
  if (name === 'skewX' && count === 1) {
    return [1, 0, tan(v[0]), 1, 0, 0];
  }
  return name === 'skewY' && count === 1 ? [1, tan(v[0]), 0, 1, 0, 0] : null;
}

function transformOf(text: string): Matrix {
  let matrix = IDENTITY;
  const rest = text.replace(
    /([a-zA-Z]+)\s*\(([^()]*)\)/g,
    (_, name: string, values: string) => {
      const step = transformStep(name, numbersOf(values));
      matrix = multiply(matrix, step ?? refuse('a transform is not valid'));
      return '';
    },
  );
  return /[^\s,]/.test(rest) ? refuse('a transform is not valid') : matrix;
}

// ------------------------------------------------------------------ paint

/** The style attribute as a map. It is stronger than the attributes. */
function styleOf(element: Element): Map<string, string> {
  const style = new Map<string, string>();
  const important = new Set<string>();
  const text = (element.getAttribute('style') ?? '').replace(
    /\/\*[^]*?(?:\*\/|$)/g,
    ' ',
  );
  for (const part of text.split(';')) {
    const colon = part.indexOf(':');
    const name = part.slice(0, Math.max(0, colon)).trim().toLowerCase();
    const value = part.slice(colon + 1).replace(/!\s*important\s*$/i, '');
    const isImportant = value.length < part.length - colon - 1;
    if (name.includes('\\')) {
      refuse('its style has an escaped name');
    }
    if (!name || !value.trim() || (important.has(name) && !isImportant)) {
      continue;
    }
    style.set(name, value.trim());
    if (isImportant) {
      important.add(name);
    }
  }
  return style;
}

function checkStyle(style: ReadonlyMap<string, string>): void {
  for (const [name, reason, plain] of REFUSED_STYLES) {
    const value = style.get(name);
    if (value && !plain.includes(value.toLowerCase())) {
      refuse(reason);
    }
  }
}

type Read = (name: string) => string | null;

function paintOf(read: Read, parent: Paint): Paint {
  const paint = {...parent};
  for (const name of INHERITED_NAMES) {
    const value = read(name)?.trim() ?? '';
    const word = value.toLowerCase();
    if (word === 'initial') {
      paint[name] = INHERITED[name];
    } else if (
      value &&
      !['inherit', 'unset'].includes(word) &&
      !(name === 'color' && word === 'currentcolor')
    ) {
      paint[name] = value;
    }
  }
  return paint;
}

/** One spelling per colour, or null for no paint. */
function colorOf(value: string, paint: Paint): string | null {
  const word = value.toLowerCase();
  if (word === 'none') {
    return null;
  }
  if (word.includes('url(')) {
    return refuse('it paints with a gradient or a pattern');
  }
  const text = word === 'currentcolor' ? paint.color : value;
  const color =
    readColor(text) ?? refuse(`the colour "${text.slice(0, 30)}" is not known`);
  if (color.alpha === 0) {
    return null;
  }
  return color.alpha === 1 ? color.hex : refuse('it has see-through paint');
}

// ----------------------------------------------------------------- shapes

const ellipsePath = (cx: number, cy: number, rx: number, ry: number): string =>
  `M${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx} ${cy + ry}` +
  `A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx} ${cy - ry}` +
  `A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}Z`;

function rectPath(read: Read, number: (name: string) => number): string {
  const [x, y] = [number('x'), number('y')];
  const [width, height] = [number('width'), number('height')];
  if (width <= 0 || height <= 0) {
    return '';
  }
  const isSet = (name: string): boolean =>
    !['', 'auto'].includes(read(name)?.trim() ?? '');
  const own = (name: string, other: string): number =>
    isSet(name) ? number(name) : isSet(other) ? number(other) : 0;
  const rx = Math.min(Math.max(0, own('rx', 'ry')), width / 2);
  const ry = Math.min(Math.max(0, own('ry', 'rx')), height / 2);
  const [right, bottom] = [x + width, y + height];
  if (!rx || !ry) {
    return `M${x} ${y}L${right} ${y}L${right} ${bottom}L${x} ${bottom}Z`;
  }
  const arc = `A${rx} ${ry} 0 0 1`;
  return (
    `M${x + rx} ${y}L${right - rx} ${y}${arc} ${right} ${y + ry}` +
    `L${right} ${bottom - ry}${arc} ${right - rx} ${bottom}` +
    `L${x + rx} ${bottom}${arc} ${x} ${bottom - ry}` +
    `L${x} ${y + ry}${arc} ${x + rx} ${y}Z`
  );
}

/** Writes path data again with absolute commands and a space between numbers. */
function plainPath(d: string): string {
  if (d.length > LIMITS.pathLength) {
    refuse('its path data is too long');
  }
  if (isNone(d.trim())) {
    return '';
  }
  let segments: ReturnType<typeof parsePath>;
  try {
    segments = parsePath(d);
  } catch {
    return refuse('its path data is not valid');
  }
  if (segments[0]?.kind !== 'M') {
    refuse('its path data is not valid');
  }
  if (segments.length > LIMITS.segments) {
    refuse('it has too many curves');
  }
  return segments
    .map(s => {
      const numbers =
        s.kind === 'Z'
          ? []
          : s.kind === 'C'
            ? [...s.c1, ...s.c2, ...s.end]
            : s.kind === 'Q'
              ? [...s.c1, ...s.end]
              : s.kind === 'A'
                ? [
                    s.arc.rx,
                    s.arc.ry,
                    s.arc.rot,
                    s.arc.large,
                    s.arc.sweep,
                    ...s.end,
                  ]
                : s.end;
      return numbers.every(Number.isFinite)
        ? s.kind + numbers.join(' ')
        : refuse('its path data is not valid');
    })
    .join('');
}

/** The outline of a shape element, or null when the element is not a shape. */
function pathOf(element: Element, read: Read): string | null {
  const number = (name: string): number => {
    const value = read(name)?.trim();
    return value ? lengthOf(value, name) : 0;
  };
  const points = (): string => {
    const numbers = numbersOf(element.getAttribute('points') ?? '');
    const pairs = Array.from(
      {length: Math.floor(numbers.length / 2)},
      (_, i) => `${numbers[2 * i]} ${numbers[2 * i + 1]}`,
    );
    return pairs.length ? `M${pairs.join('L')}` : '';
  };
  switch (element.localName) {
    case 'path':
      return read('d') ?? '';
    case 'rect':
      return rectPath(read, number);
    case 'circle': {
      const r = number('r');
      return r > 0 ? ellipsePath(number('cx'), number('cy'), r, r) : '';
    }
    case 'ellipse': {
      const [rx, ry] = [number('rx'), number('ry')];
      return rx > 0 && ry > 0
        ? ellipsePath(number('cx'), number('cy'), rx, ry)
        : '';
    }
    case 'line':
      return `M${number('x1')} ${number('y1')}L${number('x2')} ${number('y2')}`;
    case 'polyline':
      return points();
    case 'polygon': {
      const d = points();
      return d && `${d}Z`;
    }
    default:
      return null;
  }
}

/** Browsers differ for a limit under 1, which is not valid. */
function miterLimitOf(value: string): number {
  const [, number, unit] = ONE_SHARE.exec(value.trim()) ?? [];
  const limit = unit ? NaN : Number(number);
  return limit >= 1 && Number.isFinite(limit)
    ? limit
    : refuse(`${quoted('stroke-miterlimit', value)} is not known`);
}

function strokeOf(paint: Paint): Stroke | null {
  const width = lengthOf(paint['stroke-width'], 'stroke-width');
  if (width < 0) {
    refuse('its stroke width is below zero');
  }
  if (width === 0) {
    return null;
  }
  // Only a list of zeros is the same as no dashes.
  if (!/^(?:none|[0.,\s]*)$/i.test(paint['stroke-dasharray'])) {
    refuse('it has dashed strokes');
  }
  return {
    width,
    cap: wordOf(paint['stroke-linecap'], 'stroke-linecap', [
      'butt',
      'round',
      'square',
    ]),
    join: wordOf(paint['stroke-linejoin'], 'stroke-linejoin', [
      'miter',
      'round',
      'bevel',
    ]),
    miterLimit: miterLimitOf(paint['stroke-miterlimit']),
  };
}

// --------------------------------------------------------------- the file

type Box = [number, number, number, number];

function viewBoxOf(root: Element): Box {
  const text = root.getAttribute('viewBox');
  const box = text
    ? numbersOf(text)
    : [
        0,
        0,
        ...['width', 'height'].map(name => {
          const value = root.getAttribute(name);
          return value
            ? lengthOf(value, name)
            : refuse('it has no viewBox and no size');
        }),
      ];
  return box.length === 4 && box[2] > 0 && box[3] > 0
    ? (box as Box)
    : refuse('its viewBox is not valid');
}

/** Attributes with which a clip rectangle can be another one than it says. */
const CLIP_CHANGES = [
  'clip-path',
  'style',
  'display',
  'transform-origin',
  'systemLanguage',
  'requiredExtensions',
];

/**
 * Whether a clip path is one plain rectangle around the whole view box.
 * `matrix` goes from the element with the clip path to the frame, and `frame`
 * is the view box there.
 */
function clipsNothing(
  root: Element,
  reference: string,
  matrix: Matrix,
  frame: Box,
): boolean {
  const id = /^url\(\s*["']?#([^"')]+)["']?\s*\)$/.exec(reference)?.[1];
  const clip = Array.from(root.getElementsByTagName('clipPath')).find(
    element => element.id === id,
  );
  const rect = clip?.children[0];
  if (
    clip?.children.length !== 1 ||
    rect?.localName !== 'rect' ||
    (clip.getAttribute('clipPathUnits') ?? 'userSpaceOnUse') !==
      'userSpaceOnUse' ||
    // A hidden parent hides the rectangle, which then clips everything.
    rect.closest('[visibility], [style*="visibility" i]') ||
    [clip, rect].some(element =>
      CLIP_CHANGES.some(name => element.hasAttribute(name)),
    )
  ) {
    return false;
  }
  const number = (name: string): number =>
    lengthOf(rect.getAttribute(name) ?? '0', name);
  const [a, b, c, d, e, f] = [clip, rect].reduce(
    (around, element) =>
      multiply(around, transformOf(element.getAttribute('transform') ?? '')),
    matrix,
  );
  const area = a * d - b * c;
  const [x, y] = [number('x'), number('y')];
  const [width, height] = [number('width'), number('height')];
  // For the rounding of a turn and back.
  const slack = 1e-6 * Math.max(width, height);
  const isInside = (px: number, py: number): boolean => {
    const u = (d * (px - e) - c * (py - f)) / area;
    const v = (a * (py - f) - b * (px - e)) / area;
    return (
      u >= x - slack &&
      u <= x + width + slack &&
      v >= y - slack &&
      v <= y + height + slack
    );
  };
  const [left, top, right, bottom] = [
    frame[0],
    frame[1],
    frame[0] + frame[2],
    frame[1] + frame[3],
  ];
  return (
    area !== 0 &&
    !number('rx') &&
    !number('ry') &&
    isInside(left, top) &&
    isInside(right, top) &&
    isInside(right, bottom) &&
    isInside(left, bottom)
  );
}

/** Refuses what can change the drawing from anywhere in the file. */
function checkFile(file: Document): void {
  for (const node of file.childNodes) {
    if (node.nodeName === 'xml-stylesheet') {
      refuse('it has a style sheet');
    }
  }
  for (const {namespaceURI, localName, textContent} of file.querySelectorAll(
    '*',
  )) {
    if (namespaceURI !== SVG_NAMESPACE && namespaceURI !== HTML_NAMESPACE) {
      continue;
    }
    if (Object.hasOwn(REFUSED_ANYWHERE, localName)) {
      refuse(REFUSED_ANYWHERE[localName]);
    }
    if (
      localName === 'style' &&
      textContent?.replace(/\/\*[^]*?\*\//g, '').trim()
    ) {
      refuse('it has a style sheet');
    }
  }
}

/** A file can ask for a stretched or cut picture when its size has another shape. */
function checkAspect(root: Element, box: Box): void {
  const [width, height] = ['width', 'height'].map(name =>
    parseFloat(root.getAttribute(name) ?? ''),
  );
  if (
    /none|slice/.test(root.getAttribute('preserveAspectRatio') ?? '') &&
    width > 0 &&
    height > 0 &&
    Math.abs((width * box[3]) / (height * box[2]) - 1) > 0.001
  ) {
    refuse('its size has another shape than its viewBox');
  }
}

function checkReach(d: string, matrix: Matrix): void {
  for (const s of parsePath(d)) {
    const points = [s.end];
    if (s.kind === 'C') {
      points.push(s.c1, s.c2);
    } else if (s.kind === 'Q') {
      points.push(s.c1);
    } else if (s.kind === 'A') {
      points.push([s.arc.rx, s.arc.ry]);
    }
    const isFar = points.some(([x, y]) =>
      [
        matrix[0] * x + matrix[2] * y + matrix[4],
        matrix[1] * x + matrix[3] * y + matrix[5],
      ].some(v => !(Math.abs(v) <= LIMITS.reach)),
    );
    if (isFar) {
      refuse('a number is out of range');
    }
  }
}

/** Reads the painted shapes of one file, or throws `RefusedSvg`. */
export function readSvg(text: string): SvgDrawing {
  if (text.length > LIMITS.fileBytes) {
    refuse(`it is larger than ${LIMITS.fileBytes / 1024} KB`);
  }
  // An entity can grow to any size, so no parser may see one.
  if (/<!ENTITY|<!DOCTYPE[^>]*\[/i.test(text)) {
    refuse('it defines XML entities');
  }
  const file = new DOMParser().parseFromString(text, 'image/svg+xml');
  const root = file.documentElement;
  if (
    file.getElementsByTagName('parsererror').length ||
    root.localName !== 'svg'
  ) {
    refuse('it is not a valid SVG file');
  }
  if (root.namespaceURI !== SVG_NAMESPACE) {
    refuse('it has no SVG namespace');
  }
  if (file.getElementsByTagName('*').length > LIMITS.elements) {
    refuse('it has too many elements');
  }
  checkFile(file);
  const box = viewBoxOf(root);
  checkAspect(root, box);
  const scale = FRAME / Math.max(box[2], box[3]);
  const [width, height] = [box[2] * scale, box[3] * scale];
  const [left, top] = [(FRAME - width) / 2, (FRAME - height) / 2];
  const frame: Box = [left, top, width, height];
  const shapes: Shape[] = [];
  const colors = new Set<string>();
  let pathLength = 0;
  let segments = 0;

  const visit = (
    element: Element,
    parent: Paint,
    around: Matrix,
    depth: number,
  ): void => {
    const name = element.localName;
    const isRoot = element === root;
    if (
      element.namespaceURI !== SVG_NAMESPACE ||
      (!isRoot && NOT_PAINTED.has(name))
    ) {
      return;
    }
    if (depth > LIMITS.depth) {
      refuse('its groups are too deep');
    }
    if (!isRoot && Object.hasOwn(REFUSED, name)) {
      refuse(REFUSED[name]);
    }
    const style = styleOf(element);
    const read: Read = property => {
      const styled = ONLY_ATTRIBUTES.has(property)
        ? undefined
        : style.get(property);
      if (styled && GEOMETRY.has(property) && Number(styled)) {
        refuse(`the style ${quoted(property, styled)} has no unit`);
      }
      return styled ?? element.getAttribute(property);
    };
    const display = read('display')?.trim().toLowerCase() ?? '';
    const opacity = opacityOf(read('opacity') || '1');
    if (display === 'none' || opacity === 0) {
      return;
    }
    if (display === 'contents' || display.includes('(')) {
      refuse(`${quoted('display', display)} is not known`);
    }
    if (
      element.hasAttribute('systemLanguage') ||
      element.hasAttribute('requiredExtensions')
    ) {
      refuse('it shows a part only in some programs');
    }
    checkStyle(style);
    if (opacity < 1) {
      refuse('it has see-through paint');
    }
    if (!isNone(read('mask'))) {
      refuse('it has a mask');
    }
    if (!isNone(read('filter'))) {
      refuse('it has a filter');
    }
    if (
      read('transform-origin') ||
      (isRoot && element.hasAttribute('transform'))
    ) {
      refuse('it has a CSS transform');
    }
    const paint = paintOf(read, parent);
    const matrix = multiply(
      around,
      transformOf(element.getAttribute('transform') ?? ''),
    );
    const clip = read('clip-path');
    // On the root, a clip path has the units of the page and not of the view box.
    if (
      !isNone(clip) &&
      (isRoot || !clipsNothing(root, clip ?? '', matrix, frame))
    ) {
      refuse('it has a clip path');
    }
    if (isRoot || GROUPS.has(name)) {
      for (const child of element.children) {
        visit(child, paint, matrix, depth + 1);
      }
      return;
    }
    const outline = pathOf(element, read);
    if (outline === null) {
      refuse(`it has a <${name.slice(0, 30)}> element`);
    }
    for (const child of element.children) {
      visit(child, paint, matrix, depth + 1);
    }
    if (
      wordOf(paint.visibility, 'visibility', [
        'visible',
        'hidden',
        'collapse',
      ]) !== 'visible'
    ) {
      return;
    }
    const d = plainPath(outline);
    const fillColor = colorOf(paint.fill, paint);
    const strokeColor = colorOf(paint.stroke, paint);
    const visible = (color: string | null, opacity: string): boolean => {
      const alpha = opacityOf(opacity);
      if (!d || !color || alpha === 0) {
        return false;
      }
      if (alpha < 1) {
        refuse('it has see-through paint');
      }
      return true;
    };
    const hasFill = visible(fillColor, paint['fill-opacity']);
    const stroke = visible(strokeColor, paint['stroke-opacity'])
      ? strokeOf(paint)
      : null;
    if (!hasFill && !stroke) {
      return;
    }
    if (
      (['marker-start', 'marker-mid', 'marker-end'] as const).some(
        marker => !isNone(paint[marker]),
      )
    ) {
      refuse('it has line markers');
    }
    if (stroke && !isNone(read('vector-effect'))) {
      refuse('its strokes do not scale');
    }
    pathLength += d.length;
    if (pathLength > LIMITS.pathLength) {
      refuse('its path data is too long');
    }
    segments += d.match(/[A-Z]/g)?.length ?? 0;
    if (segments > LIMITS.segments) {
      refuse('it has too many curves');
    }
    checkReach(d, matrix);
    if (
      stroke &&
      stroke.width * Math.hypot(...matrix.slice(0, 4)) > FRAME * 4
    ) {
      refuse('a number is out of range');
    }
    for (const color of [hasFill && fillColor, stroke && strokeColor]) {
      if (color) {
        colors.add(color);
      }
    }
    if (colors.size > 1) {
      refuse('it has more than one colour');
    }
    shapes.push({
      d,
      matrix,
      fill: !hasFill
        ? null
        : wordOf<'nonzero' | 'evenodd'>(paint['fill-rule'], 'fill-rule', [
            'nonzero',
            'evenodd',
          ]),
      stroke,
    });
  };

  visit(
    root,
    INHERITED,
    [scale, 0, 0, scale, left - box[0] * scale, top - box[1] * scale],
    0,
  );
  return shapes.length ? {frame, shapes} : refuse('it paints nothing');
}
