// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The device explorer's resolver in Node: device facets, the floor,
 *   and each offered role slot's pick through the pairing table and the
 *   axes, with the explorer's facet grid as one compact table.
 * @input Contract blocks as `readBlocks` gives them (`[{kind, name, value}]`).
 * @output `explorerTable(blocks)`: the JSON text the sandbox's device
 *   explorer page reads.
 * @position The same resolution as the Rust generator's `device`, `cond`,
 *   `resolve`, `axes` and `explorer` modules, so the page needs no Rust.
 *   `explorer.test.mjs` holds it to the contracts resolver's oracle grid.
 *   SYNC: generator/src/{device,cond,resolve,axes,explorer}.rs and
 *   generator/examples/device_explorer.rs.
 */

// ---------------------------------------------------------------------------
// JSON text, written as the generator writes it (key order kept, `<` escaped).

/** @param {unknown} v */
export function stringify(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return formatNumber(v);
  if (typeof v === 'string') return quote(v);
  if (Array.isArray(v)) return `[${v.map(stringify).join(',')}]`;
  if (v instanceof Map) {
    return `{${[...v].map(([k, x]) => `${quote(k)}:${stringify(x)}`).join(',')}}`;
  }
  return `{${Object.entries(v)
    .map(([k, x]) => `${quote(k)}:${stringify(x)}`)
    .join(',')}}`;
}

/** @param {number} n */
function formatNumber(n) {
  return Number.isInteger(n) && Math.abs(n) < 1e15
    ? String(Math.trunc(n))
    : String(n);
}

/** @param {string} s */
function quote(s) {
  let out = '"';
  for (const c of s) {
    const code = c.codePointAt(0) ?? 0;
    if (c === '"') out += '\\"';
    else if (c === '\\') out += '\\\\';
    else if (c === '\n') out += '\\n';
    else if (c === '\r') out += '\\r';
    else if (c === '\t') out += '\\t';
    else if (c === '<') out += '\\u003c';
    else if (code < 0x20) out += `\\u${code.toString(16).padStart(4, '0')}`;
    else out += c;
  }
  return `${out}"`;
}

/** A value as text: a string as itself, `null` as empty. @param {unknown} v */
function text(v) {
  if (typeof v === 'string') return v;
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'number') return formatNumber(v);
  if (v === null || v === undefined) return '';
  return stringify(v);
}

/** @param {unknown} v @returns {unknown[]} */
const list = v => (Array.isArray(v) ? v : []);

/** @param {unknown} v @returns {[string, unknown][]} */
const entries = v =>
  v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v) : [];

/** @param {unknown} v @param {string} p */
function path(v, p) {
  let cur = v;
  for (const k of p.split('.')) {
    if (!cur || typeof cur !== 'object' || Array.isArray(cur)) return undefined;
    cur = /** @type {Record<string, unknown>} */ (cur)[k];
  }
  return cur;
}

// ---------------------------------------------------------------------------
// Devices.

const LINE_DEG = 0.5;
const CHAR_DEG = 0.25;

/** Comfortable lines and characters per line. @param {Display} d */
export function legible(d) {
  const dist = d.viewing_cm * 10;
  const w = d.width_mm;
  const h = (w * d.height) / Math.max(d.width, 1);
  const angle = side => 2 * (Math.atan(side / (2 * dist)) * (180 / Math.PI));
  const scale = d.light === 'additive' ? 2 : 1;
  return [
    Math.trunc(angle(h) / (LINE_DEG * scale)),
    Math.trunc(angle(w) / (CHAR_DEG * scale)),
  ];
}

/**
 * @typedef {{id: string, kind: string, fine: boolean, hover: boolean,
 *   dims: number, role: string, keys: string[]}} Input
 * @typedef {{width: number, height: number, round: boolean, color: string,
 *   slow: boolean, width_mm: number, viewing_cm: number, light: string}} Display
 * @typedef {{id: string, name: string, inputs: Input[],
 *   display: Display | null, audio: boolean}} Device
 */

/** @param {string} kind @param {string} role */
function defaultKeys(kind, role) {
  if (kind === 'stepped')
    return ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  if (kind === 'rotary') return ['wheel', '[', ']'];
  if (kind === 'press' && role === 'select') return ['Enter', ' '];
  if (kind === 'press' && role === 'back') return ['Escape', 'Backspace'];
  if (kind === 'scanning') return [' '];
  return [];
}

const KINDS = {
  pointer: 'pointer',
  touch: 'touch',
  stepped: 'stepped',
  keys: 'stepped',
  dpad: 'stepped',
  rotary: 'rotary',
  crank: 'rotary',
  press: 'press',
  voice: 'voice',
  scanning: 'scanning',
  switch: 'scanning',
};

/** A device from its JSON: `inputs`, `display`, `audio`, or `facets`. */
export function profile(spec) {
  if (spec.facets) return fromFacets(spec, spec.facets);
  /** @type {Input[]} */
  const inputs = [];
  list(spec.inputs).forEach((i, n) => {
    const id =
      typeof i.id === 'string' && i.id.trim() ? i.id : `input ${n + 1}`;
    if (inputs.some(x => x.id === id))
      throw new Error(`two inputs are named ${id}`);
    if (typeof i.kind !== 'string') throw new Error('an input needs a kind');
    const kind = KINDS[i.kind];
    if (!kind) throw new Error(`unknown input kind ${i.kind}`);
    const role = typeof i.role === 'string' ? i.role : 'select';
    inputs.push({
      id,
      fine: i.precision === 'fine' || i.fine === true,
      hover: i.hover === true,
      dims: typeof i.dims === 'number' ? Math.trunc(i.dims) : 2,
      role,
      kind,
      keys: Array.isArray(i.keys) ? i.keys.map(text) : defaultKeys(kind, role),
    });
  });
  const d = spec.display;
  const num = (v, dflt) =>
    Math.trunc(Math.max(typeof v === 'number' ? v : dflt, 1));
  const display =
    d && typeof d === 'object' && !Array.isArray(d)
      ? {
          width: num(d.width, 390),
          height: num(d.height, 844),
          round: d.shape === 'round',
          color:
            d.color === '1bit' || d.color === 'one-bit'
              ? 'one-bit'
              : d.color === 'gray'
                ? 'gray'
                : 'full',
          slow: d.refresh === 'slow',
          width_mm: num(d.width_mm, 70),
          viewing_cm: num(d.viewing_cm, 30),
          light: typeof d.light === 'string' ? d.light : 'emissive',
        }
      : null;
  return {
    id: typeof spec.id === 'string' ? spec.id : 'custom',
    name:
      typeof spec.name === 'string' && spec.name.trim()
        ? spec.name
        : 'Custom device',
    inputs,
    audio: typeof spec.audio === 'boolean' ? spec.audio : display === null,
    display,
  };
}

function fromFacets(spec, f) {
  /** @type {Input[]} */
  const inputs = [];
  const add = (kind, id, fine, hover, role) =>
    inputs.push({
      id,
      kind,
      fine,
      hover,
      dims: 2,
      role,
      keys: defaultKeys(kind, role),
    });
  if (f.pointer === 'fine') add('pointer', 'pointer', true, true, 'select');
  else if (f.pointer === 'coarse' || f.pointer === 'touch')
    add('touch', 'touch', false, false, 'select');
  if (f.keys === '2d') add('stepped', 'direction pad', false, false, 'select');
  if (f.buttons === 'select') add('press', 'select', false, false, 'select');
  else if (f.buttons === 'select+back') {
    add('press', 'select', false, false, 'select');
    add('press', 'back', false, false, 'back');
  }
  const on = v => (typeof v === 'number' && v > 0) || v === true;
  if (on(f.rotary)) add('rotary', 'rotary', false, false, 'select');
  if (on(f.voice)) add('voice', 'voice', false, false, 'select');
  if (on(f.scanning)) add('scanning', 'switch', false, false, 'select');
  const screen = (round, width, height, width_mm, viewing_cm, light) => ({
    width,
    height,
    round,
    color: 'full',
    slow: false,
    width_mm,
    viewing_cm,
    light,
  });
  const SCREENS = {
    'small-round': [true, 396, 396, 33, 30, 'emissive'],
    'small-square': [false, 200, 200, 30, 35, 'reflective'],
    desktop: [false, 1440, 900, 340, 60, 'emissive'],
    'large-far': [false, 1920, 1080, 1210, 300, 'emissive'],
    'see-through': [false, 600, 600, 20, 100, 'additive'],
  };
  const name = typeof f.screen === 'string' ? f.screen : 'phone';
  const display =
    name === 'none'
      ? null
      : screen(...(SCREENS[name] ?? [false, 390, 844, 70, 30, 'emissive']));
  return {
    id: typeof spec.id === 'string' ? spec.id : 'facets',
    name: typeof spec.name === 'string' ? spec.name : 'Facet device',
    inputs,
    audio: true,
    display,
  };
}

const has = (d, kind) => d.inputs.some(i => i.kind === kind);
const isPointer = d => has(d, 'pointer');
const isTouch = d => has(d, 'touch');
const hasKeys = d => has(d, 'stepped');
const isRotary = d => has(d, 'rotary');
const isVoice = d => has(d, 'voice');
const isScanning = d => has(d, 'scanning');
const press = (d, role) =>
  d.inputs.some(i => i.kind === 'press' && i.role === role);
const typing = d =>
  d.inputs.some(i => i.kind === 'stepped' && i.keys.includes('type'));
const focusMover = d => hasKeys(d) || isRotary(d) || isScanning(d);
const selects = d =>
  isPointer(d) ||
  isTouch(d) ||
  isVoice(d) ||
  isScanning(d) ||
  press(d, 'select');
const goesBack = d => press(d, 'back') || isVoice(d) || isScanning(d);

/** The intents one input produces. @param {Input} i */
function intentsOf(i) {
  switch (i.kind) {
    case 'pointer':
    case 'touch':
      return i.hover
        ? ['activate', 'set-value', 'scroll', 'press', 'hover']
        : ['activate', 'set-value', 'scroll', 'press'];
    case 'stepped':
      return i.keys.includes('type')
        ? ['move-focus', 'adjust-page', 'set-value']
        : ['move-focus'];
    case 'press':
      return i.role === 'select'
        ? ['activate', 'press']
        : i.role === 'back'
          ? ['dismiss']
          : [];
    case 'rotary':
      return ['adjust-continuous', 'scroll', 'move-focus'];
    case 'voice':
      return ['activate', 'named-action', 'set-value', 'dismiss'];
    case 'scanning':
      return ['move-focus', 'activate', 'dismiss', 'named-action', 'press'];
    default:
      return [];
  }
}

/** Whether some input produces this intent. @param {Device} d @param {string} k */
export const intent = (d, k) => d.inputs.some(i => intentsOf(i).includes(k));

const untargetedInputsFor = (d, k) =>
  d.inputs.filter(
    i => i.kind !== 'pointer' && i.kind !== 'touch' && intentsOf(i).includes(k),
  ).length;

const width = d => (d.display ? d.display.width : 0);

/** The device sources conditions read. @param {Device} d */
export function facts(d) {
  const t = typing(d);
  const aims = isPointer(d) || isTouch(d);
  const fine = d.inputs.some(i => i.kind === 'pointer' && i.fine);
  const coarse =
    isTouch(d) || d.inputs.some(i => i.kind === 'pointer' && !i.fine);
  const first = d.inputs.find(i => i.kind === 'pointer' || i.kind === 'touch');
  const firstCoarse = !!first && (first.kind === 'touch' || !first.fine);
  const room = d.display ? legible(d.display) : null;
  const seeThrough = !!d.display && d.display.light === 'additive';
  const oneBit = !!d.display && d.display.color === 'one-bit';
  const i = k => intent(d, k);
  /** @type {Record<string, unknown>} */
  const f = {
    pointer: aims,
    'pointer.fine': fine,
    'pointer.coarse': coarse,
    'fine-pointer': fine,
    'coarse-pointer': aims && !fine,
    'direct-contact': coarse,
    'primary-coarse': firstCoarse,
    'hold-to-activate': aims || press(d, 'select'),
    'continuous-relative': isRotary(d),
    'more-input': press(d, 'more'),
    'types-characters': t,
    'room-for-a-layer': !!room && room[1] >= 32 && room[0] >= 8,
    'room-for-one-thing': !!room && (room[1] < 32 || room[0] < 8),
    compact: !!room && room[1] < 80,
    'see-through': seeThrough,
    'head-worn': seeThrough,
    'one-bit': oneBit,
    'low-color': oneBit,
    'slow-refresh': !!d.display && d.display.slow,
    round: !!d.display && d.display.round,
    emissive: !!d.display && d.display.light === 'emissive',
    'intent.move-focus': i('move-focus'),
    'intent.activate': i('activate'),
    'intent.dismiss': i('dismiss'),
    'intent.adjust-step': i('adjust-step'),
    'intent.adjust-continuous': i('adjust-continuous'),
    'intent.adjust-page': i('adjust-page'),
    'intent.set-value': i('set-value'),
    'intent.named-action': i('named-action'),
    'intent.hover': i('hover'),
    'intent.press': i('press'),
    'intent.scroll': i('scroll'),
    language: isVoice(d),
    'assistive-tech': isScanning(d),
    haptics: false,
    touch: isTouch(d),
    hover: d.inputs.some(x => x.kind === 'pointer' && x.hover),
    keys: hasKeys(d),
    typing: t,
    rotary: isRotary(d),
    voice: isVoice(d),
    scanning: isScanning(d),
    'focus-mover': focusMover(d),
    select: selects(d),
    back: goesBack(d),
    display: !!d.display,
    audio: d.audio,
  };
  if (d.display && room) {
    f['display.color'] = d.display.color;
    f['display.width'] = d.display.width;
    f['display.height'] = d.display.height;
    f['display.legible-columns'] = room[1];
    f['display.legible-lines'] = room[0];
    f['display.screen-columns'] = room[1];
    f['display.screen-lines'] = room[0];
    f['display.light'] = d.display.light;
    f['display.refresh'] = d.display.slow ? 'slow' : 'fast';
  }
  return f;
}

/**
 * A scope for conditions: `device.*` from the device's facts (false reads
 * as unset), plus the derived `device.display.wide` the pairing rules use.
 * @param {Device} d
 */
export function deviceScope(d) {
  const f = facts(d);
  return src => {
    if (src === 'device.display.wide')
      return width(d) >= 600 ? 'true' : undefined;
    if (!src.startsWith('device.')) return undefined;
    const v = f[src.slice('device.'.length)];
    return v === undefined || v === false ? undefined : v;
  };
}

// ---------------------------------------------------------------------------
// Conditions.

/** @param {(src: string) => unknown} scope @param {string} src */
function source(scope, src) {
  const s = src.trim();
  if (s.startsWith('const:')) {
    const c = s.slice(6);
    const v = c.startsWith('text:') ? c.slice(5) : c;
    if (v === 'true') return true;
    if (v === 'false') return false;
    const n = Number(v);
    return v.trim() !== '' &&
      Number.isFinite(n) &&
      /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$|^[+-]?(inf|infinity|nan)$/i.test(
        v,
      )
      ? n
      : v;
  }
  return scope(s.replace(':', '.'));
}

const truthy = v => !(v === undefined || v === null || v === false || v === '');

/** Evaluates a condition. @param {(src: string) => unknown} scope */
export function evaluate(scope, cond) {
  if (typeof cond === 'string') return evalString(scope, cond);
  if (typeof cond === 'boolean') return cond;
  const kv = entries(cond);
  if (kv.length !== 1) return false;
  const [k, v] = kv[0];
  switch (k) {
    case 'always':
      return true;
    case 'set':
      return truthy(source(scope, text(v)));
    case 'unset':
      return !truthy(source(scope, text(v)));
    case 'is': {
      const a = list(v);
      if (a.length < 2) return false;
      const got = source(scope, text(a[0]));
      return got !== undefined && text(got) === text(a[1]);
    }
    case 'min':
    case 'below': {
      const a = list(v);
      const got = a.length ? source(scope, text(a[0])) : undefined;
      const n = typeof a[1] === 'number' ? a[1] : 0;
      if (typeof got !== 'number') return false;
      return k === 'min' ? got >= n : got < n;
    }
    case 'all':
      return list(v).every(c => evaluate(scope, c));
    case 'any':
      return list(v).some(c => evaluate(scope, c));
    case 'not':
      return !evaluate(scope, v);
    default:
      return false;
  }
}

function evalString(scope, s) {
  const w = s.split(/\s+/).filter(Boolean);
  if (w[0] === 'always' && w.length === 1) return true;
  if (w[0] === 'set' && w.length === 2) return truthy(source(scope, w[1]));
  if (w[0] === 'unset' && w.length === 2) return !truthy(source(scope, w[1]));
  if (w[0] === 'is' && w.length >= 3) {
    const got = source(scope, w[1]);
    return got !== undefined && text(got) === w[2];
  }
  return false;
}

/** A condition in short words: `pointer or touch`, `not 1bit`. */
export function describe(c) {
  if (typeof c === 'string') return c;
  const kv = entries(c);
  if (kv.length !== 1) return stringify(c);
  const [k, v] = kv[0];
  const strip = x => x.replace(/^(device\.)+/, '');
  switch (k) {
    case 'set':
      return strip(text(v));
    case 'unset':
      return `no ${strip(text(v))}`;
    case 'is': {
      const a = list(v);
      return `${strip(a.length ? text(a[0]) : '')} ${a.length > 1 ? text(a[1]) : ''}`;
    }
    case 'min':
    case 'below': {
      const a = list(v);
      return `${strip(a.length ? text(a[0]) : '')} ${k === 'min' ? '>=' : '<'} ${a.length > 1 ? text(a[1]) : ''}`;
    }
    case 'always':
      return 'nothing';
    case 'all':
      return list(v).map(describe).join(' and ');
    case 'any':
      return `(${list(v).map(describe).join(' or ')})`;
    case 'not':
      return `not ${describe(v)}`;
    default:
      return k;
  }
}

// ---------------------------------------------------------------------------
// Rules: the pairing table over the built-in one, and the axes.

const set = x => ({set: `device.${x}`});
const anyOf = xs => ({any: xs.map(set)});
const allOf = xs => ({all: xs});
const not = x => ({not: x});
const NOT_ONE_BIT = {not: {is: ['device.display.color', 'one-bit']}};
const WIDE = {is: ['device.display.wide', 'true']};

function builtIn() {
  const union = [
    'activation',
    'dismissal',
    'text-entry',
    'tip-trigger',
    'value-adjustment',
    'date-pick',
    'row-actions',
    'scroll-input',
    'zoom',
    'pan',
    'scrub',
    'chat-send',
    'palette-open',
  ];
  const aim = set('pointer');
  /** @type {[string, unknown][]} */
  const table = [
    ['direct-press', aim],
    ['focus-activate', allOf([set('focus-mover'), set('select')])],
    ['spoken-name', set('voice')],
    [
      'hover-overlay+press-overlay',
      allOf([set('hover'), set('display'), NOT_ONE_BIT]),
    ],
    ['press-overlay', allOf([aim, set('display'), NOT_ONE_BIT])],
    ['press-invert', allOf([set('select'), set('display')])],
    ['activate-flash', set('display')],
    ['earcon', set('audio')],
    [
      'focus-ring-on-keys',
      allOf([set('focus-mover'), set('display'), NOT_ONE_BIT]),
    ],
    ['focus-invert', allOf([set('focus-mover'), set('display')])],
    ['no-focus-indication', not(allOf([set('focus-mover'), set('display')]))],
    ['centered-modal', allOf([set('display'), WIDE])],
    ['anchored-popover', allOf([set('pointer.fine'), set('display'), WIDE])],
    ['edge-panel', allOf([set('display'), WIDE])],
    ['bottom-sheet', allOf([set('touch'), set('display')])],
    ['lens-card', allOf([set('display'), not(WIDE)])],
    ['full-screen-focus', set('display')],
    ['spoken', allOf([not(set('display')), set('audio')])],
    ['back-input', set('back')],
    ['outside-press', aim],
    [
      'close-control',
      allOf([
        set('display'),
        anyOf(['pointer', 'touch', 'focus-mover']),
        set('select'),
      ]),
    ],
    ['drag-to-dismiss', set('touch')],
    ['focus-region', set('display')],
    ['conversation-turn', allOf([set('voice'), not(set('display'))])],
    [
      'menu-scope',
      allOf([set('display'), anyOf(['pointer', 'touch', 'focus-mover'])]),
    ],
    ['physical-keys', set('typing')],
    ['touch-keyboard', set('touch')],
    ['dictation', set('voice')],
    ['character-wheel', set('rotary')],
    ['scan-keyboard', set('scanning')],
    ['grid-keyboard', allOf([set('keys'), set('select')])],
    ['handwriting', allOf([set('touch'), set('display')])],
    ['handoff', 'always'],
    ['tip-hover-focus', allOf([set('hover'), set('focus-mover')])],
    ['tip-hover', set('hover')],
    ['tip-focus', set('focus-mover')],
    ['tip-tap', set('touch')],
    ['tip-long-press', set('touch')],
    ['tip-always', allOf([set('display'), WIDE])],
    ['tip-described-only', 'always'],
    ['tip-overlay', set('display')],
    ['tip-inline', set('display')],
    ['tip-announced', set('audio')],
    ['rotary', set('rotary')],
    ['step-keys', set('keys')],
    ['engage-then-step', allOf([set('keys'), set('select')])],
    ['page-keys', set('typing')],
    ['spoken-set', set('voice')],
    ['assistive-adjust', 'always'],
    ['date-point', aim],
    ['date-grid-keys', set('keys')],
    ['date-rotary', set('rotary')],
    ['date-spoken', set('voice')],
    ['date-scan', set('scanning')],
    ['date-choices', set('display')],
    ['assistive-actions', 'always'],
    ['swipe-reveal', set('touch')],
    ['more-input', set('select')],
    ['actions-control', allOf([set('display'), set('select')])],
    ['spoken-actions', set('voice')],
  ];
  return {
    slots: new Map(union.map(x => [x, 'union'])),
    candidates: new Map(table),
    presents: new Map([
      ['close-control', ['close-control']],
      ['drag-to-dismiss', ['handle']],
    ]),
    rank: new Map(),
    axes: null,
    source: 'built-in',
  };
}

/** Moves a key to the end of a map with its new value (the generator's
 * retain-then-push). */
function put(map, key, value) {
  map.delete(key);
  map.set(key, value);
}

/** The rules the blocks state. @param {{kind: string, value: unknown}[]} blocks */
export function rulesFrom(blocks) {
  const r = builtIn();
  const pairing = blocks.find(b => b.kind === 'pairing')?.value;
  if (pairing) {
    r.source = 'blocks';
    for (const [slot, m] of entries(path(pairing, 'slots'))) {
      put(r.slots, slot, m === 'union' ? 'union' : 'pick');
    }
    for (const [c, v] of entries(path(pairing, 'candidates'))) {
      if (v && typeof v === 'object' && 'needs' in v)
        put(r.candidates, c, v.needs);
      const fit =
        typeof v?.fit === 'number'
          ? Math.min(Math.max(Math.trunc(v.fit), 0), 255)
          : 0;
      const effort =
        typeof v?.effort === 'number'
          ? Math.min(Math.max(Math.trunc(v.effort), 0), 255)
          : 255;
      put(r.rank, c, [fit, effort]);
      if (v && typeof v === 'object' && 'presents' in v)
        put(r.presents, c, list(v.presents).map(text));
    }
  }
  r.axes = blocks.find(b => b.kind === 'axes')?.value ?? null;
  return r;
}

const rankKey = (rules, c) => rules.rank.get(c) ?? [0, 255];
/** Higher fit first, then lower effort; stable. */
const byRank = rules => (a, b) => {
  const [fa, ea] = rankKey(rules, a);
  const [fb, eb] = rankKey(rules, b);
  return fb - fa || ea - eb;
};

// ---------------------------------------------------------------------------
// Axes.

function axisScope(scope, point) {
  return src => {
    if (src.startsWith('axis.')) {
      const hit = point.find(([a]) => a === src.slice(5));
      return hit ? hit[1] : undefined;
    }
    return scope(src);
  };
}

function effect(rule) {
  for (const k of ['require', 'forbid', 'prefer']) {
    if (rule && typeof rule === 'object' && k in rule) {
      const w = typeof rule.weight === 'number' ? Math.trunc(rule.weight) : 1;
      return [k, list(rule[k]).map(text), w];
    }
  }
  return null;
}

function resolveAxis(block, roleUse, extra, scope, axis, point) {
  const sc = axisScope(scope, point);
  const dims = path(block, 'dimensions') ?? path(block, 'axis');
  const def = dims && typeof dims === 'object' ? dims[axis] : undefined;
  const trace = [];
  const av = def?.available;
  if (av !== undefined && !evaluate(sc, av)) {
    return {
      axis,
      outcome: {absent: true},
      trace: [`absent: needs ${describe(av)}`],
    };
  }
  const allowed = path(roleUse, 'allow')?.[axis];
  const declared =
    allowed !== undefined
      ? list(allowed).map(text)
      : entries(def?.values).map(([k]) => k);
  let keep = [];
  for (const v of declared) {
    const needs = def?.values?.[v]?.needs;
    if (needs !== undefined && !evaluate(sc, needs))
      trace.push(`drop ${v}: needs ${describe(needs)}`);
    else keep.push(v);
  }
  if (!keep.length) {
    trace.push('nothing feasible');
    return {axis, outcome: {unresolved: true}, trace};
  }
  let score = keep.map(() => 0);
  const rules = [...list(block.rules), ...list(roleUse.rules), ...extra].filter(
    r => r?.axis === axis,
  );
  for (const r of rules) {
    if (r.when !== undefined && !evaluate(sc, r.when)) continue;
    const e = effect(r);
    if (!e) continue;
    const [kind, values, weight] = e;
    const why = typeof r.why === 'string' ? r.why : '';
    if (kind === 'prefer') {
      keep.forEach((v, i) => {
        if (values.includes(v)) score[i] += weight;
      });
      if (keep.some(v => values.includes(v)))
        trace.push(`rule "${why}": prefer ${values.join('|')} +${weight}`);
    } else {
      const require = kind === 'require';
      const next = keep
        .map((v, i) => i)
        .filter(i => values.includes(keep[i]) === require);
      if (!next.length) trace.push(`ignored "${why}": would leave nothing`);
      else if (next.length < keep.length) {
        score = next.map(i => score[i]);
        keep = next.map(i => keep[i]);
        trace.push(`rule "${why}": keeps ${keep.join('|')}`);
      }
    }
  }
  let best = 0;
  for (let i = 1; i < keep.length; i++) if (score[i] > score[best]) best = i;
  trace.push(`pick ${keep[best]} (score ${score[best]})`);
  return {axis, outcome: {set: keep[best]}, trace};
}

const WAYS_OUT = [
  'dismiss-back',
  'dismiss-outside',
  'dismiss-drag',
  'dismiss-close',
];

function resolveRole(block, roleUse, extra, scope) {
  if (
    roleUse.available !== undefined &&
    !evaluate(axisScope(scope, []), roleUse.available)
  ) {
    return {
      axes: null,
      trace: [`absent: needs ${describe(roleUse.available)}`],
    };
  }
  const role = typeof roleUse.role === 'string' ? roleUse.role : '';
  const point = [];
  const out = [];
  for (const axis of list(path(block, `roles`)?.[role]?.axes).map(text)) {
    const r = resolveAxis(block, roleUse, extra, scope, axis, point);
    if (r.outcome.set !== undefined) point.push([axis, r.outcome.set]);
    out.push(r);
  }
  if (
    role === 'layer' &&
    !point.some(([a, v]) => WAYS_OUT.includes(a) && v === 'on')
  ) {
    const last = [...out]
      .reverse()
      .find(r => WAYS_OUT.includes(r.axis) && !r.outcome.absent);
    if (last) {
      last.outcome = {unresolved: true};
      last.trace.push('no way out: no dismissal path is feasible');
    }
  }
  return {axes: out, trace: []};
}

const pointGet = (p, axis) => p.axes?.find(r => r.axis === axis)?.outcome.set;

function directClaim(device, roleUse, p) {
  if (
    roleUse.role !== 'value-adjustment' ||
    pointGet(p, 'capture') !== 'direct'
  )
    return null;
  const mapping = pointGet(p, 'mapping');
  let kind;
  if (mapping === 'relative-continuous') kind = 'adjust-continuous';
  else if (mapping === 'stepped')
    kind =
      pointGet(p, 'granularity') === 'page' ? 'adjust-page' : 'adjust-step';
  else return null;
  const n = untargetedInputsFor(device, kind);
  return n > 0 ? [kind, n] : null;
}

function resolveUses(block, uses, device, scope) {
  const roles = [];
  for (const u of uses) {
    const label = typeof u.label === 'string' ? u.label : '';
    let p = resolveRole(block, u, [], scope);
    const claim = directClaim(device, u, p);
    if (claim) {
      const [kind, inputs] = claim;
      const holders = roles.filter(
        ([, q, qu]) => directClaim(device, qu, q)?.[0] === kind,
      ).length;
      if (holders >= inputs) {
        const engage = {
          axis: 'capture',
          when: {always: true},
          require: ['engaged'],
          why: 'shared untargeted input: engage to borrow it',
        };
        let retry = resolveRole(block, u, [engage], scope);
        if (pointGet(retry, 'capture') !== 'engaged') {
          const mapping = pointGet(p, 'mapping') ?? 'stepped';
          const forbid = {
            axis: 'mapping',
            when: {always: true},
            forbid: [mapping],
            why: 'shared untargeted input, and engage is not available',
          };
          retry = resolveRole(block, u, [forbid], scope);
        }
        retry.trace.push('an untargeted input is held by an earlier role');
        p = retry;
      }
    }
    roles.push([label, p, u]);
  }
  return roles.map(([l, p]) => [l, p]);
}

function slotOf(block, slot) {
  const s = path(block, 'slots')?.[slot];
  if (!s || typeof s.label !== 'string') return null;
  return [s.label, list(s.axes).map(text)];
}

const decides = only => r => !only.length || only.includes(r.axis);
const slotComplete = (p, only) =>
  (p.axes ?? []).filter(decides(only)).every(r => !r.outcome.unresolved);

function slotTrace(p, only) {
  const out = [];
  for (const r of (p.axes ?? []).filter(decides(only))) {
    const v = r.outcome.set ?? (r.outcome.absent ? 'absent' : 'UNRESOLVED');
    out.push(`axis ${r.axis} = ${v}`);
    out.push(...r.trace.map(t => `  ${t}`));
  }
  out.push(...p.trace);
  return out;
}

function holds(block, candidate, p) {
  const region = path(block, 'regions')?.[candidate];
  if (!region) return false;
  const point = (p.axes ?? [])
    .filter(r => r.outcome.set !== undefined)
    .map(r => [r.axis, r.outcome.set]);
  const fits = reg =>
    entries(reg)
      .filter(([k]) => k !== 'or')
      .every(([axis, ok]) =>
        point.some(([a, v]) => a === axis && list(ok).some(x => x === v)),
      );
  return fits(region) || list(region.or).some(fits);
}

// ---------------------------------------------------------------------------
// Pairing and the floor.

/** Every slot the component offers, resolved. */
export function pair(device, component, rules) {
  const scope = deviceScope(device);
  const uses = list(component?.axes);
  const points =
    rules.axes && uses.length
      ? resolveUses(rules.axes, uses, device, scope)
      : [];
  const out = [];
  for (const [slot, cands] of entries(component?.offers)) {
    const ranked = rankedChoice(scope, slot, cands, rules);
    let via = null;
    if (rules.axes) {
      const so = slotOf(rules.axes, slot);
      const p = so && points.find(([l]) => l === so[0]);
      if (so && p) via = [rules.axes, so[1], p[1]];
    }
    if (!via) {
      out.push(ranked);
      continue;
    }
    const [block, only, p] = via;
    if (!p.axes) continue;
    const trace = slotTrace(p, only);
    if (!slotComplete(p, only)) {
      trace.push('no candidate: an axis has no feasible value');
      out.push({slot, picks: [], trace, unknown: ranked.unknown});
      continue;
    }
    const held = list(cands)
      .map(text)
      .filter(c => holds(block, c, p));
    const drivable = held.filter(
      c => rules.candidates.has(c) && evaluate(scope, rules.candidates.get(c)),
    );
    const other = held.filter(c => !drivable.includes(c));
    drivable.sort(byRank(rules));
    other.sort(byRank(rules));
    const first = [...drivable, ...other][0];
    if (first === undefined) {
      out.push(ranked);
      continue;
    }
    trace.push(`region: ${first} holds the axis point`);
    const picks = [first];
    if ((rules.slots.get(slot) ?? 'pick') === 'union')
      picks.push(...ranked.picks.filter(c => c !== first));
    out.push({slot, picks, trace, unknown: ranked.unknown});
  }
  return out;
}

function rankedChoice(scope, slot, cands, rules) {
  const mode = rules.slots.get(slot) ?? 'pick';
  const ch = {slot, picks: [], trace: [], unknown: []};
  const kept = [];
  for (const raw of list(cands)) {
    const c = text(raw);
    if (!rules.candidates.has(c)) {
      ch.trace.push(`drop ${c}: no requirement stated for it`);
      ch.unknown.push(c);
      continue;
    }
    const n = rules.candidates.get(c);
    if (evaluate(scope, n)) {
      ch.trace.push(`fits ${c}: device has ${describe(n)}`);
      kept.push(c);
    } else ch.trace.push(`drop ${c}: needs ${describe(n)}`);
  }
  kept.sort(byRank(rules));
  if (!kept.length) ch.trace.push('nothing fits');
  else if (mode === 'pick') {
    ch.trace.push(`pick ${kept[0]}: best fit, then least effort`);
    ch.picks.push(kept[0]);
  } else {
    ch.trace.push(`keep all ${kept.length} (union); preferred ${kept[0]}`);
    ch.picks = [...kept];
  }
  return ch;
}

const DISPLAY_ROLES = [
  'generic',
  'presentation',
  'image',
  'separator',
  'progress-bar',
  'status',
  'heading',
  'article',
  'region',
  'list',
  'list-item',
  'group',
  'row-group',
  'row',
  'cell',
  'column-header',
  'table',
  'navigation',
  'tooltip',
];

/** The floor: whether the device can reach, commit and leave the component. */
export function floor(device, component, usesModules, rules) {
  const role = text(path(component, 'outcome.role'));
  const interactive =
    !DISPLAY_ROLES.includes(role) ||
    path(component, 'offers') !== undefined ||
    usesModules;
  const presents = device.display !== null || device.audio;
  if (!interactive) {
    return {
      met: presents,
      reach: presents
        ? 'displayed: nothing to act on'
        : 'absent: nothing can present it',
      absent: !presents,
    };
  }
  if (!device.inputs.length) {
    return {
      met: true,
      reach:
        'absent: no input: interactive components are not generated (read-only display)',
      absent: true,
    };
  }
  const ways = [];
  if ((isPointer(device) || isTouch(device)) && device.display)
    ways.push('pointer');
  for (const i of device.inputs) {
    if (i.kind === 'stepped') ways.push(i.dims >= 2 ? 'focus2d' : 'focus1d');
    else if (i.kind === 'rotary') ways.push('focus1d');
    else if (i.kind === 'voice') ways.push('name');
    else if (i.kind === 'scanning') ways.push('scan');
  }
  const dedup = ways.filter((w, i) => i === 0 || ways[i - 1] !== w);
  const activates = intent(device, 'activate');
  if (dedup.length) {
    let back = intent(device, 'dismiss');
    if (!back && (isPointer(device) || isTouch(device))) {
      if (path(component, 'offers.dismissal') === undefined || !rules)
        back = true;
      else {
        const d = pair(device, component, rules).find(
          c => c.slot === 'dismissal',
        );
        back = d ? d.picks.length > 0 : true;
      }
    }
    return {
      met: activates && back,
      reach: `targeted: ${dedup.join(', ')}`,
      absent: false,
    };
  }
  const seq = text(path(component, 'outcome.sequential'));
  if (!activates)
    return {
      met: false,
      reach:
        'unreachable: no targeting and nothing accepts (back alone never commits)',
      absent: false,
    };
  if (!seq)
    return {
      met: false,
      reach: 'unreachable: no sequential form for the context route',
      absent: false,
    };
  return {
    met: true,
    reach: `context route: ${seq}, accept by activate`,
    absent: false,
  };
}

// ---------------------------------------------------------------------------
// The explorer.

const NEEDS = [
  ['reach', 'Reach an element (move focus, point or name it)'],
  ['commit', 'Commit (activate)'],
  ['back', 'Go back (dismiss)'],
];

/** One device against every component block, as the explorer reads it. */
export function analyze(device, blocks, rules = rulesFrom(blocks)) {
  const by = need =>
    device.inputs
      .filter(i => {
        if (['pointer', 'touch', 'voice', 'scanning'].includes(i.kind))
          return true;
        if (i.kind === 'stepped') return need === 'reach';
        if (i.kind === 'press')
          return (
            (need === 'commit' && i.role === 'select') ||
            (need === 'back' && i.role === 'back')
          );
        return false;
      })
      .map(i => i.id);
  const remedy = need => {
    if (need === 'reach' && press(device, 'select'))
      return 'Run assistive scanning from the select press: it moves focus and activates from one button.';
    if (need === 'reach' && isRotary(device))
      return 'Let the rotary move focus (turn to step through elements).';
    if (need === 'reach')
      return 'Add a direction pad, a pointer or voice: nothing can aim at an element.';
    if (need === 'commit')
      return 'Add a select press, or let a pointer, voice or scanning activate.';
    return 'Add a back press: without one, the person cannot leave.';
  };
  const needs = NEEDS.map(([need, label]) => {
    const b = by(need);
    return {
      need,
      label,
      met: b.length > 0,
      by: b,
      remedy: b.length ? null : remedy(need),
    };
  });
  const targets =
    ((isPointer(device) || isTouch(device)) && device.display !== null) ||
    focusMover(device) ||
    isVoice(device);
  let screenOk;
  let screenReach;
  if (!device.inputs.length)
    [screenOk, screenReach] = [true, 'no input: a read-only display'];
  else if (targets)
    [screenOk, screenReach] = [
      true,
      'targeted: the device points at, steps to or names elements',
    ];
  else {
    const [a, n, b] = ['activate', 'move-focus', 'dismiss'].map(k =>
      intent(device, k),
    );
    const yes = x => (x ? 'yes' : 'no');
    [screenOk, screenReach] = [
      a && n && b,
      `sequential: accept ${yes(a)}, next ${yes(n)}, back ${yes(b)}`,
    ];
  }
  const notes = [];
  if (!device.display && !device.audio)
    notes.push('No display and no audio: nothing can present a component.');
  else if (!device.display)
    notes.push('Screenless: components present by speech only.');
  const cells = [];
  for (const b of blocks) {
    if (
      b.kind !== 'component' ||
      typeof b.name !== 'string' ||
      b.value === undefined
    )
      continue;
    const c = b.value;
    const f = floor(device, c, path(c, 'uses') !== undefined, rules);
    const p = pair(device, c, rules);
    cells.push({
      component: b.name,
      reach: f.reach,
      floor: f.met,
      absent: f.absent,
      complete: p.every(x => x.picks.length > 0),
      picks: p.map(x => ({
        slot: x.slot,
        pick: x.picks[0] ?? null,
        picks: x.picks,
        trace: x.trace,
      })),
      missing: p
        .filter(x => !x.picks.length)
        .map(x => ({
          slot: x.slot,
          why: x.trace.filter(t => t.startsWith('drop')),
        })),
    });
  }
  const floorOk = screenOk && cells.every(c => c.floor !== false);
  return {
    floor_ok: floorOk,
    screen_reach: screenReach,
    needs,
    notes,
    cells,
    rules: rules.source,
  };
}

export const COMPONENTS = [
  'Button',
  'TextInput',
  'Dialog',
  'BottomSheet',
  'Slider',
];
const FACETS = {
  pointer: ['none', 'fine', 'coarse'],
  keys: ['none', '2d'],
  buttons: ['none', 'select', 'select+back'],
  rotary: ['0', '1'],
  voice: ['0', '1'],
  scanning: ['0', '1'],
  screen: [
    'none',
    'small-round',
    'small-square',
    'phone',
    'desktop',
    'large-far',
    'see-through',
  ],
};
const SCREENS = {
  'small-round': ['round', 396, 396, 33, 30, 'emissive'],
  'small-square': ['rect', 200, 200, 30, 35, 'reflective'],
  phone: ['rect', 390, 844, 70, 30, 'emissive'],
  desktop: ['rect', 1440, 900, 330, 60, 'emissive'],
  'large-far': ['rect', 1920, 1080, 1210, 300, 'emissive'],
  'see-through': ['rect', 600, 600, 20, 100, 'additive'],
};

/** The explorer's device for one facet choice. */
export function explorerDevice([
  pointer,
  keys,
  buttons,
  rotary,
  voice,
  scanning,
  screen,
]) {
  const inputs = [];
  if (pointer === 'fine')
    inputs.push({id: 'mouse', kind: 'pointer', precision: 'fine', hover: true});
  if (pointer === 'coarse')
    inputs.push({
      id: 'touch',
      kind: 'pointer',
      precision: 'coarse',
      hover: false,
    });
  if (keys === '2d') inputs.push({id: 'arrow keys', kind: 'stepped', dims: 2});
  if (buttons !== 'none')
    inputs.push({id: 'select button', kind: 'press', role: 'select'});
  if (buttons === 'select+back')
    inputs.push({id: 'back button', kind: 'press', role: 'back'});
  if (rotary === '1') inputs.push({id: 'dial', kind: 'rotary'});
  if (voice === '1') inputs.push({id: 'voice', kind: 'voice'});
  if (scanning === '1') inputs.push({id: 'switch', kind: 'scanning'});
  const s = SCREENS[screen];
  const display = s
    ? {
        shape: s[0],
        width: s[1],
        height: s[2],
        width_mm: s[3],
        viewing_cm: s[4],
        light: s[5],
        color: 'full',
        refresh: 'fast',
      }
    : null;
  return profile({name: 'Explorer device', inputs, display, audio: true});
}

/** Each distinct value once, by index. */
class Table {
  items = [];
  index = new Map();
  id(value) {
    const key = stringify(value);
    let id = this.index.get(key);
    if (id === undefined) {
      id = this.items.length;
      this.index.set(key, id);
      this.items.push(value);
    }
    return id;
  }
}

/**
 * The explorer's table: every device in the facet grid against
 * `COMPONENTS`, with repeated strings, choices, cells and device results
 * stored once and referred to by index.
 * @param {{kind: string, name?: string, value: unknown}[]} blocks
 * @returns {string} JSON text
 */
export function explorerTable(blocks) {
  const rules = rulesFrom(blocks);
  const strings = new Table();
  const choices = new Table();
  const cells = new Table();
  const wholes = new Table();
  const texts = v =>
    Array.isArray(v)
      ? v.map(t => strings.id(t))
      : v === null || v === undefined
        ? []
        : [strings.id(v)];
  const one = v => strings.id(v === undefined ? null : v);
  const devices = new Map();
  const grid = Object.values(FACETS);
  const walk = (prefix, depth) => {
    if (depth === grid.length) {
      const dev = explorerDevice(prefix);
      const a = analyze(dev, blocks, rules);
      const ids = COMPONENTS.map(name => {
        const cell = a.cells.find(c => c.component === name);
        if (!cell) throw new Error(`no block for ${name}`);
        const picks = cell.picks.map(p =>
          choices.id({
            slot: one(p.slot),
            pick: one(p.pick),
            trace: texts(p.trace),
          }),
        );
        const missing = cell.missing.map(m => ({
          slot: one(m.slot),
          why: texts(m.why),
        }));
        return cells.id({
          component: one(cell.component),
          reach: one(cell.reach),
          floor: cell.floor,
          complete: cell.complete,
          choices: picks,
          missing,
        });
      });
      const needs = a.needs.map(n => ({
        need: one(n.need),
        met: n.met,
        by: texts(n.by),
        remedy: one(n.remedy),
      }));
      const whole = wholes.id({
        floor_ok: needs.every(n => n.met === true),
        screen_reach: one(a.screen_reach),
        needs,
        notes: texts(a.notes),
      });
      devices.set(prefix.join('|'), {c: ids, d: whole});
      return;
    }
    for (const v of grid[depth]) walk([...prefix, v], depth + 1);
  };
  walk([], 0);
  return stringify({
    source: {
      contracts: 'contract blocks in docs',
      op: 'internal/device-sim/explorer.mjs',
    },
    facets: FACETS,
    components: COMPONENTS,
    devices,
    strings: strings.items,
    choices: choices.items,
    cells: cells.items,
    whole: wholes.items,
  });
}
