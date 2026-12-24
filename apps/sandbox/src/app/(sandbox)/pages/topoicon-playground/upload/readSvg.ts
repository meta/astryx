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
]);
const REFUSED: Readonly<Record<string, string>> = {
  text: 'it has text, which needs a font',
  image: 'it has a bitmap image',
  use: 'it repeats a shape with <use>',
  style: 'it has a style sheet',
  script: 'it has a script',
  foreignObject: 'it has embedded HTML',
  svg: 'it has an SVG inside the SVG',
  switch: 'it has a <switch>',
  animate: 'it is animated',
  animateTransform: 'it is animated',
  animateMotion: 'it is animated',
  set: 'it is animated',
};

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

function refuse(reason: string): never {
  throw new RefusedSvg(reason);
}

const isNone = (value: string | null | undefined): boolean =>
  !value || value === 'none';

// ----------------------------------------------------------------- values

function lengthOf(value: string, name: string): number {
  const length = ONE_LENGTH.test(value.trim()) ? parseFloat(value) : NaN;
  return Number.isFinite(length)
    ? length
    : refuse(`${name}="${value.slice(0, 20)}" is not a plain number`);
}

function numbersOf(text: string): number[] {
  const numbers = (text.match(NUMBER) ?? []).map(Number);
  return numbers.every(Number.isFinite)
    ? numbers
    : refuse('a number is out of range');
}

function opacityOf(value: string): number {
  const opacity = value.trim().endsWith('%')
    ? parseFloat(value) / 100
    : Number(value);
  return Number.isFinite(opacity)
    ? Math.min(1, Math.max(0, opacity))
    : refuse('an opacity is not a number');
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
  for (const part of (element.getAttribute('style') ?? '').split(';')) {
    const colon = part.indexOf(':');
    if (colon > 0) {
      const value = part.slice(colon + 1).replace(/!\s*important/i, '');
      style.set(part.slice(0, colon).trim().toLowerCase(), value.trim());
    }
  }
  return style;
}

type Read = (name: string) => string | null;

function paintOf(read: Read, parent: Paint): Paint {
  const paint = {...parent};
  for (const name of INHERITED_NAMES) {
    const value = read(name)?.trim();
    if (value && value !== 'inherit') {
      paint[name] = value;
    }
  }
  return paint;
}

const NAMED_COLORS: Readonly<Record<string, string>> = {
  black: '#000000',
  white: '#ffffff',
};

/** One spelling per colour, or null for no paint. */
function colorOf(value: string, paint: Paint): string | null {
  const color = value.toLowerCase();
  if (color === 'currentcolor') {
    return paint.color.toLowerCase() === 'currentcolor'
      ? NAMED_COLORS.black
      : colorOf(paint.color, paint);
  }
  if (color === 'none' || color === 'transparent') {
    return null;
  }
  if (color.includes('url(')) {
    return refuse('it paints with a gradient or a pattern');
  }
  if (/^#[0-9a-f]{3,4}$/.test(color)) {
    return colorOf(color.replace(/[0-9a-f]/g, '$&$&'), paint);
  }
  if (/^#[0-9a-f]{8}$/.test(color)) {
    const alpha = color.slice(7);
    if (alpha === '00') {
      return null;
    }
    return alpha === 'ff'
      ? color.slice(0, 7)
      : refuse('it has see-through paint');
  }
  const rgb = /^rgb\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*\)$/.exec(color);
  if (rgb) {
    const hex = rgb.slice(1).map(v => (+v).toString(16).padStart(2, '0'));
    return `#${hex.join('')}`;
  }
  return NAMED_COLORS[color] ?? color;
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

function strokeOf(paint: Paint): Stroke | null {
  const width = lengthOf(paint['stroke-width'], 'stroke-width');
  if (width <= 0) {
    return null;
  }
  const dashes = paint['stroke-dasharray'];
  if (!isNone(dashes) && numbersOf(dashes).some(v => v > 0)) {
    refuse('it has dashed strokes');
  }
  const cap = paint['stroke-linecap'];
  const join = paint['stroke-linejoin'];
  return {
    width,
    cap: cap === 'round' || cap === 'square' ? cap : 'butt',
    join: join === 'round' || join === 'bevel' ? join : 'miter',
    miterLimit: Math.max(1, lengthOf(paint['stroke-miterlimit'], 'miterlimit')),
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

/** Whether a clip path is one plain rectangle around the whole view box. */
function clipsNothing(root: Element, reference: string, box: Box): boolean {
  const id = /^url\(\s*["']?#([^"')]+)["']?\s*\)$/.exec(reference)?.[1];
  const clip = Array.from(root.getElementsByTagName('clipPath')).find(
    element => element.id === id,
  );
  const rect = clip?.children[0];
  if (
    clip?.children.length !== 1 ||
    rect?.localName !== 'rect' ||
    clip.hasAttribute('clipPathUnits') ||
    [clip, rect].some(
      element =>
        element.hasAttribute('clip-path') || element.hasAttribute('style'),
    )
  ) {
    return false;
  }
  const number = (name: string): number =>
    lengthOf(rect.getAttribute(name) ?? '0', name);
  const matrix = multiply(
    transformOf(clip.getAttribute('transform') ?? ''),
    transformOf(rect.getAttribute('transform') ?? ''),
  );
  const x = number('x') + matrix[4];
  const y = number('y') + matrix[5];
  return (
    matrix.slice(0, 4).every((v, i) => v === IDENTITY[i]) &&
    !number('rx') &&
    !number('ry') &&
    x <= box[0] &&
    y <= box[1] &&
    x + number('width') >= box[0] + box[2] &&
    y + number('height') >= box[1] + box[3]
  );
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
  const box = viewBoxOf(root);
  const scale = FRAME / Math.max(box[2], box[3]);
  const [width, height] = [box[2] * scale, box[3] * scale];
  const [left, top] = [(FRAME - width) / 2, (FRAME - height) / 2];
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
    const read: Read = property =>
      style.get(property) ?? element.getAttribute(property);
    if (read('display') === 'none' || opacityOf(read('opacity') ?? '1') === 0) {
      return;
    }
    if (opacityOf(read('opacity') ?? '1') < 1) {
      refuse('it has see-through paint');
    }
    if (!isNone(read('mask'))) {
      refuse('it has a mask');
    }
    if (!isNone(read('filter'))) {
      refuse('it has a filter');
    }
    const clip = read('clip-path');
    if (!isNone(clip) && !clipsNothing(root, clip ?? '', box)) {
      refuse('it has a clip path');
    }
    if (
      style.has('transform') ||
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
    if (paint.visibility !== 'visible') {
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
        : paint['fill-rule'] === 'evenodd'
          ? 'evenodd'
          : 'nonzero',
      stroke,
    });
  };

  visit(
    root,
    INHERITED,
    [scale, 0, 0, scale, left - box[0] * scale, top - box[1] * scale],
    0,
  );
  return shapes.length
    ? {frame: [left, top, width, height], shapes}
    : refuse('it paints nothing');
}
