// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The scene as the platform's vector view takes it (`VectorScene`, wire versions 1 and 2): path data parsed once per
 * string into absolute commands, colors normalised to `#RRGGBBAA`, box-unit gradients given the curve's tight `bbox`,
 * non-finite numbers refused, defaults left out.
 */
import {processColor} from 'react-native';
import {VECTOR_MAX_NESTING} from '../../../platform/src/vector/types';
import type {
  VectorScene,
  VectorSceneNode,
  VectorScenePaint,
  VectorSceneShape,
} from '../../../platform/src/index';
import type {
  VectorAlign,
  VectorColor,
  VectorNode,
  VectorPaint,
  VectorSceneInput,
  VectorShape,
} from '../scene';
import {parsePath, type PathCommands, tightBounds, transformPath} from './path';

/** Parsed paths by their data, kept up to CACHE_CHARS characters of path data (charts redraw the same paths often). */
const pathCache = new Map<string, PathCommands>();
const CACHE_CHARS = 2_000_000;
let cachedChars = 0;

/** Parses path data once per distinct string (least recently used out first, by the size of what is kept). */
export function compactPath(d: string): PathCommands {
  const hit = pathCache.get(d);
  if (hit) {
    pathCache.delete(d);
    pathCache.set(d, hit);
    return hit;
  }
  const p = parsePath(d);
  pathCache.set(d, p);
  cachedChars += d.length;
  while (cachedChars > CACHE_CHARS && pathCache.size > 1) {
    const oldest = pathCache.keys().next().value as string;
    pathCache.delete(oldest);
    cachedChars -= oldest.length;
  }
  return p;
}

const hex2 = (n: number) => n.toString(16).padStart(2, '0');

/**
 * A color as `#RRGGBBAA`, or null (it draws nothing; a development warning names it). The wire takes hex colors only:
 * PlatformColor and DynamicColorIOS values have no hex form here.
 */
export function wireColor(color: VectorColor): string | null {
  const v = processColor(color) as unknown;
  if (typeof v !== 'number') {
    // Jest and the web: processColor may return the string itself; accept #rgb/#rrggbb/#rrggbbaa.
    const m = /^#([0-9a-f]{3,8})$/i.exec(String(color).trim());
    if (!m) {
      return null;
    }
    const h = m[1]!;
    if (h.length === 3) {
      return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}ff`.toLowerCase();
    }
    if (h.length === 6) {
      return `#${h}ff`.toLowerCase();
    }
    if (h.length === 8) {
      return `#${h}`.toLowerCase();
    }
    return null;
  }
  // processColor gives 0xAARRGGBB (unsigned on iOS, possibly signed on Android).
  const argb = v < 0 ? v + 0x100000000 : v;
  const a = Math.floor(argb / 0x1000000) % 256;
  const r = Math.floor(argb / 0x10000) % 256;
  const g = Math.floor(argb / 0x100) % 256;
  const b = argb % 256;
  return `#${hex2(r)}${hex2(g)}${hex2(b)}${hex2(a)}`;
}

const warned = new Set<string>();
function warnOnce(message: string): void {
  if (!__DEV__ || warned.has(message)) {
    return;
  }
  warned.add(message);
  console.warn(`Vector: ${message}`);
}

/** A color for the wire, with a development warning when it has no hex form (it would vanish). */
function color(c: VectorColor): string | null {
  const w = wireColor(c);
  if (w === null) {
    warnOnce(
      `the color ${String(c)} has no #RRGGBBAA form; the paint is not drawn (hex colors only)`,
    );
  }
  return w;
}

const finite = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);
const allFinite = (a: readonly number[]): boolean => a.every(finite);

/** Not drawable (no paint), or the paint; null: a non-finite number, so the shape is dropped. */
function wirePaint(
  p: VectorPaint | null | undefined,
  path: PathCommands,
): VectorScenePaint | undefined | null {
  if (p == null) {
    return undefined;
  }
  if (typeof p === 'string') {
    return color(p) ?? undefined;
  }
  const coords =
    p.type === 'linear' ? [p.x1, p.y1, p.x2, p.y2] : [p.cx, p.cy, p.r];
  if (!allFinite(coords)) {
    return null;
  }
  const stops = [...p.stops]
    .filter(s => finite(s.offset))
    .sort((a, b) => a.offset - b.offset)
    .flatMap(s => {
      const c = color(s.color);
      return c ? [{offset: Math.min(1, Math.max(0, s.offset)), color: c}] : [];
    });
  if (stops.length === 0) {
    return undefined;
  }
  const units = p.units === 'user' ? 'user' : 'box';
  const extra: {bbox?: readonly [number, number, number, number]} = {};
  if (units === 'box') {
    // The curve's own extent, so every renderer maps the same box; a box with no width or height paints nothing (SVG).
    const bbox = tightBounds(path);
    if (!(bbox[2] > 0 && bbox[3] > 0)) {
      return undefined;
    }
    extra.bbox = bbox;
  }
  return p.type === 'linear'
    ? {
        type: 'linear',
        x1: p.x1,
        y1: p.y1,
        x2: p.x2,
        y2: p.y2,
        units,
        ...extra,
        stops,
      }
    : {type: 'radial', cx: p.cx, cy: p.cy, r: p.r, units, ...extra, stops};
}

const ALIGN: Record<VectorAlign, number> = {start: 0, center: 0.5, end: 1};

function parsed(d: string): PathCommands | null {
  try {
    const p = compactPath(d);
    if (p.length === 0) {
      return null;
    }
    if (!allFinite(p)) {
      warnOnce(
        `path data with a number too large to draw is skipped (${d.slice(0, 40)}…)`,
      );
      return null;
    }
    return p;
  } catch (error) {
    warnOnce((error as Error).message);
    return null;
  }
}

type Six = readonly [number, number, number, number, number, number];

/** The shape's transform, if any; null: not finite (the shape is dropped). */
function transformOf(t: Six | undefined): Six | undefined | null {
  if (t === undefined) {
    return undefined;
  }
  return t.length === 6 && allFinite(t) ? t : null;
}

function encodeShape(s: VectorShape): VectorSceneShape | null {
  const path = parsed(s.d);
  if (!path) {
    return null;
  }
  const transform = transformOf(s.transform);
  if (transform === null) {
    warnOnce('a shape with a non-finite transform is skipped');
    return null;
  }
  // Box-unit gradients map to the box of the path as drawn (after its transform).
  const placed = transform ? transformPath(path, transform) : path;
  const fill = wirePaint(s.fill, placed);
  const stroke = wirePaint(s.stroke, placed);
  if (fill === null || stroke === null) {
    warnOnce('a shape with a non-finite gradient coordinate is skipped');
    return null;
  }
  if (fill === undefined && stroke === undefined) {
    return null;
  }
  const w: {-readonly [K in keyof VectorSceneShape]: VectorSceneShape[K]} = {
    path,
  };
  if (fill !== undefined) {
    w.fill = fill;
  }
  if (s.fillRule === 'evenodd') {
    w.fillRule = 'evenodd';
  }
  if (stroke !== undefined) {
    w.stroke = stroke;
    if (finite(s.strokeWidth) && s.strokeWidth !== 1) {
      w.strokeWidth = Math.max(0, s.strokeWidth);
    }
    if (s.strokeCap && s.strokeCap !== 'butt') {
      w.strokeCap = s.strokeCap;
    }
    if (s.strokeJoin && s.strokeJoin !== 'miter') {
      w.strokeJoin = s.strokeJoin;
    }
    if (finite(s.strokeMiterLimit) && s.strokeMiterLimit !== 4) {
      w.strokeMiterLimit = s.strokeMiterLimit;
    }
    if (s.dash && s.dash.length > 0) {
      if (!allFinite(s.dash)) {
        warnOnce('a shape with a non-finite dash length is skipped');
        return null;
      }
      if (s.dash.some(v => v > 0)) {
        w.dash = s.dash.map(v => Math.max(0, v));
      }
    }
    if (finite(s.dashOffset) && s.dashOffset !== 0) {
      w.dashOffset = s.dashOffset;
    }
    if (s.nonScalingStroke) {
      w.nonScalingStroke = true;
    }
  }
  if (finite(s.opacity) && s.opacity < 1) {
    w.opacity = Math.max(0, s.opacity);
  }
  if (transform) {
    w.transform = transform;
  }
  return w;
}

type WireGroup = Extract<VectorSceneNode, {type: 'group'}>;

/** The deepest JSON nesting of a paint at `level` (the node object's): a gradient's object, stops array and stop objects. */
const paintDepth = (p: VectorScenePaint | undefined, level: number): number =>
  p === undefined || typeof p === 'string' ? level : level + 3;

/** The deepest JSON nesting of a shape whose object is at `level` (its arrays one deeper, a gradient's stops three). */
function shapeDepth(w: VectorSceneShape, level: number): number {
  return Math.max(
    level + 1,
    paintDepth(w.fill, level),
    paintDepth(w.stroke, level),
  );
}

/**
 * Nodes for a renderer that reads `version` (1: groups flattened, their clip, mask, opacity and transform dropped).
 * `level` is the JSON nesting of the array holding them; `used.depth` gets the deepest nesting written, measured as the
 * readers count it (every array and object), so the ceiling check matches theirs.
 */
function encodeNodes(
  nodes: readonly VectorNode[],
  version: 1 | 2,
  used: {groups: boolean; depth: number},
  level: number,
): VectorSceneNode[] {
  const out: VectorSceneNode[] = [];
  const node = level + 1;
  for (const n of nodes) {
    if ('kind' in n && n.kind === 'group') {
      if (version === 1) {
        out.push(...encodeNodes(n.children, version, used, level));
        continue;
      }
      const transform = transformOf(n.transform);
      if (transform === null) {
        warnOnce('a group with a non-finite transform is skipped');
        continue;
      }
      // children: [ … ] one level inside the group object; mask: { children: [ … ] } two.
      const children = encodeNodes(n.children, version, used, node + 1);
      if (children.length === 0) {
        continue;
      }
      used.groups = true;
      const g: {-readonly [K in keyof WireGroup]: WireGroup[K]} = {
        type: 'group',
        children,
      };
      used.depth = Math.max(used.depth, node + 1);
      if (n.clip) {
        const path = parsed(n.clip.d);
        // A clip whose path does not parse hides the group, as an empty clip would.
        if (!path) {
          continue;
        }
        g.clip =
          n.clip.fillRule === 'evenodd' ? {path, fillRule: 'evenodd'} : {path};
        used.depth = Math.max(used.depth, node + 2);
      }
      if (n.mask) {
        const mask = encodeNodes(n.mask.children, version, used, node + 2);
        if (mask.length === 0) {
          continue;
        }
        g.mask =
          n.mask.mode === 'luminance'
            ? {children: mask, mode: 'luminance'}
            : {children: mask};
        used.depth = Math.max(used.depth, node + 2);
      }
      if (finite(n.opacity) && n.opacity < 1) {
        g.opacity = Math.max(0, n.opacity);
      }
      if (transform) {
        g.transform = transform;
      }
      out.push(g);
    } else {
      const shape = encodeShape(n as VectorShape);
      if (shape) {
        used.depth = Math.max(used.depth, shapeDepth(shape, node));
        out.push(shape);
      }
    }
  }
  return out;
}

/**
 * The scene's wire form for a renderer reading up to `maxVersion` (the binary's, AstryxVectorInfo). Version 2 only when
 * a group is used; for a version-1 renderer groups are flattened. Non-finite numbers never reach the wire: a shape or
 * group with one is dropped (a development warning), so the JSON has no nulls.
 */
export function encodeScene(
  scene: VectorSceneInput,
  maxVersion: number = 2,
  depth?: {value: number},
): VectorScene {
  // The root object is level 1 and its `shapes` array level 2.
  const used = {groups: false, depth: 2};
  const shapes = encodeNodes(scene.shapes, maxVersion >= 2 ? 2 : 1, used, 2);
  if (used.depth > VECTOR_MAX_NESTING) {
    warnOnce(
      `the scene's JSON nests ${used.depth} levels; the platform reads at most ${VECTOR_MAX_NESTING} (it is reported as too deep and not drawn)`,
    );
  }
  if (depth) {
    depth.value = used.depth;
  }
  const box =
    scene.viewBox && scene.viewBox.length === 4 && allFinite(scene.viewBox)
      ? scene.viewBox
      : null;
  if (scene.viewBox && !box) {
    warnOnce('a viewBox with a non-finite number is ignored');
  }
  return {
    version: used.groups ? 2 : 1,
    viewBox: box,
    fit: scene.fit ?? 'meet',
    alignX: ALIGN[scene.alignX ?? 'center'],
    alignY: ALIGN[scene.alignY ?? 'center'],
    shapes,
  };
}
