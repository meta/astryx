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

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(HERE, '..');
const SCHEMA_PATH = 'docs/schemas/contract/v1.json';
// An `astryx` fence of three or more backticks or tildes, at any indent, up
// to a closing fence of the same character, at least as long, at that indent.
const FENCE = /^([ \t]*)(`{3,}|~{3,})astryx[ \t]*\n([\s\S]*?)^\1\2\2*[ \t]*$/gm;
const HAS_FENCE = /^[ \t]*(?:`{3,}|~{3,})astryx[ \t]*$/m;
const ROW_ID = /^(?:(?:FR|AR|AV|ORD|PR|INV|OQ)[0-9]+[a-z]?|DEC-[0-9]+)$/;
const KINDS = ['component', 'module', 'shared', 'platform'];
// A source a rule may read: a prop, a module field, or a constant.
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
  for (const m of text.matchAll(FENCE)) {
    const line = text.slice(0, m.index).split('\n').length;
    const where = `${file}:${line}`;
    const indent = m[1];
    const body = m[3]
      .split('\n')
      .map(l => (l.startsWith(indent) ? l.slice(indent.length) : l))
      .join('\n');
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

/** What a rule in a component block may read: its props, the shared sets
 * it takes, and the context fields it reads under its own names. */
function readable(block, shared) {
  const names = new Set(sharedProps(block, shared).keys());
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
  // Says what is wrong with a source, or nothing when it resolves.
  const problem = (src, what) => {
    if (typeof src !== 'string' || !SOURCE.test(src))
      return `${where}: ${what} reads ${src}, which is not a prop, module or const source`;
    if (!has(src))
      return `${where}: ${what} reads ${src}, which this component does not have`;
    if (src.startsWith('module.')) {
      const [, name, field] = src.split('.');
      const m = ctx.modules.get(name);
      const fields = new Set(Object.keys(m?.ports ?? {}));
      for (const provided of Object.values(m?.provides ?? {}))
        if (provided && typeof provided === 'object')
          for (const f of Object.keys(provided)) fields.add(f);
      if (m && !fields.has(field))
        return `${where}: ${what} reads ${src}, which module "${name}" does not have`;
    }
    return null;
  };
  const check = (src, what) => {
    const p = problem(src, what);
    if (p) say.push(p);
  };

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
      if (def.components && !def.components.includes(c.component)) continue;
      const own = portable.get(name);
      if (own && own.class !== 'web')
        say.push(
          `${where}: prop "${name}" is portable here and also a ${platform} platform prop; a platform only adds`,
        );
    }
  }
  return say;
}

/** A record's `kind` and `id`, read from its frontmatter. */
function recordIdentity(text) {
  const front = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
  const field = name =>
    new RegExp(`^${name}:\\s*(\\S+)\\s*$`, 'm').exec(front)?.[1] ?? '';
  return {kind: field('kind'), id: field('id')};
}

/**
 * Why a block may not live in this record, or null when it may (INV1). A
 * component block lives in its component's spec record, a module block in
 * its module's record (a module record, or the architecture record of a
 * shared behavior), a shared block in a family record, and a platform block
 * in its platform's architecture record.
 */
function placement(kind, value, record) {
  const name = value?.[kind];
  if (kind === 'component' && record.kind !== 'component')
    return `the component block belongs in its component's spec record, not a ${record.kind || 'record without a kind'}`;
  if (kind === 'module') {
    const own =
      (record.kind === 'module' &&
        record.id.split(/[:/]/).pop() === String(name)) ||
      record.kind === 'architecture';
    if (!own)
      return `the module block belongs in its module's record; ${record.id || 'this record'} is not module "${name}"'s`;
  }
  if (kind === 'shared' && record.kind !== 'family')
    return `the shared block belongs in a family record, not a ${record.kind || 'record without a kind'}`;
  if (kind === 'platform' && record.kind !== 'architecture')
    return `the platform block belongs in its platform's architecture record, not a ${record.kind || 'record without a kind'}`;
  return null;
}

/** Cross-reference problems in one shared block: every set it takes exists. */
function checkShared(b, shared) {
  const say = [];
  for (const set of [].concat(b.value.props?._use ?? [])) {
    if (!shared.has(set))
      say.push(
        `${b.where}: shared set "${b.value.shared}" takes "${set}", which no shared block declares`,
      );
  }
  return say;
}

/** Cross-reference problems in one platform block. */
function checkPlatform(b) {
  const say = [];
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
    const id = /^component:([A-Z][A-Za-z0-9]*)$/.exec(record.id)?.[1];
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
    if (kind === 'shared') problems.push(...checkShared(b, shared));
  }
  return {blocks: all.length, problems};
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
