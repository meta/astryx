// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Contract block validation.
 * @input Every fenced `astryx` block in the knowledge records under `docs/`,
 *   and `docs/schemas/contract/v1.json`.
 * @output Schema problems and cross-reference problems, one line each.
 * @position Guardrail for `architecture:component-contracts`; runs beside
 *   `check:knowledge`.
 */

/* global console, process */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parse as parseYaml} from 'yaml';
import {validate} from './lib/json-schema-subset.mjs';
import {parseKnowledgeFrontmatter} from './lib/knowledge-frontmatter.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(HERE, '..');
const SCHEMA_PATH = 'docs/schemas/contract/v1.json';
// An `astryx` fence opens with three or more backticks or tildes at any
// indent. As in CommonMark, it closes on a line of the same character, at
// least as long, indented at most three spaces more than the opener.
const OPEN = /^([ \t]*)(`{3,}|~{3,})astryx[ \t]*$/;
const HAS_FENCE = /^[ \t]*(?:`{3,}|~{3,})astryx[ \t]*$/m;
const ROW_ID = /^(?:(?:FR|AR|AV|ORD|PR|INV|OQ)[0-9]+[a-z]?|DEC-[0-9]+)$/;
const KINDS = ['component', 'module', 'shared', 'platform', 'pairing', 'axes'];
// A source a rule may read: a prop, a module field, or a constant. A module
// block reads only its own ports, as `prop.<port>`, and constants.
const MODULE_SOURCE = /^(?:prop\.[A-Za-z][\w-]*(?:\.[\w-]+)*|const:.*)$/;
const WORD_TYPES = new Set([
  'text',
  'string',
  'boolean',
  'number',
  'integer',
  'content',
  'icon',
  'destination',
  'length',
  'checked',
  'host-data',
]);
const SOURCE =
  /^(?:prop\.[A-Za-z][\w-]*(?:\.[\w-]+)*|module\.[A-Za-z][\w-]*\.[\w-]+|const:.*)$/;

/** Every row id a record defines: table rows and bold list items. */
export function recordRowIds(text) {
  const ids = new Set();
  for (const m of text.matchAll(/^\|\s*([A-Z]+-?[0-9]+[a-z]?)\s*\|/gm))
    ids.add(m[1]);
  for (const m of text.matchAll(/^\s*-\s+\*\*([A-Z]+-?[0-9]+[a-z]?)\b/gm))
    ids.add(m[1]);
  for (const m of text.matchAll(/^#{2,4}\s+([A-Z]+-?[0-9]+[a-z]?)\b/gm))
    ids.add(m[1]);
  return new Set([...ids].filter(id => ROW_ID.test(id)));
}

/** The blocks in one record, each with its line for messages. */
export function recordBlocks(text, file) {
  const blocks = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const open = OPEN.exec(lines[i]);
    if (!open) continue;
    const where = `${file}:${i + 1}`;
    const indent = open[1].length;
    const fence = open[2];
    const close = new RegExp(
      `^ {0,${indent + 3}}${fence[0] === '`' ? '`' : '~'}{${fence.length},}[ \\t]*$`,
    );
    let end = i + 1;
    while (end < lines.length && !close.test(lines[end])) end += 1;
    if (end === lines.length) {
      blocks.push({where, error: 'the astryx fence never closes'});
      break;
    }
    const body = lines
      .slice(i + 1, end)
      .map(l => (l.startsWith(open[1]) ? l.slice(indent) : l))
      .join('\n');
    i = end;
    let value;
    try {
      // `uniqueKeys` makes a key written twice an error, so a prop or a
      // part declared twice never silently replaces the first.
      value = parseYaml(body, {uniqueKeys: true});
    } catch (error) {
      blocks.push({
        where,
        error: `does not parse: ${error.message.split('\n')[0]}`,
      });
      continue;
    }
    blocks.push({where, value});
  }
  return blocks;
}

/** Why a prop type is not one the vocabulary names, or null when it is. A
 * platform record may also use `runtime(<text>)`, a platform-only type. */
export function typeProblem(type, {runtime = false} = {}) {
  const t = String(type).trim();
  if (WORD_TYPES.has(t)) return null;
  if (runtime && /^runtime\([\s\S]+\)$/.test(t)) return null;
  const call = /^([a-z][a-z-]*)([[({])([\s\S]*)([\])}])$/.exec(t);
  if (!call) return `"${t}" is not a type`;
  const [, name, openBracket, inner, closeBracket] = call;
  const pairs = {'[': ']', '(': ')', '{': '}'};
  if (pairs[openBracket] !== closeBracket) return `"${t}" is not a type`;
  const args = splitTop(inner);
  const one = a => typeProblem(a, {runtime});
  const all = list => list.map(one).find(Boolean) ?? null;
  const word = a => /^[A-Za-z0-9_.-]+$/.test(a);
  switch (`${name}${openBracket}`) {
    case 'enum[':
    case 'open-enum[':
      return args.length && args.every(word)
        ? null
        : `"${t}" lists a value that is not a word`;
    case 'number-set[':
      return args.length && args.every(a => /^-?[0-9]+(\.[0-9]+)?$/.test(a))
        ? null
        : `"${t}" lists a value that is not a number`;
    case 'list[':
      return args.length === 1 ? all(args) : `"${t}" takes one type`;
    case 'union[':
    case 'tuple[':
      return args.length >= 2 ? all(args) : `"${t}" takes two or more types`;
    case 'record{':
      for (const field of args) {
        const m = /^([A-Za-z][\w-]*)\??:([\s\S]+)$/.exec(field);
        if (!m) return `"${t}" has a field that is not name:type`;
        const p = one(m[2]);
        if (p) return p;
      }
      return args.length ? null : `"${t}" has no fields`;
    case 'callback(': {
      // `callback(T awaitable preventable)`: the type first, then its flags.
      const text = inner.trim();
      if (!text) return null;
      const space = topLevelSpace(text);
      const head = space < 0 ? text : text.slice(0, space);
      const flags = space < 0 ? [] : text.slice(space).trim().split(/\s+/);
      const known = new Set(['awaitable', 'preventable']);
      if (!flags.every(f => known.has(f))) return `"${t}" has an unknown flag`;
      return known.has(head) ? null : one(head);
    }
    case 'function(': {
      const arrow = topLevelArrow(inner);
      if (arrow < 0) return `"${t}" has no return type`;
      const params = splitTop(inner.slice(0, arrow));
      return all([...params, inner.slice(arrow + 2)]);
    }
    case 'named(': {
      const m = /^([A-Z][A-Za-z0-9]*):([\s\S]+)$/.exec(inner.trim());
      return m ? one(m[2]) : `"${t}" is not Name:type`;
    }
    default:
      return `"${t}" is not a type`;
  }
}

/** The index of the first space outside any bracket, or -1. */
function topLevelSpace(text) {
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    if ('[({'.includes(text[i])) depth += 1;
    else if ('])}'.includes(text[i])) depth -= 1;
    else if (/\s/.test(text[i]) && depth === 0) return i;
  }
  return -1;
}

/** The index of the first `->` outside any bracket, or -1. */
function topLevelArrow(text) {
  let depth = 0;
  for (let i = 0; i < text.length - 1; i += 1) {
    if ('[({'.includes(text[i])) depth += 1;
    else if ('])}'.includes(text[i])) depth -= 1;
    else if (text[i] === '-' && text[i + 1] === '>' && depth === 0) return i;
  }
  return -1;
}

/** Splits a list at the commas outside any bracket. */
function splitTop(text) {
  const out = [];
  let depth = 0;
  let current = '';
  for (const ch of text) {
    if ('[({'.includes(ch)) depth += 1;
    if ('])}'.includes(ch)) depth -= 1;
    if (ch === ',' && depth === 0) {
      out.push(current.trim());
      current = '';
    } else current += ch;
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

/** Problems with the prop types in a set of props. */
function typeProblems(where, label, props, options) {
  const say = [];
  for (const [name, def] of Object.entries(props ?? {})) {
    if (!def || typeof def !== 'object' || def.type == null) continue;
    const p = typeProblem(def.type, options);
    if (p) say.push(`${where}: ${label} "${name}" type ${p}`);
  }
  return say;
}

/** The kind of a block: the one kind key it carries. */
function kindOf(value) {
  return KINDS.find(k => value && typeof value === 'object' && k in value);
}

/** Every record under docs/ that holds a block. */
function findRecords(root) {
  const out = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.md')) {
        const text = fs.readFileSync(full, 'utf8');
        if (HAS_FENCE.test(text))
          out.push({file: path.relative(root, full), text});
      }
    }
  };
  walk(path.join(root, 'docs'));
  return out;
}

/** Shared base props every core contract has (spec:AST-082 FR7, INV6a). */
const BASE_PROPS = ['id', 'isHidden'];

/** What a rule in a component block may read: its props, the shared sets
 * it takes, and the context fields it reads under its own names. */
function readable(block, shared) {
  const names = new Set([...BASE_PROPS, ...sharedProps(block, shared).keys()]);
  for (const n of Object.keys(block.props ?? {}))
    if (n !== '_use') names.add(n);
  for (const fields of Object.values(block.reads ?? {})) {
    if (fields && typeof fields === 'object')
      for (const local of Object.values(fields)) names.add(local);
  }
  return names;
}

/** The props a block takes through `_use`, from each set and the sets it
 * takes in turn, by name. */
function sharedProps(block, shared, seen = new Set()) {
  const props = new Map();
  for (const set of [].concat(block.props?._use ?? [])) {
    if (seen.has(set)) continue;
    seen.add(set);
    const s = shared.get(set);
    if (!s) continue;
    for (const [n, def] of sharedProps(s, shared, seen)) props.set(n, def);
    for (const [n, def] of Object.entries(s.props ?? {}))
      if (n !== '_use') props.set(n, def);
  }
  return props;
}

/** Every source a condition reads: the value of `set` and `unset`, the
 * first item of `is`, and the sources of `all`, `any` and `not`. */
function sources(cond) {
  if (Array.isArray(cond)) return cond.flatMap(sources);
  if (!cond || typeof cond !== 'object') return [];
  const out = [];
  for (const [op, arg] of Object.entries(cond)) {
    if ((op === 'set' || op === 'unset') && typeof arg === 'string')
      out.push(arg);
    else if (op === 'is' && Array.isArray(arg) && typeof arg[0] === 'string')
      out.push(arg[0]);
    else if (op === 'all' || op === 'any' || op === 'not')
      out.push(...sources(arg));
  }
  return out;
}

/** The sources a written condition names, such as `when prop.isHidden`. */
function writtenSources(text) {
  return String(text).match(/\b[a-z]+\.[A-Za-z][\w.-]*/g) ?? [];
}

/** Cross-reference problems in one component block. */
function checkComponent(b, ctx) {
  const say = [];
  const c = b.value;
  const where = b.where;
  const parts = c.parts ?? {};
  const names = readable(c, ctx.shared);
  const uses = c.uses ?? {};
  const has = src => {
    const [kind, name] = src.split('.');
    if (kind === 'prop') return names.has(name);
    if (kind === 'module') return name in uses;
    return src.startsWith('const:');
  };
  say.push(
    ...timerProblems(`${where}: component "${c.component}"`, c.timers, names),
  );
  // Says what is wrong with a source, or nothing when it resolves.
  const problem = (src, what) => {
    if (typeof src !== 'string' || !SOURCE.test(src))
      return `${where}: ${what} reads ${src}, which is not a prop, module or const source`;
    if (!has(src))
      return `${where}: ${what} reads ${src}, which this component does not have`;
    if (src.startsWith('module.')) {
      const [, name, field] = src.split('.');
      const m = ctx.modules.get(name);
      if (m && !(field in (m.ports ?? {})))
        return `${where}: ${what} reads ${src}, which module "${name}" does not have`;
    }
    return null;
  };
  const check = (src, what) => {
    const p = problem(src, what);
    if (p) say.push(p);
  };

  say.push(...typeProblems(where, 'prop', c.props));
  if (ctx.recordComponent && c.component !== ctx.recordComponent) {
    say.push(
      `${where}: describes ${c.component}, but the record is ${ctx.recordComponent}'s`,
    );
  }
  for (const set of [].concat(c.props?._use ?? [])) {
    if (!ctx.shared.has(set))
      say.push(
        `${where}: props take the shared set "${set}", which no shared block declares`,
      );
  }
  for (const r of c.cites ?? []) {
    if (!ctx.rows.has(r))
      say.push(`${where}: cites ${r}, which this record does not define`);
  }
  for (const [id, con] of Object.entries(c.constraints ?? {})) {
    if (con?.rule && !ctx.rows.has(con.rule))
      say.push(
        `${where}: constraint "${id}" cites ${con.rule}, which this record does not define`,
      );
  }

  const reflected = new Set();
  for (const [name, part] of Object.entries(parts)) {
    for (const [state, cond] of Object.entries(part?.reflects ?? {})) {
      reflected.add(state);
      for (const src of sources(cond)) {
        const p = problem(src, `part "${name}" reflects ${state} and`);
        if (p)
          say.push(
            p.includes('this component does not have')
              ? `${where}: part "${name}" reflects ${state} from ${src}, which this component does not have`
              : p,
          );
      }
    }
    for (const [element, cond] of Object.entries(part?.element ?? {}))
      for (const src of sources(cond))
        check(src, `part "${name}" is ${element} when it`);
    if (part?.filled_by && !names.has(part.filled_by)) {
      say.push(
        `${where}: part "${name}" is filled by "${part.filled_by}", which this component does not have`,
      );
    }
    for (const [attr, src] of Object.entries(part?.data ?? {}))
      check(src, `part "${name}" marks ${attr} and`);
    if (part?.role_by) check(part.role_by.source, `part "${name}" role`);
  }
  for (const src of writtenSources(c.outcome?.reachable ?? ''))
    check(src, 'outcome.reachable');
  for (const [context, fields] of Object.entries(c.provides ?? {})) {
    if (!fields || typeof fields !== 'object') continue;
    for (const [field, from] of Object.entries(fields)) {
      const src =
        String(from).includes('.') || String(from).startsWith('const:')
          ? from
          : `prop.${from}`;
      const p = problem(src, `provides ${context}.${field} and`);
      if (p)
        say.push(
          p.includes('this component does not have')
            ? `${where}: provides ${context}.${field} from ${src}, which this component does not have`
            : p,
        );
    }
  }
  for (const [id, con] of Object.entries(c.constraints ?? {}))
    for (const s of con?.satisfiers ?? [])
      for (const src of sources(s?.when))
        check(src, `constraint "${id}" satisfier`);

  // States are derived from what the parts reflect; a stated one adds to them.
  for (const s of c.outcome?.states ?? []) {
    if (reflected.has(s))
      say.push(
        `${where}: outcome.states repeats "${s}", which a part already reflects`,
      );
  }

  for (const [module, use] of Object.entries(uses)) {
    const m = ctx.modules.get(module);
    if (!m) {
      say.push(
        `${where}: uses module "${module}", which no module block declares`,
      );
    }
    if (use?.part && !(use.part in parts)) {
      say.push(
        `${where}: module "${module}" runs on part "${use.part}"; the parts are ${Object.keys(parts).join(', ') || 'none'}`,
      );
    }
    for (const [port, src] of Object.entries(use?.bind ?? {})) {
      if (m && !(port in (m.ports ?? {}))) {
        say.push(
          `${where}: module "${module}" has no port "${port}"; its ports are ${Object.keys(m.ports ?? {}).join(', ')}`,
        );
      }
      const p = problem(src, `module "${module}" binds "${port}" and`);
      if (p)
        say.push(
          p.includes('this component does not have')
            ? `${where}: module "${module}" binds "${port}" to ${src}, which this component does not have`
            : p,
        );
    }
    for (const [event, part] of Object.entries(use?.event_parts ?? {})) {
      if (m && !(event in (m.events ?? {})))
        say.push(
          `${where}: module "${module}" has no event "${event}"; its events are ${Object.keys(m.events ?? {}).join(', ') || 'none'}`,
        );
      if (!(part in parts))
        say.push(
          `${where}: module "${module}" lands ${event} on part "${part}", which this component does not have`,
        );
    }
  }

  // A platform only adds: its props never shadow a portable prop.
  const portable = sharedProps(c, ctx.shared);
  for (const [n, def] of Object.entries(c.props ?? {}))
    if (n !== '_use') portable.set(n, def);
  for (const [platform, rec] of ctx.platforms) {
    for (const [name, def] of Object.entries(rec.props ?? {})) {
      const own = portable.get(name);
      const scoped = Array.isArray(def.components)
        ? def.components.includes(c.component)
        : true;
      if (own && own.class !== 'web' && scoped)
        say.push(
          `${where}: prop "${name}" is portable here and also a ${platform} platform prop; a platform only adds`,
        );
    }
  }
  return say;
}

/** A record's `kind` and `id`, read by the knowledge check's own reader. */
function recordIdentity(text) {
  const {frontmatter} = parseKnowledgeFrontmatter(text);
  const field = name => String(frontmatter.get(name) ?? '');
  return {kind: field('kind'), id: field('id')};
}

/**
 * Why a block may not live in this record, or null when it may (INV1). A
 * component block lives in its component's spec record, or in the module
 * record named for it. A module block lives in the record that owns its
 * behavior: the component record of the one component that uses it, the
 * family, architecture or system spec that owns a shared behavior, or its own
 * module record, which names it as the record's id does. A shared block lives
 * in a family record, and a platform block in the record whose id names that
 * platform.
 */
const MODULE_OWNERS = new Set([
  'component',
  'module',
  'family',
  'architecture',
  'system-spec',
]);
function placement(kind, value, record) {
  const name = String(value?.[kind] ?? '');
  const names = new RegExp(
    `(?:^|[:/-])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
  );
  const lastSegment = record.id.split(/[:/]/).pop();
  if (
    kind === 'component' &&
    record.kind !== 'component' &&
    !(record.kind === 'module' && lastSegment === name)
  )
    return `the component block belongs in its component's spec record, not a ${record.kind || 'record without a kind'}`;
  if (kind === 'module' && !MODULE_OWNERS.has(record.kind))
    return `the module block belongs in the record that owns its behavior, not a ${record.kind || 'record without a kind'}`;
  if (kind === 'module' && record.kind === 'module' && lastSegment !== name)
    return `a module record holds only its own module block; ${record.id} is not module "${name}"'s`;
  if (kind === 'shared' && record.kind !== 'family')
    return `the shared block belongs in a family record, not a ${record.kind || 'record without a kind'}`;
  if ((kind === 'pairing' || kind === 'axes') && record.kind !== 'system-spec')
    return `the ${kind} block belongs in the system spec that owns resolution, not a ${record.kind || 'record without a kind'}`;
  if (kind === 'platform' && !names.test(record.id))
    return `the platform block belongs in its platform's own record; ${record.id || 'this record'} does not name platform "${name}"`;
  return null;
}

/** Cross-reference problems in one shared block: every set it takes exists. */
function checkShared(b, shared) {
  const say = [...typeProblems(b.where, 'prop', b.value.props)];
  for (const set of [].concat(b.value.props?._use ?? [])) {
    if (!shared.has(set))
      say.push(
        `${b.where}: shared set "${b.value.shared}" takes "${set}", which no shared block declares`,
      );
  }
  return say;
}

/** Timer problems: a duration or deadline read from a prop resolves (INV3). */
function timerProblems(label, timers, names) {
  const say = [];
  for (const [name, timer] of Object.entries(timers ?? {})) {
    const m = /^(?:until:)?prop\.([A-Za-z][\w-]*)$/.exec(String(timer?.after));
    if (m && !names.has(m[1]))
      say.push(
        `${label}: timer "${name}" waits on prop.${m[1]}, which it does not have`,
      );
  }
  return say;
}

/** Axis problems: every axis, value, role and candidate a rule, region or role use names exists. */
function axisRuleProblems(label, rules, dims) {
  const say = [];
  for (const r of rules ?? []) {
    const dim = dims?.[r.axis];
    if (!dim) {
      say.push(
        `${label}: a rule names axis "${r.axis}", which the axes block does not declare`,
      );
      continue;
    }
    for (const v of [
      ...(r.require ?? []),
      ...(r.forbid ?? []),
      ...(r.prefer ?? []),
    ])
      if (!(v in (dim.values ?? {})))
        say.push(
          `${label}: a rule on axis "${r.axis}" names value "${v}", which that axis does not have`,
        );
  }
  return say;
}

function checkAxes(b, pairing) {
  const a = b.value;
  const dims = a.dimensions ?? {};
  const say = axisRuleProblems(b.where, a.rules, dims);
  for (const [role, def] of Object.entries(a.roles ?? {}))
    for (const axis of def.axes ?? [])
      if (!(axis in dims))
        say.push(
          `${b.where}: role "${role}" decides axis "${axis}", which the axes block does not declare`,
        );
  for (const [slot, def] of Object.entries(a.slots ?? {})) {
    if (pairing && !(slot in (pairing.slots ?? {})))
      say.push(`${b.where}: slot "${slot}" is not a pairing slot`);
    for (const axis of def.axes ?? [])
      if (!(axis in dims))
        say.push(
          `${b.where}: slot "${slot}" is decided by axis "${axis}", which the axes block does not declare`,
        );
  }
  for (const [cand, region] of Object.entries(a.regions ?? {})) {
    if (pairing && !(cand in (pairing.candidates ?? {})))
      say.push(`${b.where}: region "${cand}" is not a pairing candidate`);
    for (const part of [region, ...(region?.or ?? [])])
      for (const [axis, values] of Object.entries(part ?? {})) {
        if (axis === 'or') continue;
        if (!(axis in dims)) {
          say.push(
            `${b.where}: region "${cand}" names axis "${axis}", which the axes block does not declare`,
          );
          continue;
        }
        for (const v of values)
          if (!(v in (dims[axis].values ?? {})))
            say.push(
              `${b.where}: region "${cand}" names value "${v}" of axis "${axis}", which that axis does not have`,
            );
      }
  }
  return say;
}

function componentAxisProblems(b, axes) {
  const c = b.value;
  if (!c.axes) return [];
  const label = `${b.where}: component "${c.component}"`;
  if (!axes) return [`${label} lists axes, but no axes block exists`];
  const say = [];
  const offered = new Set(
    Object.keys(c.offers ?? {}).map(slot => axes.slots?.[slot]?.label),
  );
  for (const use of c.axes) {
    if (!(use.role in (axes.roles ?? {})))
      say.push(
        `${label} resolves role "${use.role}", which the axes block does not declare`,
      );
    if (!offered.has(use.label))
      say.push(
        `${label} resolves "${use.label}", which labels no slot it offers`,
      );
    for (const [axis, values] of Object.entries(use.allow ?? {})) {
      const dim = axes.dimensions?.[axis];
      if (!dim)
        say.push(
          `${label} allows axis "${axis}", which the axes block does not declare`,
        );
      else
        for (const v of values)
          if (!(v in (dim.values ?? {})))
            say.push(
              `${label} allows value "${v}" of axis "${axis}", which that axis does not have`,
            );
    }
    say.push(...axisRuleProblems(label, use.rules, axes.dimensions));
  }
  return say;
}

/** Pairing problems: each candidate's slot is a declared slot. */
function checkPairing(b) {
  const p = b.value;
  const say = [];
  for (const [name, cand] of Object.entries(p.candidates ?? {})) {
    if (!(cand?.slot in (p.slots ?? {})))
      say.push(
        `${b.where}: candidate "${name}" is in slot "${cand?.slot}", which the pairing block does not declare`,
      );
  }
  return say;
}

/** Offer problems: each offered slot and candidate is in the pairing block (INV3). */
function offerProblems(b, pairing) {
  if (!pairing) return [];
  const say = [];
  const label = `${b.where}: component "${b.value.component}"`;
  for (const [slot, list] of Object.entries(b.value.offers ?? {})) {
    if (!(slot in (pairing.slots ?? {})))
      say.push(
        `${label} offers slot "${slot}", which the pairing block does not declare`,
      );
    for (const cand of [].concat(list ?? []))
      if (!(cand in (pairing.candidates ?? {})))
        say.push(
          `${label} offers "${cand}", which the pairing block does not declare`,
        );
  }
  return say;
}

/** Cross-reference problems in one module block: its parts read only its
 * ports, and each event lands on one of its parts. */
function checkModule(b) {
  const m = b.value;
  const where = b.where;
  const say = [...typeProblems(where, 'port', m.ports)];
  const parts = m.parts ?? {};
  const label = `${where}: module "${m.module}"`;
  const check = (src, what) => {
    if (typeof src !== 'string' || !MODULE_SOURCE.test(src))
      say.push(
        `${label}: ${what} reads ${src}, which is not a prop or const source`,
      );
    else if (src.startsWith('prop.') && !(src.split('.')[1] in (m.ports ?? {})))
      say.push(
        `${label}: ${what} reads ${src}, which this module has no port for`,
      );
  };
  for (const [name, part] of Object.entries(parts)) {
    for (const [state, cond] of Object.entries(part?.reflects ?? {}))
      for (const src of sources(cond))
        check(src, `part "${name}" reflects ${state} and`);
    for (const [element, cond] of Object.entries(part?.element ?? {}))
      for (const src of sources(cond))
        check(src, `part "${name}" is ${element} when it`);
    for (const [attr, src] of Object.entries(part?.data ?? {}))
      check(src, `part "${name}" marks ${attr} and`);
    if (part?.role_by) check(part.role_by.source, `part "${name}" role`);
    if (part?.filled_by && !(part.filled_by in (m.ports ?? {})))
      say.push(
        `${label}: part "${name}" is filled by "${part.filled_by}", which this module has no port for`,
      );
  }
  say.push(
    ...timerProblems(label, m.timers, new Set(Object.keys(m.ports ?? {}))),
  );
  for (const [event, part] of Object.entries(m.events ?? {})) {
    if (!(part in parts))
      say.push(
        `${where}: module "${m.module}" lands ${event} on part "${part}", which it does not have`,
      );
  }
  return say;
}

/** Cross-reference problems in one platform block. */
function checkPlatform(b) {
  const say = [
    ...typeProblems(b.where, 'platform prop', b.value.props, {runtime: true}),
  ];
  const caps = b.value.capabilities ?? {};
  for (const [name, def] of Object.entries(b.value.props ?? {})) {
    if (!(def.needs in caps))
      say.push(
        `${b.where}: prop "${name}" needs "${def.needs}", which this platform does not list as a capability`,
      );
  }
  return say;
}

export function checkContracts(root = DEFAULT_ROOT) {
  const schema = JSON.parse(
    fs.readFileSync(path.join(root, SCHEMA_PATH), 'utf8'),
  );
  const problems = [];
  const all = [];
  for (const {file, text} of findRecords(root)) {
    const rows = recordRowIds(text);
    const record = recordIdentity(text);
    // A component record's id ends in its component's name, as in
    // `component:Button` or `component:swift/Button`.
    const id = record.id.startsWith('component:')
      ? record.id.split(/[:/]/).pop()
      : undefined;
    for (const b of recordBlocks(text, file)) {
      if (b.error) {
        problems.push(`${b.where}: ${b.error}`);
        continue;
      }
      for (const p of validate(schema, b.value))
        problems.push(`${b.where}: ${p}`);
      const misplaced = placement(kindOf(b.value), b.value, record);
      if (misplaced) problems.push(`${b.where}: ${misplaced}`);
      all.push({...b, rows, recordComponent: id});
    }
  }

  const modules = new Map();
  const shared = new Map();
  const platforms = new Map();
  let pairing;
  let axes;
  const seen = new Map();
  for (const b of all) {
    const kind = kindOf(b.value);
    if (!kind) continue;
    const name = b.value[kind];
    const key = `${kind}:${name}`;
    if (seen.has(key))
      problems.push(
        `${b.where}: ${kind} "${name}" is also declared at ${seen.get(key)}`,
      );
    seen.set(key, b.where);
    if (kind === 'module') modules.set(name, b.value);
    if (kind === 'shared') shared.set(name, b.value);
    if (kind === 'platform') platforms.set(name, b.value);
    if (kind === 'pairing') pairing = b.value;
    if (kind === 'axes') axes = b.value;
  }
  for (const b of all) {
    const kind = kindOf(b.value);
    if (kind === 'component')
      problems.push(
        ...checkComponent(b, {
          modules,
          shared,
          platforms,
          rows: b.rows,
          recordComponent: b.recordComponent,
        }),
      );
    if (kind === 'platform') problems.push(...checkPlatform(b));
    if (kind === 'pairing') problems.push(...checkPairing(b));
    if (kind === 'axes') problems.push(...checkAxes(b, pairing));
    if (kind === 'component') problems.push(...componentAxisProblems(b, axes));
    if (kind === 'component') problems.push(...offerProblems(b, pairing));
    if (kind === 'shared') problems.push(...checkShared(b, shared));
    if (kind === 'module') problems.push(...checkModule(b));
  }
  return {blocks: all.length, problems};
}

/** Every parsed contract block under `root`, for tools that read contracts. */
export function readBlocks(root = DEFAULT_ROOT) {
  const out = [];
  for (const {file, text} of findRecords(root)) {
    const record = recordIdentity(text);
    for (const b of recordBlocks(text, file)) {
      if (b.error) continue;
      const kind = kindOf(b.value);
      out.push({
        file,
        where: b.where,
        record: record.id,
        kind,
        name: kind ? b.value[kind] : undefined,
        value: b.value,
      });
    }
  }
  return out;
}

/** Every theme target the component blocks name, with the parts that
 * carry it. The theme validates its rules against this list. */
export function partTargets(root = DEFAULT_ROOT) {
  const targets = {};
  for (const {file, text} of findRecords(root)) {
    for (const b of recordBlocks(text, file)) {
      if (kindOf(b.value) !== 'component') continue;
      for (const [part, def] of Object.entries(b.value.parts ?? {})) {
        if (def?.target)
          (targets[def.target] ??= []).push(`${b.value.component}/${part}`);
      }
    }
  }
  return targets;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rootArg = process.argv.indexOf('--root');
  const root =
    rootArg > 0 ? path.resolve(process.argv[rootArg + 1]) : DEFAULT_ROOT;
  const {blocks, problems} = checkContracts(root);
  for (const p of problems) console.error(p);
  console.log(
    `check:contracts: ${blocks} block(s), ${problems.length} problem(s)`,
  );
  process.exit(problems.length ? 1 : 0);
}
