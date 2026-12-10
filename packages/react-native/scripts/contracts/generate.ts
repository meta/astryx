// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scripts/contracts/generate.ts
 * @input src/<Folder>/<Name>.additions.ts files, the vendored core docs and upstream contract code in upstream/
 * @output src/<Folder>/<Name>.contract.ts for every additions file that names a doc; `--check` diffs instead
 * @position B01 contracts tooling, run through tsx (`npm run contracts`, rn-library.md section 5): typeOverrides
 *   → upstream fromComponentDoc → upstream checkContract (zero errors) → emit-rn. Also fails on drift from an
 *   upstream additions object, on a hand-written contract without its header, on stale generated contracts,
 *   and (with --check) on vendored files that no longer match UPSTREAM.json.
 *   Options: `--src <dir>` and `--upstream <dir>` point the run at other trees (tests use temp fixtures).
 */
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {
  contractConstName,
  emitContract,
  GENERATED_MARK,
  HAND_WRITTEN_MARK,
} from './emit-rn';
import {RN_ONLY_FIELDS} from './rn-additions';
import type {
  ComponentContract,
  NativeAdditions,
  PropSpec,
  RNAdditions,
} from './rn-additions';

const PACKAGE_ROOT = path.resolve(__dirname, '../..');

interface DocProp {
  readonly name: string;
  readonly type?: unknown;
  readonly required?: boolean;
  readonly description?: unknown;
  readonly default?: unknown;
}
interface ComponentDocLike {
  readonly name: string;
  readonly props?: ReadonlyArray<DocProp>;
  readonly components?: ReadonlyArray<{
    readonly name: string;
    readonly props?: ReadonlyArray<DocProp>;
  }>;
}
interface ContractIssue {
  readonly level: 'error' | 'warning';
  readonly rule: string;
  readonly message: string;
}
interface Upstream {
  fromComponentDoc(
    doc: ComponentDocLike,
    additions: NativeAdditions,
  ): ComponentContract;
  checkContract(contract: ComponentContract): ContractIssue[];
  components: ReadonlyMap<string, NativeAdditions>;
  commit: string;
  coreVersion: string;
  /** Vendored path (under upstream/) → its own pin, for files `vendor.mjs --only` re-pinned at another commit. */
  pins: ReadonlyMap<
    string,
    {readonly commit: string; readonly coreVersion: string}
  >;
}

export interface RunOptions {
  readonly src?: string;
  readonly upstream?: string;
  readonly check?: boolean;
}
export interface RunResult {
  /** Package-relative (or src-relative for foreign trees) contract paths written or found current. */
  readonly generated: readonly string[];
  readonly handWritten: readonly string[];
  readonly written: readonly string[];
  readonly removed: readonly string[];
  readonly errors: readonly string[];
}

async function importFile(file: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(file).href)) as Record<string, unknown>;
}

async function loadUpstream(root: string): Promise<Upstream> {
  const contract = path.join(root, 'native/src/contract');
  const from = await importFile(path.join(contract, 'fromComponentDoc.ts'));
  const rules = await importFile(path.join(contract, 'rules.ts'));
  const index = await importFile(
    path.join(root, 'native/src/components/index.ts'),
  );
  const record = JSON.parse(
    fs.readFileSync(path.join(root, 'UPSTREAM.json'), 'utf8'),
  ) as {
    commit: string;
    corePackageVersion: string;
    vendoredFiles?: ReadonlyArray<{
      path: string;
      commit?: string;
      corePackageVersion?: string;
    }>;
  };
  const list = index.NATIVE_COMPONENTS as readonly NativeAdditions[];
  return {
    fromComponentDoc: from.fromComponentDoc as Upstream['fromComponentDoc'],
    checkContract: rules.checkContract as Upstream['checkContract'],
    components: new Map(list.map(entry => [entry.name, entry])),
    commit: record.commit,
    coreVersion: record.corePackageVersion,
    pins: new Map(
      (record.vendoredFiles ?? []).flatMap(file =>
        file.commit !== undefined
          ? [
              [
                file.path,
                {
                  commit: file.commit,
                  coreVersion:
                    file.corePackageVersion ?? record.corePackageVersion,
                },
              ] as const,
            ]
          : [],
      ),
    ),
  };
}

function walk(
  dir: string,
  match: (name: string) => boolean,
  into: string[] = [],
): string[] {
  if (!fs.existsSync(dir)) return into;
  for (const entry of fs
    .readdirSync(dir, {withFileTypes: true})
    .sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, match, into);
    else if (match(entry.name)) into.push(full);
  }
  return into;
}

const posix = (p: string) => p.split(path.sep).join('/');

/** The doc file a `doc.file` names, relative to core's src without `.doc.mjs` (`Stack` means `Stack/Stack`). */
export function docFile(file: string): string {
  return file.includes('/') ? file : `${file}/${file}`;
}

/** Splits on commas at bracket depth zero, ignoring quoted text. */
function splitParams(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quoteChar: string | null = null;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charAt(i);
    if (quoteChar) {
      if (ch === quoteChar) quoteChar = null;
    } else if (ch === "'" || ch === '"') quoteChar = ch;
    else if (text.startsWith('=>', i)) i += 1;
    else if ('([{<'.includes(ch)) depth += 1;
    else if (')]}>'.includes(ch)) depth -= 1;
    else if (ch === ',' && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map(part => part.trim()).filter(Boolean);
}

/** Parameter names of a documented arrow type, e.g. `(value: string, e: ChangeEvent) => void` → [value, e]. */
export function paramNames(typeText: string): string[] {
  const text = typeText.replace(/\s+/g, ' ').trim();
  if (!text.startsWith('(')) return [];
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charAt(i);
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) {
        if (!/^\s*=>/.test(text.slice(i + 1))) return [];
        return splitParams(text.slice(1, i)).map(
          param => /^([A-Za-z_$][\w$]*)\??\s*:/.exec(param)?.[1] ?? '',
        );
      }
    }
  }
  return [];
}

/** A doc `default` as a value, when it is a plain literal or one of the prop's closed values; else undefined. */
export function parseDefault(
  raw: unknown,
  spec: PropSpec | undefined,
): unknown {
  if (raw === undefined || raw === null || !spec) return undefined;
  if (typeof raw !== 'string')
    return typeof raw === 'number' || typeof raw === 'boolean'
      ? raw
      : undefined;
  const text = raw.trim();
  const quoted = /^'([^']*)'$|^"([^"]*)"$|^`([^`$]*)`$/.exec(text);
  if (quoted) return quoted[1] ?? quoted[2] ?? quoted[3];
  if (text === 'true' || text === 'false') return text === 'true';
  if (/^-?\d+(?:\.\d+)?$/.test(text)) return Number(text);
  if (spec.type.kind === 'enum' && spec.type.values.includes(text)) return text;
  return undefined;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (isPlainObject(value)) {
    return `{${Object.keys(value)
      .filter(k => value[k] !== undefined)
      .sort()
      .map(k => `${JSON.stringify(k)}:${stable(value[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * Differences between an RN additions object and the upstream object it must copy (rn-library.md section 4):
 * RN may add `platforms.ios` / `platforms.android` entries and the RN-only fields; entries keyed by a
 * `divergesFromUpstream` prop are exempt. Anything else that differs is drift.
 */
export function upstreamDrift(
  rn: RNAdditions,
  upstream: NativeAdditions,
): string[] {
  const problems: string[] = [];
  const exempt = new Set(Object.keys(rn.divergesFromUpstream ?? {}));
  const rnRecord = rn as unknown as Record<string, unknown>;
  const upRecord = upstream as unknown as Record<string, unknown>;
  const keys = new Set([...Object.keys(upRecord), ...Object.keys(rnRecord)]);
  for (const field of [...keys].sort()) {
    if ((RN_ONLY_FIELDS as readonly string[]).includes(field)) continue;
    const ours = rnRecord[field];
    const theirs = upRecord[field];
    if (field === 'platforms') {
      const ourPlatforms = (ours ?? {}) as Record<
        string,
        Record<string, unknown>
      >;
      const theirPlatforms = (theirs ?? {}) as Record<
        string,
        Record<string, unknown>
      >;
      for (const platform of new Set([
        ...Object.keys(ourPlatforms),
        ...Object.keys(theirPlatforms),
      ])) {
        const mine = ourPlatforms[platform] ?? {};
        const up = theirPlatforms[platform] ?? {};
        for (const prop of new Set([
          ...Object.keys(mine),
          ...Object.keys(up),
        ])) {
          if (exempt.has(prop)) continue;
          if (!(prop in up)) {
            if (platform !== 'ios' && platform !== 'android')
              problems.push(
                `platforms.${platform}.${prop} is added; RN may add only ios/android entries`,
              );
          } else if (stable(mine[prop]) !== stable(up[prop]))
            problems.push(
              `platforms.${platform}.${prop} differs from upstream`,
            );
        }
      }
      continue;
    }
    if (field === 'doc' && ours === undefined && theirs === undefined) continue;
    const strip = (value: unknown): unknown => {
      let result = value;
      if (Array.isArray(value))
        result = value.filter(
          item => !(typeof item === 'string' && exempt.has(item)),
        );
      else if (isPlainObject(value) && field !== 'doc' && field !== 'types') {
        result = Object.fromEntries(
          Object.entries(value).filter(([k]) => !exempt.has(k)),
        );
      }
      // A field that held only divergent entries is the same as an absent one.
      const empty =
        (Array.isArray(result) && result.length === 0) ||
        (isPlainObject(result) && Object.keys(result).length === 0);
      return empty && value !== result ? undefined : result;
    };
    if (stable(strip(ours)) !== stable(strip(theirs)))
      problems.push(`${field} differs from upstream`);
  }
  return problems;
}

function withOverrides(
  doc: ComponentDocLike,
  component: string | undefined,
  overrides: Readonly<Record<string, string>>,
  errors: string[],
): ComponentDocLike {
  const names = Object.keys(overrides);
  if (names.length === 0) return doc;
  const replace = (props: ReadonlyArray<DocProp> | undefined) => {
    const list = props ?? [];
    for (const name of names)
      if (!list.some(prop => prop.name === name))
        errors.push(
          `typeOverrides names "${name}", which the doc does not document`,
        );
    return list.map(prop =>
      prop.name in overrides ? {...prop, type: overrides[prop.name]} : prop,
    );
  };
  if (component == null) return {...doc, props: replace(doc.props)};
  return {
    ...doc,
    components: (doc.components ?? []).map(entry =>
      entry.name === component
        ? {...entry, props: replace(entry.props)}
        : entry,
    ),
  };
}

function documentedProps(
  doc: ComponentDocLike,
  component: string | undefined,
): ReadonlyArray<DocProp> {
  if (component == null) return doc.props ?? [];
  return doc.components?.find(entry => entry.name === component)?.props ?? [];
}

interface Built {
  readonly contractPath: string;
  readonly content?: string;
  readonly handWritten?: boolean;
  readonly errors: string[];
}

/**
 * Names a contract type may not take (rn-library.md section 5, "contract-type collisions"): every catalog name
 * (the manifest copy in src/examples, when present) and every name with an additions file. A folder index
 * re-exports its contracts and its components with `export *`, so a contract type sharing a component's name
 * breaks every TypeScript view (TS2308) — upstream `Selector.ts` declares `types.SelectorOption` beside the
 * catalog part `SelectorOption`.
 */
export function reservedTypeNames(
  srcRoot: string,
  additionsFiles: readonly string[],
): Set<string> {
  const names = new Set(
    additionsFiles.map(file => path.basename(file, '.additions.ts')),
  );
  const manifest = path.join(srcRoot, 'examples', 'manifest.generated.json');
  if (fs.existsSync(manifest)) {
    const parsed = JSON.parse(fs.readFileSync(manifest, 'utf8')) as {
      components?: ReadonlyArray<{name?: unknown}>;
    };
    for (const entry of parsed.components ?? [])
      if (typeof entry.name === 'string') names.add(entry.name);
  }
  return names;
}

/**
 * Emitted names for contract types that collide with a reserved name: `<Type>Data` (core's own name for
 * Selector's option record is `SelectorOptionData`). The contract model keeps the upstream name, so the
 * drift check against the upstream additions object is unaffected; only the emitted TypeScript differs.
 */
export function collisionRenames(
  typeNames: readonly string[],
  reserved: ReadonlySet<string>,
  fail: (message: string) => void,
): Record<string, string> {
  const renames: Record<string, string> = {};
  const declared = new Set(typeNames);
  for (const type of typeNames) {
    if (!reserved.has(type)) continue;
    const emitted = `${type}Data`;
    if (reserved.has(emitted) || declared.has(emitted))
      fail(
        `contract type "${type}" is a catalog name and its rename "${emitted}" is taken too; rename one of them`,
      );
    else renames[type] = emitted;
  }
  return renames;
}

async function buildOne(
  additionsFile: string,
  srcRoot: string,
  upstreamRoot: string,
  upstream: Upstream,
  docCache: Map<string, ComponentDocLike>,
  reserved: ReadonlySet<string> = new Set(),
): Promise<Built> {
  const relative = posix(path.relative(srcRoot, additionsFile));
  const folder = posix(path.dirname(relative));
  const name = path.basename(additionsFile, '.additions.ts');
  const contractPath = path.join(
    path.dirname(additionsFile),
    `${name}.contract.ts`,
  );
  const errors: string[] = [];
  const fail = (message: string) => errors.push(`${relative}: ${message}`);

  const module = await importFile(additionsFile);
  const additions = module.additions as RNAdditions | undefined;
  if (!isPlainObject(additions)) {
    fail('must export `const additions: RNAdditions`');
    return {contractPath, errors};
  }
  if (additions.name !== name)
    fail(`additions.name is "${additions.name}"; the file names "${name}"`);
  if (additions.handle === 'InputHandle' && additions.baseTarget !== 'control')
    fail(
      'handle is only for input fields whose baseTarget is "control" (DECISIONS A6)',
    );
  else if (
    additions.handle !== undefined &&
    additions.handle !== 'InputHandle'
  ) {
    const named = additions.handle as {name?: unknown; doc?: unknown};
    if (
      !isPlainObject(named) ||
      typeof named.name !== 'string' ||
      !/^[A-Z][A-Za-z0-9]*Handle$/.test(named.name) ||
      typeof named.doc !== 'string' ||
      named.doc.trim() === ''
    ) {
      fail(
        "handle is 'InputHandle' or {name: '<Name>Handle', doc: '<what it acts on and offers>'}",
      );
    }
  }

  if (additions.doc === null) {
    if (!additions.contractFrom)
      fail(
        'doc: null needs contractFrom (the core source the hand-written contract was reduced from)',
      );
    if (!fs.existsSync(contractPath))
      fail(`doc: null needs a hand-written ${name}.contract.ts`);
    else {
      const text = fs.readFileSync(contractPath, 'utf8');
      const header = `${HAND_WRITTEN_MARK} ${additions.contractFrom ?? '<contractFrom>'} by A §1.2`;
      // The source header may come first.
      const body = text.replace(
        /^\/\/ Copyright \(c\) Meta Platforms, Inc\. and affiliates\.\n\n?/,
        '',
      );
      if (!body.startsWith(header))
        fail(
          `${name}.contract.ts must start with "${header}" (after the copyright header)`,
        );
      if (!new RegExp(`export const ${contractConstName(name)}\\b`).test(text))
        fail(`${name}.contract.ts must export ${contractConstName(name)}`);
      if (!new RegExp(`export interface ${name}CoreProps\\b`).test(text))
        fail(`${name}.contract.ts must export ${name}CoreProps`);
    }
    return {contractPath, handWritten: true, errors};
  }

  const ref = additions.doc ?? {file: `${folder}/${name}`};
  const docRelative = `core/src/${docFile(ref.file)}.doc.mjs`;
  const docPath = path.join(upstreamRoot, docRelative);
  if (!fs.existsSync(docPath)) {
    fail(
      `no vendored doc upstream/${docRelative} (moved or removed at the pinned commit? re-pin the manifest, upstream-gaps G11)`,
    );
    return {contractPath, errors};
  }
  let doc = docCache.get(docPath);
  if (!doc) {
    doc = (await importFile(docPath)).docs as ComponentDocLike;
    docCache.set(docPath, doc);
  }
  const overrides = additions.typeOverrides ?? {};
  const overrideErrors: string[] = [];
  const effectiveDoc = withOverrides(
    doc,
    ref.component,
    overrides,
    overrideErrors,
  );
  overrideErrors.forEach(fail);

  const upstreamAdditions = upstream.components.get(name);
  if (upstreamAdditions)
    for (const problem of upstreamDrift(additions, upstreamAdditions))
      fail(`drift from upstream components/${name}.ts: ${problem}`);

  // Library-defined named types get an empty placeholder record so upstream fromComponentDoc keeps the props
  // that reference them and checkContract sees a definition; the emitter imports them instead of declaring them.
  const typeImports = additions.typeImports ?? {};
  for (const [type, from] of Object.entries(typeImports)) {
    if (additions.types && type in additions.types)
      fail(`typeImports.${type} is also declared in types; use one`);
    if (
      !/^[A-Za-z0-9_$.-]+(?:\/[A-Za-z0-9_$.-]+)*$/.test(from) ||
      from.split('/').includes('..')
    )
      fail(
        `typeImports.${type} must be a path relative to src/ without "..", e.g. theme/generated/Tokens`,
      );
    else if (
      !['.ts', '.tsx'].some(ext =>
        fs.existsSync(path.join(srcRoot, `${from}${ext}`)),
      )
    )
      fail(
        `typeImports.${type} names src/${from}, which has no .ts or .tsx file`,
      );
  }
  const placeholders = Object.fromEntries(
    Object.keys(typeImports).map(type => [type, {}]),
  );
  const plain: Record<string, unknown> = {
    ...additions,
    doc: ref,
    ...(Object.keys(placeholders).length
      ? {types: {...additions.types, ...placeholders}}
      : {}),
  };
  for (const field of RN_ONLY_FIELDS) delete plain[field];
  let contract: ComponentContract;
  try {
    contract = upstream.fromComponentDoc(
      effectiveDoc,
      plain as unknown as NativeAdditions,
    );
  } catch (error) {
    fail((error as Error).message);
    return {contractPath, errors};
  }
  // docOverrides: a core prop whose doc text describes web behaviour gets the library's own words.
  for (const [prop, text] of Object.entries(additions.docOverrides ?? {})) {
    const spec = contract.core[prop];
    if (spec === undefined)
      fail(
        `docOverrides.${prop} names a prop that is not a core prop of the contract`,
      );
    else if (!(prop in (additions.divergesFromUpstream ?? {})))
      fail(`docOverrides.${prop} needs its reason in divergesFromUpstream`);
    else if (!text.trim()) fail(`docOverrides.${prop} needs words`);
    else
      (contract.core as Record<string, typeof spec>)[prop] = {
        ...spec,
        doc: text,
      };
  }
  // platformDocs: a platform-view prop upstream declares without words gets the library's own.
  for (const [platform, docs] of Object.entries(additions.platformDocs ?? {})) {
    const map = (
      contract.platforms as Record<string, Record<string, PropSpec> | undefined>
    )[platform];
    for (const [prop, text] of Object.entries(docs ?? {})) {
      const spec = map?.[prop];
      if (spec === undefined)
        fail(
          `platformDocs.${platform}.${prop} names a prop that is not in the contract's ${platform} map`,
        );
      else if (spec.doc?.trim())
        fail(
          `platformDocs.${platform}.${prop}: the ${platform} map already documents it`,
        );
      else if (!text.trim())
        fail(`platformDocs.${platform}.${prop} needs words`);
      else
        contract = {
          ...contract,
          platforms: {
            ...contract.platforms,
            [platform]: {...map, [prop]: {...spec, doc: text}},
          },
        };
    }
  }
  // Library-addition props join the core contract after upstream's mapping (they have no doc entry to map).
  const libraryProps = additions.libraryProps ?? {};
  for (const [prop, spec] of Object.entries(libraryProps)) {
    const taken =
      prop in contract.core ||
      contract.webOnly.some(entry => entry.name === prop) ||
      Object.values(contract.platforms).some(
        map => map !== undefined && prop in map,
      );
    if (taken)
      fail(
        `libraryProps.${prop} is already documented by core (or web-only, or a platform prop); use typeOverrides or platforms instead`,
      );
    else if (!(prop in (additions.divergesFromUpstream ?? {})))
      fail(`libraryProps.${prop} needs its reason in divergesFromUpstream`);
    else if (!spec.doc?.trim()) fail(`libraryProps.${prop} needs a doc`);
  }
  const libraryParams: Record<string, readonly string[]> = {};
  if (Object.keys(libraryProps).length) {
    // upstream keeps only sameMeaning names that are core props; a library prop's own sameMeaning reason joins here.
    const kept = Object.keys(libraryProps).filter(
      prop => prop in (additions.sameMeaning ?? {}),
    );
    const specs = Object.fromEntries(
      Object.entries(libraryProps).map(([prop, {params: names, ...spec}]) => {
        if (names?.length) libraryParams[prop] = names;
        return [prop, spec as PropSpec];
      }),
    );
    contract = {
      ...contract,
      core: {...contract.core, ...specs},
      sameMeaning: [...(contract.sameMeaning ?? []), ...kept],
    };
  }
  const numericValues = additions.numericValues ?? {};
  for (const [prop, values] of Object.entries(numericValues)) {
    if (contract.core[prop]?.type.kind !== 'enum')
      fail(
        `numericValues.${prop} names a prop that is not a core enum of the contract`,
      );
    else if (!(prop in (additions.divergesFromUpstream ?? {})))
      fail(`numericValues.${prop} needs its reason in divergesFromUpstream`);
    else if (
      values.length === 0 ||
      values.some(value => !Number.isFinite(value))
    )
      fail(`numericValues.${prop} must list finite numbers`);
  }
  const libraryValues = additions.libraryValues ?? {};
  for (const [prop, values] of Object.entries(libraryValues)) {
    const type = contract.core[prop]?.type;
    if (type?.kind !== 'enum')
      fail(
        `libraryValues.${prop} names a prop that is not a core enum of the contract`,
      );
    else if (!(prop in (additions.divergesFromUpstream ?? {})))
      fail(`libraryValues.${prop} needs its reason in divergesFromUpstream`);
    else if (
      values.length === 0 ||
      values.some(value => typeof value !== 'string' || value === '')
    )
      fail(`libraryValues.${prop} must list names`);
    else
      for (const value of values.filter(item => type.values.includes(item)))
        fail(`libraryValues.${prop} repeats core's value '${value}'`);
  }
  const libraryDefaults = additions.libraryDefaults ?? {};
  for (const [prop, value] of Object.entries(libraryDefaults)) {
    const type = contract.core[prop]?.type;
    if (type?.kind !== 'enum')
      fail(
        `libraryDefaults.${prop} names a prop that is not a core enum of the contract`,
      );
    else if (!(prop in (additions.divergesFromUpstream ?? {})))
      fail(`libraryDefaults.${prop} needs its reason in divergesFromUpstream`);
    else if (
      value !== null &&
      ![...type.values, ...(libraryValues[prop] ?? [])].includes(value)
    )
      fail(`libraryDefaults.${prop} is not one of the prop's values`);
  }
  const elementSlots = additions.elementSlots ?? [];
  for (const prop of elementSlots) {
    if (contract.core[prop]?.type.kind !== 'icon')
      fail(
        `elementSlots names "${prop}", which is not an icon prop of the contract`,
      );
    else if (!(prop in (additions.divergesFromUpstream ?? {})))
      fail(`elementSlots.${prop} needs its reason in divergesFromUpstream`);
  }
  const issues = upstream.checkContract(contract);
  for (const issue of issues.filter(entry => entry.level === 'error'))
    fail(`checkContract: ${issue.message}`);
  const offered = new Set([
    ...Object.keys(contract.core),
    ...Object.keys(contract.platforms.ios ?? {}),
    ...Object.keys(contract.platforms.android ?? {}),
  ]);
  for (const [prop, reason] of Object.entries(
    additions.divergesFromUpstream ?? {},
  )) {
    if (!offered.has(prop))
      fail(
        `divergesFromUpstream names "${prop}", which is not a core, ios or android prop of the contract`,
      );
    if (!reason.trim()) fail(`divergesFromUpstream.${prop} needs a reason`);
  }

  const referenced = new Set<string>();
  const collectNames = (type: PropSpec['type']): void => {
    if (type.kind === 'named') referenced.add(type.name);
    else if (type.kind === 'array') collectNames(type.of);
    else if (type.kind === 'fn') type.args.forEach(collectNames);
    else if (type.kind === 'record')
      Object.values(type.fields).forEach(field => collectNames(field.type));
  };
  for (const map of [
    contract.core,
    contract.platforms.ios ?? {},
    contract.platforms.android ?? {},
    ...Object.values(contract.types),
  ])
    Object.values(map).forEach(spec => collectNames(spec.type));
  for (const type of Object.keys(typeImports))
    if (!referenced.has(type))
      fail(
        `typeImports names "${type}", which no prop of the contract references`,
      );

  const props = documentedProps(effectiveDoc, ref.component);
  const defaults: Record<string, unknown> = {};
  const params: Record<string, readonly string[]> = {};
  for (const prop of props) {
    const value = parseDefault(prop.default, contract.core[prop.name]);
    if (value !== undefined) defaults[prop.name] = value;
    const names = paramNames(String(prop.type ?? ''));
    if (names.length) params[prop.name] = names;
  }
  // A library default (additions.libraryDefaults) replaces core's documented one; `null` drops it (unset has no value of its own).
  for (const [prop, value] of Object.entries(libraryDefaults)) {
    if (value === null) delete defaults[prop];
    else defaults[prop] = value;
  }
  Object.assign(params, libraryParams);
  const depth = folder === '.' ? 0 : folder.split('/').length;
  const typeRenames = collisionRenames(
    Object.keys(contract.types).filter(type => !(type in typeImports)),
    reserved,
    fail,
  );
  const content = emitContract({
    contract,
    docPath: `upstream/${docRelative}`,
    additionsPath: `./${name}.additions.ts`,
    commit: upstream.pins.get(docRelative)?.commit ?? upstream.commit,
    coreVersion:
      upstream.pins.get(docRelative)?.coreVersion ?? upstream.coreVersion,
    defaults,
    paramNames: params,
    divergesFromUpstream: additions.divergesFromUpstream ?? {},
    typeOverrides: overrides,
    libraryProps: Object.keys(libraryProps),
    numericValues,
    libraryValues,
    elementSlots,
    warnings: issues
      .filter(entry => entry.level === 'warning')
      .map(entry => entry.message),
    handle: additions.handle,
    typeImports,
    srcPrefix: depth === 0 ? './' : '../'.repeat(depth),
    typeRenames,
  });
  return {contractPath, content, errors};
}

export async function runContracts(
  options: RunOptions = {},
): Promise<RunResult> {
  const srcRoot = path.resolve(options.src ?? path.join(PACKAGE_ROOT, 'src'));
  const upstreamRoot = path.resolve(
    options.upstream ?? path.join(PACKAGE_ROOT, 'upstream'),
  );
  const errors: string[] = [];
  if (options.check) {
    // Plain-JS sibling; loaded at run time so the TypeScript program does not need its declarations.
    const vendorModule = await importFile(path.join(__dirname, 'vendor.mjs'));
    const checkVendored = vendorModule.checkVendored as (
      root: string,
    ) => string[];
    errors.push(...checkVendored(upstreamRoot));
  }
  const upstream = await loadUpstream(upstreamRoot);
  const docCache = new Map<string, ComponentDocLike>();
  const generated: string[] = [];
  const handWritten: string[] = [];
  const written: string[] = [];
  const removed: string[] = [];
  const display = (file: string) => posix(path.relative(srcRoot, file));
  const produced = new Set<string>();

  const additionsFiles = walk(srcRoot, entry =>
    entry.endsWith('.additions.ts'),
  );
  const reserved = reservedTypeNames(srcRoot, additionsFiles);
  const emitted: Array<{file: string; text: string}> = [];
  for (const file of additionsFiles) {
    const built = await buildOne(
      file,
      srcRoot,
      upstreamRoot,
      upstream,
      docCache,
      reserved,
    );
    errors.push(...built.errors);
    produced.add(built.contractPath);
    if (built.handWritten) {
      handWritten.push(display(built.contractPath));
      continue;
    }
    if (built.content === undefined || built.errors.length) continue;
    generated.push(display(built.contractPath));
    emitted.push({file: built.contractPath, text: built.content});
  }
  // The contracts are written as the repository's Prettier formats them (one batch for the run), and a contract is
  // current when it is exactly that text.
  const prettier = await importFile(path.join(__dirname, '../prettier.mjs'));
  const formatSources = prettier.formatSources as (
    entries: ReadonlyArray<{file: string; text: string}>,
  ) => string[];
  const formatted = formatSources(emitted);
  emitted.forEach(({file}, index) => {
    const content = formatted[index] ?? '';
    const current = fs.existsSync(file)
      ? fs.readFileSync(file, 'utf8')
      : undefined;
    if (current === content) return;
    if (options.check)
      errors.push(
        `${display(file)}: ${current === undefined ? 'missing' : 'out of date'}; run \`npm run contracts\``,
      );
    else {
      fs.writeFileSync(file, content);
      written.push(display(file));
    }
  });
  for (const file of walk(srcRoot, entry => entry.endsWith('.contract.ts'))) {
    if (
      produced.has(file) ||
      !fs.readFileSync(file, 'utf8').startsWith(GENERATED_MARK)
    )
      continue;
    if (options.check)
      errors.push(
        `${display(file)}: generated contract without a ${path.basename(file, '.contract.ts')}.additions.ts; run \`npm run contracts\``,
      );
    else {
      fs.rmSync(file);
      removed.push(display(file));
    }
  }
  return {generated, handWritten, written, removed, errors};
}

async function main(argv: readonly string[]): Promise<void> {
  const option = (name: string) => {
    const index = argv.indexOf(name);
    return index >= 0 ? argv[index + 1] : undefined;
  };
  const check = argv.includes('--check');
  const label = check ? 'contracts:check' : 'contracts';
  const src = option('--src');
  const upstream = option('--upstream');
  const result = await runContracts({
    check,
    ...(src ? {src} : {}),
    ...(upstream ? {upstream} : {}),
  });
  if (result.errors.length) {
    console.error(
      `${label}: FAIL (${result.errors.length})\n  ${result.errors.join('\n  ')}`,
    );
    process.exitCode = 1;
    return;
  }
  const changes = check
    ? ''
    : `; wrote ${result.written.length}, removed ${result.removed.length}`;
  console.log(
    `${label}: PASS (${result.generated.length} generated, ${result.handWritten.length} hand-written${changes})`,
  );
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(
      error instanceof Error ? (error.stack ?? error.message) : String(error),
    );
    process.exitCode = 1;
  });
}
