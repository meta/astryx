// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file core.ts
 * @input Binary model bytes (`Uint8Array` or `ArrayBuffer`, magic "TPO3")
 * @output Exports parse, isV3Bytes, svg, svgOpen, exactPaths, VERBS,
 *   formatNumber and the default colours
 * @position Internal to Lab; the first-load runtime that decoder.ts builds on
 *
 * Reads the binary model container into a packed `Model` (loops stay as
 * Bezier records) and emits the stored exact paths of a variant as SVG.
 */

import {escapeXml} from './svgEscape';
import type {
  ColorRole,
  Coloring,
  Critical,
  ExactPath,
  IconColors,
  LoopRecord,
  Master,
  Model,
  ModelIcon,
  ModelSubset,
  Morph,
  PackedDeath,
  PackedMaster,
  Point,
  SegmentVerb,
  Surface,
  Variant,
} from './types';

const MAGIC = [0x54, 0x50, 0x4f, 0x33];
const VERSION = 3;
/** Version 3 plus per-master exact path data and axes. */
const VERSION_EXACT = 4;
/** Version 4 plus per-variant morphs and point deltas. */
const VERSION_MORPHS = 5;
const COMMANDS = 'MmLlHhVvCcSsQqTtAaZz';
const FLAG_SUBSET = 1;

const BINDING = ['gap', 'hole', 'none', 'notch'];
const DEATH_KIND = ['merge', 'hole', 'island', 'notch', 'gap'];
const MODE = ['hole-wash', 'implied-closure', 'plate', 'mixed', 'new-region'];
const WASH_CLASS = ['all-voids', 'some-voids', 'mixed', 'new-region'];
const VERB_LINE = 0;
const VERB_QUAD = 1;
const VERB_CUBIC = 2;
const ESCAPE = 0xff;
const DEATH_ESCAPE = 7;

/** Segment verb codes of a binary loop record. */
export const VERBS = {
  line: VERB_LINE,
  quad: VERB_QUAD,
  cubic: VERB_CUBIC,
} as const;

class Reader {
  private readonly data: Uint8Array;
  private pos = 0;

  constructor(bytes: Uint8Array) {
    this.data = bytes;
  }

  eof(): boolean {
    return this.pos >= this.data.length;
  }

  remaining(): number {
    return this.data.length - this.pos;
  }

  u8(): number {
    if (this.pos >= this.data.length) {
      throw new Error('unexpected end of v3 data');
    }
    return this.data[this.pos++];
  }

  raw(n: number): Uint8Array {
    if (this.pos + n > this.data.length) {
      throw new Error('unexpected end of v3 data');
    }
    const out = this.data.subarray(this.pos, this.pos + n);
    this.pos += n;
    return out;
  }

  uvarint(): number {
    // Multiply instead of shift: bit operators truncate to 32 bits.
    let result = 0;
    let shift = 0;
    for (;;) {
      const b = this.u8();
      result += (b & 0x7f) * Math.pow(2, shift);
      if (!(b & 0x80)) {
        return result;
      }
      shift += 7;
      if (shift > 53) {
        throw new Error('uvarint too long');
      }
    }
  }

  svarint(): number {
    const n = this.uvarint();
    return n % 2 === 0 ? n / 2 : -((n - 1) / 2 + 1);
  }

  string(): string {
    const bytes = this.raw(this.uvarint());
    // Manual UTF-8 decode, so the parser does not need TextDecoder.
    let out = '';
    let i = 0;
    while (i < bytes.length) {
      const b0 = bytes[i++];
      if (b0 < 0x80) {
        out += String.fromCharCode(b0);
      } else if ((b0 & 0xe0) === 0xc0) {
        const b1 = bytes[i++];
        out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
      } else if ((b0 & 0xf0) === 0xe0) {
        const b1 = bytes[i++];
        const b2 = bytes[i++];
        out += String.fromCharCode(
          ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f),
        );
      } else {
        const b1 = bytes[i++];
        const b2 = bytes[i++];
        const b3 = bytes[i++];
        let cp =
          ((b0 & 0x07) << 18) |
          ((b1 & 0x3f) << 12) |
          ((b2 & 0x3f) << 6) |
          (b3 & 0x3f);
        cp -= 0x10000;
        out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      }
    }
    return out;
  }
}

/** Returns true when `input` holds bytes that start with the model magic. */
export function isV3Bytes(input: unknown): boolean {
  let bytes: Uint8Array | null = null;
  if (input instanceof Uint8Array) {
    bytes = input;
  } else if (
    typeof ArrayBuffer !== 'undefined' &&
    input instanceof ArrayBuffer
  ) {
    bytes = new Uint8Array(input);
  }
  if (!bytes || bytes.length < 4) {
    return false;
  }
  for (let i = 0; i < 4; i++) {
    if (bytes[i] !== MAGIC[i]) {
      return false;
    }
  }
  return true;
}

function toUint8(input: unknown): Uint8Array {
  // A Node Buffer is a Uint8Array, so the first branch accepts it too.
  if (input instanceof Uint8Array) {
    return input;
  }
  if (typeof ArrayBuffer !== 'undefined' && input instanceof ArrayBuffer) {
    return new Uint8Array(input);
  }
  throw new TypeError('expected a Uint8Array or ArrayBuffer');
}

function readEnum(
  r: Reader,
  table: string[],
  strings: string[],
): string | null {
  const b = r.u8();
  if (b === ESCAPE) {
    const s = strings[r.uvarint()];
    return s === '' ? null : s;
  }
  if (b >= table.length) {
    throw new Error('enum byte ' + b + ' out of range');
  }
  return table[b];
}

function readLoop(r: Reader): LoopRecord {
  // Keep integer grid units here. Integer delta sums are exact, so the
  // closing point equals the start. The decoder divides by quant once.
  const n = r.uvarint();
  const segcount = r.uvarint();
  const verbs: number[] = [];
  const nVerbBytes = Math.ceil(segcount / 4);
  for (let i = 0; i < nVerbBytes; i++) {
    const b = r.u8();
    for (let k = 0; k < 4 && verbs.length < segcount; k++) {
      verbs.push((b >> (2 * k)) & 3);
    }
  }
  let x = r.svarint();
  let y = r.svarint();
  const start: Point = [x, y];
  const segments: LoopRecord['segments'] = [];
  for (const verb of verbs) {
    const npts =
      verb === VERB_LINE
        ? 1
        : verb === VERB_QUAD
          ? 2
          : verb === VERB_CUBIC
            ? 3
            : -1;
    if (npts < 0) {
      throw new Error('unknown verb ' + verb + ' in v3 loop');
    }
    const pts: Point[] = [];
    for (let p = 0; p < npts; p++) {
      x += r.svarint();
      y += r.svarint();
      pts.push([x, y]);
    }
    segments.push([verb as SegmentVerb, pts]);
  }
  return {n, start, segments};
}

/**
 * Writes an integer mantissa with `decimals` fixed decimal places, e.g.
 * `formatNumber(-5, 2)` is `"-0.05"`. Leading zeros of the whole part drop.
 */
export function formatNumber(mantissa: number, decimals: number): string {
  const neg = mantissa < 0;
  let digits = String(Math.abs(mantissa));
  while (digits.length < decimals + 1) {
    digits = '0' + digits;
  }
  let text: string;
  if (decimals) {
    const whole = digits.slice(0, digits.length - decimals).replace(/^0+/, '');
    text = (whole || '0') + '.' + digits.slice(digits.length - decimals);
  } else {
    text = digits;
  }
  return (neg ? '-' : '') + text;
}

function readExactPath(r: Reader): string {
  // Count 0 means a raw string follows. Otherwise each token is a command
  // and numbers; a number packs its decimal count in the low 3 bits.
  const count = r.uvarint();
  if (count === 0) {
    return r.string();
  }
  const parts: string[] = [];
  for (let t = 0; t < count - 1; t++) {
    const cmd = COMMANDS.charAt(r.uvarint());
    const n = r.uvarint();
    const nums: string[] = [];
    for (let k = 0; k < n; k++) {
      const v = r.svarint();
      const dec = ((v % 8) + 8) % 8;
      nums.push(formatNumber((v - dec) / 8, dec));
    }
    parts.push(cmd + nums.join(' '));
  }
  return parts.join('');
}

function readMaster(
  r: Reader,
  strings: string[],
  version: number,
): PackedMaster {
  const surfaces: Array<Surface<number>> = [];
  const nSurfaces = r.uvarint();
  for (let i = 0; i < nSurfaces; i++) {
    const outer = r.uvarint();
    const nHoles = r.uvarint();
    const holes: number[] = [];
    for (let h = 0; h < nHoles; h++) {
      holes.push(r.uvarint());
    }
    surfaces.push({outer, holes, depth: r.uvarint()});
  }
  let critical: Critical<PackedDeath> | null = null;
  if (r.u8()) {
    const flags = r.u8();
    critical = {
      delta_max_u: flags & 1 ? r.svarint() / 1000 : null,
      delta_vis_u: flags & 2 ? r.svarint() / 1000 : null,
      delta_predicted_u: flags & 4 ? r.svarint() / 1000 : null,
      delta_binding: readEnum(r, BINDING, strings),
      deaths: [],
    };
    const nDeaths = r.uvarint();
    for (let d = 0; d < nDeaths; d++) {
      const b = r.u8();
      const kindIdx = b & 7;
      const kind =
        kindIdx === DEATH_ESCAPE ? strings[r.uvarint()] : DEATH_KIND[kindIdx];
      const surface = b & 8 ? r.uvarint() : null;
      const hole = b & 16 ? r.uvarint() : null;
      const sizePx = r.uvarint() / 100;
      critical.deaths.push([kind, surface, hole, sizePx]);
    }
  }
  const master: PackedMaster = {surfaces, critical};
  if (version >= VERSION_EXACT) {
    const ext = r.u8();
    if (ext & 1) {
      const nPaths = r.uvarint();
      master.exact = [];
      for (let e = 0; e < nPaths; e++) {
        const pf = r.u8();
        const ep: ExactPath = {
          rule: pf & 1 ? 'evenodd' : 'nonzero',
          d: readExactPath(r),
        };
        if (pf & 2) {
          ep.role = 'secondary';
        }
        master.exact.push(ep);
      }
    }
    if (ext & 2) {
      const weight = r.uvarint();
      const size = r.uvarint();
      master.axes = {weight: weight || null, size: size || null};
    }
    if (ext & 4) {
      const nRoles = r.uvarint();
      const roles: ColorRole[] = [];
      for (let q = 0; q < nRoles; q++) {
        roles.push(r.u8() ? 'secondary' : 'primary');
      }
      master.roles = roles;
    }
    if (ext & 8) {
      const morphs: Morph[] = [];
      const nm = r.uvarint();
      for (let mi = 0; mi < nm; mi++) {
        const mname = strings[r.uvarint()];
        const params: Record<string, number> = {};
        const np = r.uvarint();
        for (let pi = 0; pi < np; pi++) {
          params[strings[r.uvarint()]] = r.svarint() / 1000;
        }
        morphs.push([mname, params]);
      }
      master.morphs = morphs;
    }
    if (ext & 16) {
      master.delta = r.raw(r.uvarint());
    }
  }
  return master;
}

function readColoring(
  r: Reader,
  strings: string[],
  variants: Record<string, Variant<PackedMaster>>,
): Coloring {
  const base = strings[r.uvarint()];
  const mode = readEnum(r, MODE, strings);
  const washClass = readEnum(r, WASH_CLASS, strings);
  const ruleIdx = r.uvarint();
  const bestRule = ruleIdx ? strings[ruleIdx - 1] : null;
  const baseMaster = variants[base];
  if (
    !baseMaster ||
    !('surfaces' in baseMaster) ||
    !Array.isArray(baseMaster.surfaces)
  ) {
    throw new Error(
      'duotone base "' + base + '" must come before its coloring',
    );
  }
  let h = 0;
  for (const s of baseMaster.surfaces) {
    h += s.holes.length;
  }
  const bits: boolean[] = [];
  const nBytes = Math.ceil(h / 8);
  for (let i = 0; i < nBytes; i++) {
    const b = r.u8();
    for (let k = 0; k < 8 && bits.length < h; k++) {
      bits.push(!!(b & (1 << k)));
    }
  }
  let washGeometry: Coloring['wash_geometry'] = null;
  if (r.u8()) {
    const nLoops = r.uvarint();
    const loops: number[] = [];
    for (let l = 0; l < nLoops; l++) {
      loops.push(r.uvarint());
    }
    washGeometry = {loops};
  }
  const coloring: Coloring = {
    base,
    mode,
    wash_class: washClass,
    best_rule: bestRule,
    holes: bits,
    wash_geometry: washGeometry,
  };
  if (r.u8()) {
    coloring.line_xor_rel = r.uvarint() / 10000;
  }
  return coloring;
}

/**
 * Parses binary model bytes into a packed model. Loops stay as integer
 * Bezier records; use the decoder to turn them into point loops.
 */
export function parse(input: Uint8Array | ArrayBuffer): Model {
  const r = new Reader(toUint8(input));
  const magic = r.raw(4);
  for (let i = 0; i < 4; i++) {
    if (magic[i] !== MAGIC[i]) {
      throw new Error('not a v3 model (bad magic)');
    }
  }
  const version = r.uvarint();
  if (
    version !== VERSION &&
    version !== VERSION_EXACT &&
    version !== VERSION_MORPHS
  ) {
    throw new Error('unsupported v3 version ' + version);
  }
  const grid = r.uvarint();
  const quant = r.uvarint();
  const flags = r.uvarint();
  const nStrings = r.uvarint();
  const strings: string[] = [];
  for (let s = 0; s < nStrings; s++) {
    strings.push(r.string());
  }
  const sources: Record<string, string> = {};
  const nSources = r.uvarint();
  for (let k = 0; k < nSources; k++) {
    const key = strings[r.uvarint()];
    sources[key] = strings[r.uvarint()];
  }
  let subset: ModelSubset | null = null;
  if (flags & FLAG_SUBSET) {
    subset = {
      source: strings[r.uvarint()],
      full_icons: r.uvarint(),
      icons_requested: r.uvarint(),
      icons_included: r.uvarint(),
      loops_included: r.uvarint(),
      loops_full: r.uvarint(),
      missing: [],
    };
    const nMissing = r.uvarint();
    for (let m = 0; m < nMissing; m++) {
      subset.missing.push(r.string());
    }
  }
  const nLoops = r.uvarint();
  const loops: LoopRecord[] = [];
  for (let l = 0; l < nLoops; l++) {
    loops.push(readLoop(r));
  }
  const nIcons = r.uvarint();
  const icons: Record<string, ModelIcon> = {};
  for (let n = 0; n < nIcons; n++) {
    const name = r.string();
    const variants: Record<string, Variant<PackedMaster>> = {};
    const nVariants = r.uvarint();
    for (let v = 0; v < nVariants; v++) {
      const vname = strings[r.uvarint()];
      const kind = r.u8();
      if (kind === 0) {
        variants[vname] = readMaster(r, strings, version);
      } else if (kind === 1) {
        variants[vname] = readColoring(r, strings, variants);
      } else {
        throw new Error('unknown variant kind ' + kind);
      }
    }
    icons[name] = {variants};
  }
  if (!r.eof()) {
    throw new Error('trailing ' + r.remaining() + ' bytes after v3 model');
  }
  const model: Model = {
    format: 'topo-icon-model',
    version: 3,
    grid,
    quant,
    sources,
    loops,
    icons,
    _decodedLoops: [],
  };
  if (subset) {
    model.subset = subset;
  }
  return model;
}

export const DEFAULT_INK = 'currentColor';
/** A custom property lets a theme set the secondary colour with no render. It follows text colour and forced colours. */
export const DEFAULT_SECONDARY = 'var(--icon-secondary, currentColor)';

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
      ? ' role="img"><title>' + escapeXml(opts.title) + '</title>'
      : ' aria-hidden="true" focusable="false">';
  const g = grid || 24;
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    g +
    ' ' +
    g +
    '" width="' +
    size +
    '" height="' +
    size +
    '"' +
    a11y
  );
}

/** The `<path>` elements of stored exact paths, in the given colours. */
export function exactPaths(
  exact: readonly ExactPath[],
  colors: IconColors | undefined,
): string {
  const ink = (colors && colors.ink) || DEFAULT_INK;
  const secondary = (colors && colors.secondary) || DEFAULT_SECONDARY;
  let out = '';
  for (const p of exact) {
    out +=
      '<path d="' +
      escapeXml(p.d) +
      '" fill="' +
      escapeXml(p.role === 'secondary' ? secondary : ink) +
      '"' +
      (p.rule === 'evenodd' ? ' fill-rule="evenodd"' : '') +
      '/>';
  }
  return out;
}

/** Options for {@link svg}. */
export interface CoreSvgOptions {
  /** Rendered width and height in pixels. Default: the master's own grid. */
  size?: number;
  colors?: IconColors;
  /** Accessible name. Without it the icon is decorative. */
  title?: string;
}

/**
 * Emits the stored exact paths of one variant as an `<svg>` string, the
 * same markup the renderer emits for an exact master. Returns null when
 * the variant has no stored paths.
 */
export function svg(
  variant: Variant<Master | PackedMaster> | null | undefined,
  opts?: CoreSvgOptions,
): string | null {
  const exact = variant && 'exact' in variant ? variant.exact : undefined;
  if (!variant || !exact || !exact.length) {
    return null;
  }
  const axes = 'axes' in variant ? variant.axes : undefined;
  const o = opts || {};
  const grid = (axes && axes.size) || 24;
  return (
    svgOpen(o.size === undefined ? grid : o.size, o, grid) +
    exactPaths(exact, o.colors) +
    '</svg>'
  );
}
