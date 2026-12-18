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
const FENCE = /^```astryx[ \t]*\n([\s\S]*?)^```[ \t]*$/gm;
const ROW_ID = /^(?:(?:FR|AR|AV|ORD|PR|INV|OQ)[0-9]+[a-z]?|DEC-[0-9]+)$/;
const KINDS = ['component', 'module', 'shared', 'platform'];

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
    let value;
    try {
      // `uniqueKeys` makes a key written twice an error, so a prop or a
      // part declared twice never silently replaces the first.
      value = parseYaml(m[1], {uniqueKeys: true});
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
        if (text.includes('```astryx'))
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
  const names = new Set(
    Object.keys(block.props ?? {}).filter(n => n !== '_use'),
  );
  const use = block.props?._use;
  for (const set of [].concat(use ?? [])) {
    for (const n of Object.keys(shared.get(set)?.props ?? {})) names.add(n);
  }
  for (const fields of Object.values(block.reads ?? {})) {
    if (fields && typeof fields === 'object')
      for (const local of Object.values(fields)) names.add(local);
  }
  return names;
}

/** Every `prop.<name>` and `module.<name>` a condition reads. */
function sources(cond) {
  if (typeof cond === 'string')
    return /^(prop|module)\./.test(cond) ? [cond] : [];
  if (Array.isArray(cond)) return cond.flatMap(sources);
  if (cond && typeof cond === 'object')
    return Object.values(cond).flatMap(sources);
  return [];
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
    return true;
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
        if (!has(src))
          say.push(
            `${where}: part "${name}" reflects ${state} from ${src}, which this component does not have`,
          );
      }
    }
    if (part?.filled_by && !names.has(part.filled_by)) {
      say.push(
        `${where}: part "${name}" is filled by "${part.filled_by}", which this component does not have`,
      );
    }
    for (const src of sources(part?.data ?? {})) {
      if (!has(src))
        say.push(
          `${where}: part "${name}" marks data from ${src}, which this component does not have`,
        );
    }
    if (part?.role_by && !has(part.role_by.source)) {
      say.push(
        `${where}: part "${name}" takes its role from ${part.role_by.source}, which this component does not have`,
      );
    }
  }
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
      if (
        typeof src === 'string' &&
        !has(src) &&
        /^(prop|module)\./.test(src)
      ) {
        say.push(
          `${where}: module "${module}" binds "${port}" to ${src}, which this component does not have`,
        );
      }
    }
    for (const [event, part] of Object.entries(use?.event_parts ?? {})) {
      if (!(part in parts))
        say.push(
          `${where}: module "${module}" lands ${event} on part "${part}", which this component does not have`,
        );
    }
  }

  // A platform only adds: its props never shadow a portable prop.
  for (const [platform, rec] of ctx.platforms) {
    for (const [name, def] of Object.entries(rec.props ?? {})) {
      if (def.components && !def.components.includes(c.component)) continue;
      const own = c.props?.[name];
      if (own && own.class !== 'web')
        say.push(
          `${where}: prop "${name}" is portable here and also a ${platform} platform prop; a platform only adds`,
        );
    }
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
    const id = /^id:\s*component:([A-Z][A-Za-z0-9]*)\s*$/m.exec(text)?.[1];
    for (const b of recordBlocks(text, file)) {
      if (b.error) {
        problems.push(`${b.where}: ${b.error}`);
        continue;
      }
      for (const p of validate(schema, b.value))
        problems.push(`${b.where}: ${p}`);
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
