// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Maps geometry, pure (no React): the world in dp from tokens, the camera (pan, pinch, focus, fit), and routing on the
 * street grid (a turn-penalised shortest path, an alternative, and its turn-by-turn steps).
 *
 * World coordinates: dp at zoom 1, origin at the north-west corner. Street line k (vertical) spans x ∈ [k·pitch,
 * k·pitch + street]; block (i, j) spans x ∈ [i·pitch + street, (i + 1)·pitch]. The camera is the world point at the
 * centre of the viewport plus a zoom; the canvas is drawn with translate + scale about its top-left corner.
 */
import {
  BRIDGES,
  COLS,
  HORIZONTAL_STREETS,
  PARKS,
  RIVER_ROW,
  ROWS,
  USER_NODE,
  VERTICAL_STREETS,
  WIDE_AVENUES,
} from './data';
import type {Place} from './data';

export interface MapMetrics {
  /** A block's side. */
  readonly block: number;
  /** A street's width. */
  readonly street: number;
  /** block + street. */
  readonly pitch: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

export function worldSize(m: MapMetrics): Size {
  return {width: COLS * m.pitch + m.street, height: ROWS * m.pitch + m.street};
}

/** The centre of intersection (k, l). */
export function nodePoint(k: number, l: number, m: MapMetrics): Point {
  return {x: k * m.pitch + m.street / 2, y: l * m.pitch + m.street / 2};
}

export function blockRect(i: number, j: number, m: MapMetrics): Rect {
  return {
    x: i * m.pitch + m.street,
    y: j * m.pitch + m.street,
    width: m.block,
    height: m.block,
  };
}

/** A rect spanning blocks [i0…i1] × [j0…j1], over the streets between them. */
export function blocksRect(
  cols: readonly [number, number],
  rows: readonly [number, number],
  m: MapMetrics,
): Rect {
  const a = blockRect(cols[0], rows[0], m);
  const b = blockRect(cols[1], rows[1], m);
  return {
    x: a.x,
    y: a.y,
    width: b.x + b.width - a.x,
    height: b.y + b.height - a.y,
  };
}

/** Where a place's pin stands: on its block, a quarter in from the street west of it, halfway down. */
export function placePoint(place: Place, m: MapMetrics): Point {
  const r = blockRect(place.block[0], place.block[1], m);
  return {x: r.x + r.width * 0.25, y: r.y + r.height / 2};
}

export const userPoint = (m: MapMetrics): Point =>
  nodePoint(USER_NODE[0], USER_NODE[1], m);

/** What the selected pin draws on screen, in dp about its anchor (the pin's tip): its marker and the name under it. */
export interface SelectedPinFootprint {
  /** The selected marker (head and tail): x ∈ [-width/2, width/2], y ∈ [-height, 0]. */
  readonly marker: Size;
  /** The name: centred under the tip, x ∈ [-width/2, width/2], y ∈ [top, top + height]. */
  readonly label: Size & {readonly top: number};
}

/**
 * The other pins the selected pin's marker or name would cover on screen at `zoom`, which the map leaves out while the
 * selection stands, as Apple Maps clears colliding places around a selected one so its name reads whole and nothing is
 * drawn through it. Pins keep their screen size at every zoom (counter-scaled), so only the distance between tips
 * scales. `pin` is an unselected marker (x ∈ [-width/2, width/2], y ∈ [-height, 0] about its tip); `gap` is the clear
 * space kept around the selection.
 */
export function pinsCoveredBySelection(
  selected: Point,
  others: ReadonlyArray<{readonly id: string; readonly at: Point}>,
  zoom: number,
  footprint: SelectedPinFootprint,
  pin: Size,
  gap: number,
): Set<string> {
  const boxes: Rect[] = [
    {
      x: -footprint.marker.width / 2,
      y: -footprint.marker.height,
      width: footprint.marker.width,
      height: footprint.marker.height,
    },
    {
      x: -footprint.label.width / 2,
      y: footprint.label.top,
      width: footprint.label.width,
      height: footprint.label.height,
    },
  ];
  const covered = new Set<string>();
  for (const other of others) {
    const dx = (other.at.x - selected.x) * zoom;
    const dy = (other.at.y - selected.y) * zoom;
    const r: Rect = {
      x: dx - pin.width / 2 - gap,
      y: dy - pin.height - gap,
      width: pin.width + gap * 2,
      height: pin.height + gap * 2,
    };
    if (
      boxes.some(
        b =>
          r.x < b.x + b.width &&
          b.x < r.x + r.width &&
          r.y < b.y + b.height &&
          b.y < r.y + r.height,
      )
    ) {
      covered.add(other.id);
    }
  }
  return covered;
}

/**
 * The same place on the map drawn with other metrics (a theme switch changes the block and street sizes): a point is
 * kept at its position in the street grid, so a camera centred on a pin stays on it (QA-6).
 */
export function rescalePoint(
  p: Point,
  from: MapMetrics,
  to: MapMetrics,
): Point {
  const along = (v: number) =>
    ((v - from.street / 2) / from.pitch) * to.pitch + to.street / 2;
  return {x: along(p.x), y: along(p.y)};
}

// ——— Camera ————————————————————————————————————————————————————————————————————————————

export interface Camera {
  /** The world point at the viewport's centre. */
  readonly cx: number;
  readonly cy: number;
  readonly zoom: number;
}

/**
 * The least zoom. Low enough that the results of any search fit above the half sheet on a phone (Apple Maps zooms out as
 * far as its results need): the widest category spans the whole city, which needs ~0.2 at the half stop on iPhone 17 Pro
 * and Pixel 7 (it was 0.4, so a fit stopped short and pins fell off).
 */
export const ZOOM_MIN = 0.15;
export const ZOOM_MAX = 2.6;

export interface CanvasTransform {
  readonly tx: number;
  readonly ty: number;
  readonly scale: number;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** The canvas transform (translate, then scale about the canvas's top-left) that shows `camera` in `viewport`. */
export function cameraTransform(
  camera: Camera,
  viewport: Size,
): CanvasTransform {
  return {
    tx: viewport.width / 2 - camera.cx * camera.zoom,
    ty: viewport.height / 2 - camera.cy * camera.zoom,
    scale: camera.zoom,
  };
}

/** The world point under a viewport point. */
export function worldAt(screen: Point, camera: Camera, viewport: Size): Point {
  const t = cameraTransform(camera, viewport);
  return {x: (screen.x - t.tx) / t.scale, y: (screen.y - t.ty) / t.scale};
}

/** Past the world's edge the centre may go this share of the world (so an edge place can sit above the sheet). */
const EDGE_ALLOWANCE = 0.25;

/**
 * How far past the world's edge the centre may go on one axis: a share of the world, and given the viewport, at least
 * half the viewport at that zoom (the world's edge at the viewport's edge), so a fit framed into an area off the
 * viewport's centre (above the sheet) at a low zoom keeps its centre (54552 review: an edge cluster on a small or
 * landscape viewport was pulled back under the sheet).
 */
const edgeAllowance = (size: number, view: number | undefined, zoom: number) =>
  Math.max(size * EDGE_ALLOWANCE, view === undefined ? 0 : view / 2 / zoom);

/** Zoom held in range and the centre held near the world (a little past its edge is allowed, never far off it). */
export function clampCamera(
  camera: Camera,
  world: Size,
  viewport?: Size,
): Camera {
  const zoom = clamp(camera.zoom, ZOOM_MIN, ZOOM_MAX);
  const ex = edgeAllowance(world.width, viewport?.width, zoom);
  const ey = edgeAllowance(world.height, viewport?.height, zoom);
  return {
    cx: clamp(camera.cx, -ex, world.width + ex),
    cy: clamp(camera.cy, -ey, world.height + ey),
    zoom,
  };
}

/**
 * Plain city blocks drawn past the world's edge on every side, so the map runs on past its named streets: Apple Maps
 * never shows an edge of the world, and a camera at the edge (results framed above the sheet, then the sheet lowered)
 * showed empty land past the last street.
 */
export const MARGIN_BLOCKS = 8;

/**
 * The drawn map in world coordinates: the world plus at least MARGIN_BLOCKS of plain blocks on every side. Given the
 * viewport, the margin on each axis is wide enough that at the least zoom, wherever the centre may go (clampCamera), the
 * viewport shows only drawn map, so coverCamera never has to move a camera the app chose (a fit at a low zoom was pushed
 * off its results: 54552). Whole blocks, so the street grid runs on evenly.
 */
export function drawnExtent(world: Size, m: MapMetrics, viewport?: Size): Rect {
  const blocks = (view: number, size: number) =>
    Math.max(
      MARGIN_BLOCKS,
      viewport
        ? Math.ceil(
            (view / 2 / ZOOM_MIN + edgeAllowance(size, view, ZOOM_MIN)) /
              m.pitch,
          )
        : 0,
    );
  const mx = blocks(viewport?.width ?? 0, world.width) * m.pitch;
  const my = blocks(viewport?.height ?? 0, world.height) * m.pitch;
  return {
    x: -mx,
    y: -my,
    width: world.width + mx * 2,
    height: world.height + my * 2,
  };
}

/**
 * The camera moved the least so the whole viewport shows drawn map: the zoom raised until the drawn map spans the
 * viewport, then the centre held so no side of the viewport runs past it. The same camera object comes back when it
 * already covers.
 */
export function coverCamera(
  camera: Camera,
  viewport: Size,
  extent: Rect,
): Camera {
  const zoom = Math.max(
    camera.zoom,
    viewport.width / extent.width,
    viewport.height / extent.height,
  );
  const hold = (centre: number, start: number, size: number, view: number) =>
    clamp(centre, start + view / 2 / zoom, start + size - view / 2 / zoom);
  const cx = hold(camera.cx, extent.x, extent.width, viewport.width);
  const cy = hold(camera.cy, extent.y, extent.height, viewport.height);
  return cx === camera.cx && cy === camera.cy && zoom === camera.zoom
    ? camera
    : {cx, cy, zoom};
}

/**
 * One- or two-finger manipulation from a starting camera: the world point under the starting focal point (one finger:
 * the finger; two: their midpoint) stays under the current focal point, and the zoom scales by `scale` (two fingers'
 * distance now / at the start; 1 for one finger).
 */
export function manipulateCamera(
  start: Camera,
  focalStart: Point,
  focalNow: Point,
  scale: number,
  viewport: Size,
  world: Size,
): Camera {
  const anchor = worldAt(focalStart, start, viewport);
  const zoom = clamp(start.zoom * scale, ZOOM_MIN, ZOOM_MAX);
  // Solve for the centre that puts `anchor` at `focalNow` at the new zoom.
  const cx = anchor.x - (focalNow.x - viewport.width / 2) / zoom;
  const cy = anchor.y - (focalNow.y - viewport.height / 2) / zoom;
  return clampCamera({cx, cy, zoom}, world);
}

/** The part of the viewport the map is seen in: below the top chrome, above the sheet. */
export interface VisibleBand {
  readonly top: number;
  readonly bottom: number;
}

/** A camera that puts `point` at the middle of the visible band at `zoom` (default: keep the current zoom). */
export function focusCamera(
  point: Point,
  viewport: Size,
  band: VisibleBand,
  world: Size,
  zoom: number,
): Camera {
  const z = clamp(zoom, ZOOM_MIN, ZOOM_MAX);
  const targetY = (band.top + band.bottom) / 2;
  return clampCamera(
    {cx: point.x, cy: point.y - (targetY - viewport.height / 2) / z, zoom: z},
    world,
  );
}

/**
 * The least pan that brings a screen rectangle (a selected pin with its name) fully inside the viewport's sides (less
 * `margin`) and the visible band, as Apple Maps pans the map when a place at the screen edge is selected (iOS 26.2: a
 * right-edge place moves in and its name shows whole, centred under the pin; a place that already fits does not move).
 * The same camera object comes back when nothing needs to move. Wider or taller than the room: its start edge wins.
 *
 * `obstacles` are screen rects floating over the map that the rectangle must also keep `margin` clear of (a host's
 * floating control resting at the trailing edge just above the sheet, inside the band's lower corner). Past one, the
 * rectangle moves on whichever axis clears it with the shorter pan while staying inside the sides and the band; if
 * neither axis can, it stays put. Limit: the world clamp (never past the drawn map) can undo the shift for a place at
 * the map's own edge, as it can the edge reveal itself.
 */
export function revealCamera(
  camera: Camera,
  rect: Rect,
  viewport: Size,
  band: VisibleBand,
  margin: number,
  world: Size,
  obstacles: readonly Rect[] = [],
): Camera {
  const overflow = (start: number, size: number, min: number, max: number) =>
    start < min || size > max - min
      ? start - min
      : start + size > max
        ? start + size - max
        : 0;
  let dx = overflow(rect.x, rect.width, margin, viewport.width - margin);
  let dy = overflow(rect.y, rect.height, band.top, band.bottom);
  for (const o of obstacles) {
    const r = {x: rect.x - dx, y: rect.y - dy};
    const overlaps =
      r.x < o.x + o.width + margin &&
      r.x + rect.width > o.x - margin &&
      r.y < o.y + o.height + margin &&
      r.y + rect.height > o.y - margin;
    if (!overlaps) {
      continue;
    }
    // Shifts that put the rectangle past the obstacle's nearer side on each axis (positive moves the content toward -x/-y).
    const toLeft = r.x + rect.width - (o.x - margin);
    const toRight = r.x - (o.x + o.width + margin);
    const toUp = r.y + rect.height - (o.y - margin);
    const toDown = r.y - (o.y + o.height + margin);
    const candidates: {x: number; y: number}[] = [];
    for (const sx of [toLeft, toRight]) {
      if (
        r.x - sx >= margin &&
        r.x - sx + rect.width <= viewport.width - margin
      ) {
        candidates.push({x: sx, y: 0});
      }
    }
    for (const sy of [toUp, toDown]) {
      if (r.y - sy >= band.top && r.y - sy + rect.height <= band.bottom) {
        candidates.push({x: 0, y: sy});
      }
    }
    if (candidates.length === 0) {
      continue;
    }
    const best = candidates.reduce((a, b) =>
      Math.abs(b.x) + Math.abs(b.y) < Math.abs(a.x) + Math.abs(a.y) ? b : a,
    );
    dx += best.x;
    dy += best.y;
  }
  if (dx === 0 && dy === 0) {
    return camera;
  }
  return clampCamera(
    {
      ...camera,
      cx: camera.cx + dx / camera.zoom,
      cy: camera.cy + dy / camera.zoom,
    },
    world,
  );
}

/** A camera that fits every point inside the visible band with `padding` on each side (at most `maxZoom`). */
export function fitCamera(
  points: readonly Point[],
  viewport: Size,
  band: VisibleBand,
  world: Size,
  padding: number,
  maxZoom: number = 1.6,
): Camera {
  if (points.length === 0) {
    return clampCamera(
      {cx: world.width / 2, cy: world.height / 2, zoom: 1},
      world,
    );
  }
  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const bandHeight = Math.max(1, band.bottom - band.top - padding * 2);
  const bandWidth = Math.max(1, viewport.width - padding * 2);
  const zoom = clamp(
    Math.min(
      bandWidth / Math.max(1, maxX - minX),
      bandHeight / Math.max(1, maxY - minY),
      maxZoom,
    ),
    ZOOM_MIN,
    ZOOM_MAX,
  );
  return focusCamera(
    {x: (minX + maxX) / 2, y: (minY + maxY) / 2},
    viewport,
    band,
    world,
    zoom,
  );
}

/** What a place's pin draws on screen about its tip, in dp (pins keep their screen size at every zoom). */
export interface PinExtent {
  readonly left: number;
  readonly right: number;
  /** The marker above the tip. */
  readonly above: number;
  /** The name under the tip. */
  readonly below: number;
}

/**
 * A camera that shows every place's pin and name inside one of `areas` (screen rects the map is seen in, margins already
 * taken off: below the status bar and the floating controls, above the sheet at its current stop), as Apple Maps frames
 * search results: the zoom is the largest at which every pin's on-screen extent fits, and the pins' extents are centred
 * in the area. Pins keep their screen size, so the fit solves for each pair of pins: (b - a) · zoom + a's near side + b's
 * far side ≤ the area's side. Of several areas, the one that allows the largest zoom wins (beside the controls, or below
 * them). The zoom stays within ZOOM_MIN…maxZoom.
 */
export function fitPinsCamera(
  pins: ReadonlyArray<{readonly at: Point; readonly extent: PinExtent}>,
  viewport: Size,
  areas: readonly Rect[],
  world: Size,
  maxZoom: number = 1.6,
): Camera {
  if (pins.length === 0 || areas.length === 0) {
    return clampCamera(
      {cx: world.width / 2, cy: world.height / 2, zoom: 1},
      world,
    );
  }
  let best: Camera | null = null;
  for (const area of areas) {
    let zoom = Math.min(maxZoom, ZOOM_MAX);
    for (const a of pins) {
      for (const b of pins) {
        if (b.at.x > a.at.x) {
          zoom = Math.min(
            zoom,
            (area.width - a.extent.left - b.extent.right) / (b.at.x - a.at.x),
          );
        }
        if (b.at.y > a.at.y) {
          zoom = Math.min(
            zoom,
            (area.height - a.extent.above - b.extent.below) / (b.at.y - a.at.y),
          );
        }
      }
    }
    zoom = clamp(zoom, ZOOM_MIN, ZOOM_MAX);
    const left = Math.min(...pins.map(p => p.at.x * zoom - p.extent.left));
    const right = Math.max(...pins.map(p => p.at.x * zoom + p.extent.right));
    const top = Math.min(...pins.map(p => p.at.y * zoom - p.extent.above));
    const bottom = Math.max(...pins.map(p => p.at.y * zoom + p.extent.below));
    // The centre that puts the middle of the pins' extents at the middle of the area.
    const cx =
      ((left + right) / 2 - (area.x + area.width / 2) + viewport.width / 2) /
      zoom;
    const cy =
      ((top + bottom) / 2 - (area.y + area.height / 2) + viewport.height / 2) /
      zoom;
    if (best === null || zoom > best.zoom) {
      best = {cx, cy, zoom};
    }
  }
  return clampCamera(best!, world, viewport);
}

// ——— Routing ———————————————————————————————————————————————————————————————————————————

export type Node = readonly [number, number];
export type Heading = 'north' | 'south' | 'east' | 'west';
export type TravelMode = 'drive' | 'walk' | 'transit';

const key = (n: Node) => `${n[0]},${n[1]}`;

/** Whether an edge between adjacent intersections exists (streets inside parks and unbridged river crossings do not). */
export function hasEdge(a: Node, b: Node): boolean {
  const [k1, l1] = a;
  const [k2, l2] = b;
  if (k2 < 0 || k2 > COLS || l2 < 0 || l2 > ROWS) {
    return false;
  }
  if (k1 === k2) {
    const l = Math.min(l1, l2);
    if (l === RIVER_ROW && !BRIDGES.includes(k1)) {
      return false;
    }
    // A vertical edge inside a park: the line is strictly between its columns and the edge is within its rows.
    return !PARKS.some(
      p =>
        k1 > p.cols[0] && k1 <= p.cols[1] && l >= p.rows[0] && l <= p.rows[1],
    );
  }
  const k = Math.min(k1, k2);
  return !PARKS.some(
    p => l1 > p.rows[0] && l1 <= p.rows[1] && k >= p.cols[0] && k <= p.cols[1],
  );
}

const STEPS: ReadonlyArray<{d: Node; heading: Heading}> = [
  {d: [0, -1], heading: 'north'},
  {d: [1, 0], heading: 'east'},
  {d: [0, 1], heading: 'south'},
  {d: [-1, 0], heading: 'west'},
];

export interface RouteCosts {
  /** Cost of one block along a wide avenue / any other street. */
  readonly avenue: number;
  readonly street: number;
  /** Cost of changing heading. */
  readonly turn: number;
  /** Extra cost per edge already used by another route (to find an alternative). */
  readonly avoid?: ReadonlySet<string>;
  readonly avoidCost?: number;
}

const edgeKey = (a: Node, b: Node) =>
  a[0] < b[0] || (a[0] === b[0] && a[1] < b[1])
    ? `${key(a)}-${key(b)}`
    : `${key(b)}-${key(a)}`;

/** A least-cost path on the street grid (Dijkstra over intersection × heading, with a turn penalty). */
export function findPath(from: Node, to: Node, costs: RouteCosts): Node[] {
  type State = {
    node: Node;
    heading: Heading | null;
    cost: number;
    prev: string | null;
  };
  const stateKey = (n: Node, h: Heading | null) => `${key(n)}|${h ?? '-'}`;
  const best = new Map<string, State>();
  const open: State[] = [{node: from, heading: null, cost: 0, prev: null}];
  best.set(stateKey(from, null), open[0]!);
  let goal: string | null = null;
  while (open.length > 0) {
    open.sort((a, b) => a.cost - b.cost);
    const current = open.shift()!;
    const currentKey = stateKey(current.node, current.heading);
    if (best.get(currentKey) !== current) {
      continue;
    }
    if (current.node[0] === to[0] && current.node[1] === to[1]) {
      goal = currentKey;
      break;
    }
    for (const step of STEPS) {
      const next: Node = [
        current.node[0] + step.d[0],
        current.node[1] + step.d[1],
      ];
      if (!hasEdge(current.node, next)) {
        continue;
      }
      const along = step.d[0] === 0 ? WIDE_AVENUES.includes(next[0]) : false;
      let cost = current.cost + (along ? costs.avenue : costs.street);
      if (current.heading !== null && current.heading !== step.heading) {
        cost += costs.turn;
      }
      if (costs.avoid?.has(edgeKey(current.node, next))) {
        cost += costs.avoidCost ?? 0;
      }
      const k = stateKey(next, step.heading);
      const seen = best.get(k);
      if (seen === undefined || cost < seen.cost) {
        const state = {
          node: next,
          heading: step.heading,
          cost,
          prev: currentKey,
        };
        best.set(k, state);
        open.push(state);
      }
    }
  }
  if (goal === null) {
    return [from];
  }
  const path: Node[] = [];
  for (let k: string | null = goal; k !== null; k = best.get(k)!.prev) {
    path.unshift(best.get(k)!.node);
  }
  return path;
}

export interface Leg {
  readonly heading: Heading;
  readonly street: string;
  readonly blocks: number;
  readonly from: Node;
  readonly to: Node;
}

const headingOf = (a: Node, b: Node): Heading =>
  b[0] > a[0] ? 'east' : b[0] < a[0] ? 'west' : b[1] > a[1] ? 'south' : 'north';
const streetOf = (a: Node, b: Node): string =>
  a[0] === b[0] ? VERTICAL_STREETS[a[0]]! : HORIZONTAL_STREETS[a[1]]!;

/** The path as legs: runs of the same heading on the same street. */
export function legsOf(path: readonly Node[]): Leg[] {
  const legs: Leg[] = [];
  for (let index = 1; index < path.length; index++) {
    const a = path[index - 1]!;
    const b = path[index]!;
    const heading = headingOf(a, b);
    const street = streetOf(a, b);
    const last = legs[legs.length - 1];
    if (last && last.heading === heading && last.street === street) {
      legs[legs.length - 1] = {...last, blocks: last.blocks + 1, to: b};
    } else {
      legs.push({heading, street, blocks: 1, from: a, to: b});
    }
  }
  return legs;
}

export type Turn = 'start' | 'left' | 'right' | 'straight' | 'arrive';

const RIGHT_OF: Record<Heading, Heading> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

export function turnBetween(from: Heading, to: Heading): Turn {
  if (from === to) {
    return 'straight';
  }
  return RIGHT_OF[from] === to ? 'right' : 'left';
}

export interface RouteStep {
  readonly turn: Turn;
  readonly heading: Heading;
  readonly street: string;
  /** Blocks to travel after this instruction (0 for arrive). */
  readonly blocks: number;
  /** The intersection the instruction applies at. */
  readonly at: Node;
}

export function stepsOf(path: readonly Node[]): RouteStep[] {
  const legs = legsOf(path);
  const steps: RouteStep[] = legs.map((leg, index) => ({
    turn:
      index === 0
        ? 'start'
        : turnBetween(legs[index - 1]!.heading, leg.heading),
    heading: leg.heading,
    street: leg.street,
    blocks: leg.blocks,
    at: leg.from,
  }));
  const end = path[path.length - 1]!;
  steps.push({
    turn: 'arrive',
    heading: legs[legs.length - 1]?.heading ?? 'north',
    street: '',
    blocks: 0,
    at: end,
  });
  return steps;
}

export interface Route {
  readonly id: string;
  readonly mode: TravelMode;
  readonly path: readonly Node[];
  readonly steps: readonly RouteStep[];
  readonly blocks: number;
  readonly turns: number;
  readonly minutes: number;
  /** The main street of the route (its longest leg), for "via …". */
  readonly via: string;
}

/** A tenth of a mile per block (the mock city's scale). */
export const MILES_PER_BLOCK = 0.1;

/** Travel time in minutes (a mock model: speed per block plus time per turn, a wait for transit). */
export function travelMinutes(
  mode: TravelMode,
  blocks: number,
  turns: number,
): number {
  switch (mode) {
    case 'drive':
      return Math.max(1, Math.ceil(blocks * 0.35 + turns * 0.5 + 1));
    case 'walk':
      return Math.max(1, Math.ceil(blocks * 2));
    case 'transit':
      return Math.max(1, Math.ceil(blocks * 0.6 + 6));
  }
}

/** The intersection a place is reached at: the corner of its block on the street west of it, nearer your side. */
export function placeNode(place: Place): Node {
  return [place.block[0], place.block[1]];
}

const DRIVE: RouteCosts = {avenue: 0.6, street: 1, turn: 0.6};
const WALK: RouteCosts = {avenue: 1, street: 1, turn: 0.15};

function makeRoute(id: string, mode: TravelMode, path: Node[]): Route {
  const steps = stepsOf(path);
  const legs = legsOf(path);
  const blocks = Math.max(0, path.length - 1);
  const turns = steps.filter(
    s => s.turn === 'left' || s.turn === 'right',
  ).length;
  const via =
    legs.reduce<Leg | null>(
      (longest, leg) =>
        longest === null || leg.blocks > longest.blocks ? leg : longest,
      null,
    )?.street ?? '';
  return {
    id,
    mode,
    path,
    steps,
    blocks,
    turns,
    minutes: travelMinutes(mode, blocks, turns),
    via,
  };
}

/** Where a route goes: a place's corner, or a favourite spot's intersection. */
export interface RouteTarget {
  readonly id: string;
  readonly node: Node;
}

/** Up to two routes from you to a target for a mode: the best, and a distinct alternative when one exists. */
export function routesTo(
  target: RouteTarget,
  mode: TravelMode,
  from: Node = USER_NODE,
): Route[] {
  const to = target.node;
  const place = target;
  const costs = mode === 'walk' ? WALK : DRIVE;
  const first = findPath(from, to, costs);
  const used = new Set<string>();
  for (let index = 1; index < first.length; index++) {
    used.add(edgeKey(first[index - 1]!, first[index]!));
  }
  const second = findPath(from, to, {...costs, avoid: used, avoidCost: 1.5});
  const routes = [makeRoute(`${place.id}-${mode}-0`, mode, first)];
  if (second.map(key).join() !== first.map(key).join()) {
    routes.push(makeRoute(`${place.id}-${mode}-1`, mode, second));
  }
  return routes.sort((a, b) => a.minutes - b.minutes);
}

/** The route's line as axis-aligned rects of `width` along the street centrelines, ending at the place's pin. */
export function routeRects(
  path: readonly Node[],
  m: MapMetrics,
  width: number,
  end?: Point,
): Rect[] {
  const points = path.map(n => nodePoint(n[0], n[1], m));
  if (end) {
    const last = points[points.length - 1]!;
    points.push({x: last.x, y: end.y}, end);
  }
  const rects: Rect[] = [];
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1]!;
    const b = points[index]!;
    if (a.x === b.x && a.y === b.y) {
      continue;
    }
    const x = Math.min(a.x, b.x) - width / 2;
    const y = Math.min(a.y, b.y) - width / 2;
    rects.push({
      x,
      y,
      width: Math.abs(a.x - b.x) + width,
      height: Math.abs(a.y - b.y) + width,
    });
  }
  return rects;
}

/** Distance in blocks for a straight leg (for "in 0.3 mi"). */
export const miles = (blocks: number): number =>
  Math.round(blocks * MILES_PER_BLOCK * 10) / 10;
