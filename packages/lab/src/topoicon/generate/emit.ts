// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file emit.ts
 * @input Render masters and wash loops in grid units, and colours
 * @output Exports loopsToD, emitPaths, svgOpen, normalizeWashGeometry and
 *   the default colours
 * @position Internal to Lab; the last stage of renderer.ts
 *
 * Writes loops as compact SVG path data on a 0.01u grid. Ink uses one path
 * per colour role and opacity with fill-rule evenodd. The duotone wash is a
 * union of regions that can overlap, so it uses fill-rule nonzero with every
 * loop wound the same way.
 */

import {type RenderMaster, GRID, loopArea, signedArea} from './geometry';
import {escapeXml} from '../format/svgEscape';
import type {Loop, LoopRef} from '../format/types';

export const DEFAULT_INK = 'currentColor';
/** A custom property lets a theme set the secondary colour with no render. It follows text colour and forced colours. */
export const DEFAULT_SECONDARY = 'var(--icon-secondary, currentColor)';
/** A theme sets the duotone wash colour with a custom property. */
export const DEFAULT_WASH = 'var(--icon-wash, currentColor)';
export const DEFAULT_WASH_OPACITY = 0.45;
/** Loops with a smaller area are dropped. */
const DEG_AREA = 1e-6;

/** Copies of the loops, all wound to a positive signed area. */
function sameWinding(loops: Loop[]): Loop[] {
  return loops.map(pts => {
    if (!pts || pts.length < 3) {
      return pts;
    }
    return signedArea(pts) < 0 ? pts.slice().reverse() : pts;
  });
}

// Path data is relative moves in hundredths of a unit, with implicit command
// repetition and no redundant separators. The browser rebuilds the same
// 0.01u points. Its float accumulation can move an anti-aliased edge pixel
// by a few levels, never the geometry.
// The two coordinate buffers are scratch space: each loop writes them before
// it reads them, so no value crosses calls, and a copy per module copy is safe.
let emitX = new Float64Array(512);
let emitY = new Float64Array(512);
/** The previous number in a path run: -1 none, 0 without '.', 1 with '.'. */
interface NumberRun {
  lastDot: number;
}

/**
 * The shortest decimal text for integer hundredths, with a separator only
 * when it is necessary. A '-' sign separates, and so does a leading '.'
 * after a number that has a fraction.
 */
function numText(h: number, run: NumberRun): string {
  const neg = h < 0;
  const a = neg ? -h : h;
  const whole = Math.floor(a / 100);
  const frac = a - whole * 100;
  let t = whole ? String(whole) : '';
  if (frac) {
    t += frac < 10 ? '.0' + frac : frac % 10 ? '.' + frac : '.' + frac / 10;
  } else if (!whole) {
    t = '0';
  }
  const prev = run.lastDot;
  run.lastDot = frac ? 1 : 0;
  if (neg) {
    return '-' + t;
  }
  if (prev < 0) {
    return t;
  }
  if (prev === 1 && t.charCodeAt(0) === 46) {
    return t;
  }
  return ' ' + t;
}

/** Path data for the loops. Degenerate loops are skipped. */
export function loopsToD(loops: Array<Loop | null | undefined>): string {
  const run: NumberRun = {lastDot: -1};
  let d = '';
  for (const pts of loops) {
    if (!pts || pts.length < 3) {
      continue;
    }
    if (loopArea(pts) < DEG_AREA) {
      continue;
    }
    if (pts.length > emitX.length) {
      emitX = new Float64Array(pts.length * 2);
      emitY = new Float64Array(pts.length * 2);
    }
    let k = 0;
    for (const p of pts) {
      const x = Math.round(p[0] * 100);
      const y = Math.round(p[1] * 100);
      if (k && emitX[k - 1] === x && emitY[k - 1] === y) {
        continue;
      }
      emitX[k] = x;
      emitY[k] = y;
      k++;
    }
    if (k > 1 && emitX[0] === emitX[k - 1] && emitY[0] === emitY[k - 1]) {
      k--;
    }
    if (k < 3) {
      continue;
    }
    run.lastDot = -1;
    d += 'M' + numText(emitX[0], run) + numText(emitY[0], run) + 'l';
    run.lastDot = -1;
    for (let m = 1; m < k; m++) {
      d +=
        numText(emitX[m] - emitX[m - 1], run) +
        numText(emitY[m] - emitY[m - 1], run);
    }
    d += 'z';
  }
  return d;
}

/** The inner `<path>` elements: the wash under the ink. */
export function emitPaths(
  master: Pick<RenderMaster, 'surfaces'>,
  ink: string,
  wash: string,
  washOpacity: number,
  washLoops: Loop[] | null,
  secondary: string,
): string {
  const paths: string[] = [];
  if (washLoops && washLoops.length) {
    const wd = loopsToD(sameWinding(washLoops));
    if (wd) {
      paths.push(
        '<path d="' +
          wd +
          '" fill="' +
          escapeXml(wash) +
          '" fill-opacity="' +
          washOpacity +
          '" fill-rule="nonzero"/>',
      );
    }
  }
  // Group the ink by colour role and opacity. Only animator frames carry an
  // opacity. A master without roles emits one path.
  const groups = new Map<string, Loop[]>();
  const order: string[] = [];
  for (const s of master.surfaces) {
    const op = s.opacity === undefined ? 1 : s.opacity;
    const role = s.role === 'secondary' ? 'secondary' : 'primary';
    const key = role + '|' + op;
    let group = groups.get(key);
    if (!group) {
      group = [];
      groups.set(key, group);
      order.push(key);
    }
    group.push(s.outer, ...s.holes);
  }
  order.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const key of order) {
    const d = loopsToD(groups.get(key) || []);
    if (!d) {
      continue;
    }
    const [role, opText] = key.split('|');
    const op = parseFloat(opText);
    const extra = op === 1 ? '' : ' fill-opacity="' + op + '"';
    const fill = role === 'secondary' ? secondary : ink;
    paths.push(
      '<path d="' +
        d +
        '" fill="' +
        escapeXml(fill) +
        '"' +
        extra +
        ' fill-rule="evenodd"/>',
    );
  }
  return paths.join('');
}

/**
 * The opening `<svg>` tag. With a title the svg is an image with a name;
 * without one it is decorative.
 * @param grid units of the path data: an exact master's own size, else 24
 */
export function svgOpen(
  size: number,
  opts: {title?: string},
  grid?: number,
): string {
  const a11y =
    typeof opts.title === 'string' && opts.title
      ? ' role="img">' + '<title>' + escapeXml(opts.title) + '</title>'
      : ' aria-hidden="true" focusable="false">';
  const g = grid || GRID;
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    g +
    ' ' +
    g +
    '"' +
    ' width="' +
    size +
    '" height="' +
    size +
    '"' +
    a11y
  );
}

/** A loop as points, or a loop-table index that is not decoded yet. */
export type LoopSource = Loop | LoopRef;

/** Duotone wash geometry: a list of loops, a single loop, or `{loops}`. */
export type WashGeometry = {loops: LoopSource[]} | LoopSource[] | Loop;

/** The wash loops of a coloring. Entries that are not loops are dropped. */
export function normalizeWashGeometry(
  wg: WashGeometry | null | undefined,
): Loop[] {
  if (!wg) {
    return [];
  }
  const loops: unknown =
    !Array.isArray(wg) && Array.isArray(wg.loops) ? wg.loops : wg;
  if (!Array.isArray(loops) || !loops.length) {
    return [];
  }
  const first: unknown = loops[0];
  if (Array.isArray(first) && typeof first[0] === 'number') {
    return [loops as Loop];
  }
  return loops.filter(
    (l: unknown): l is Loop => Array.isArray(l) && l.length >= 3,
  );
}
