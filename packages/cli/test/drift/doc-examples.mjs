// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Every doc example type-checks as a TypeScript app with `strict: true`
 * compiles it. Each code example in a component, hook, function or CLI doc is
 * turned into a module the way the doc preview turns it into one, with the
 * package's value exports in scope; a name the example uses but never defines
 * (app data such as `users`) is declared as `any`. The modules compile in
 * memory against package source, so nothing is built or written.
 *
 * @position packages/cli/test/drift — doc example compile check
 */

import * as fs from 'node:fs';
import {createRequire} from 'node:module';
import * as path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {previewableExample} from '../../authoring/example/preview.mjs';
import {integrationExampleScope} from '../../api/integration/example-scope.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../../..');
const ts = createRequire(path.join(REPO, 'package.json'))('typescript');
const babel = createRequire(path.join(REPO, 'packages/cli/package.json'))(
  '@babel/parser',
);

/** Package directory and name of each owner whose doc examples compile. */
const OWNERS = {
  core: {dir: 'packages/core', name: '@astryxdesign/core'},
  lab: {dir: 'packages/lab', name: '@astryxdesign/lab'},
  charts: {dir: 'packages/charts', name: '@astryxdesign/charts'},
  cli: {dir: 'packages/cli', name: '@astryxdesign/cli'},
};
const ROOTS = [
  'packages/core/src',
  'packages/lab/src',
  'packages/charts/src',
  'packages/cli/assets/docs',
  'packages/cli/api',
  'packages/cli/authoring',
  'packages/cli/clients',
  'packages/cli/foundation',
];
const CODE_LANGS = new Set([null, 'tsx', 'ts', 'typescript']);

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => {
    if (
      e.name.startsWith('.') ||
      ['node_modules', 'dist', '__tests__', '__fixtures__'].includes(e.name)
    )
      return [];
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return /\.doc\.mjs$/.test(e.name) ? [p] : [];
  });
}

/**
 * Every code field of every doc under the roots: example code and code
 * blocks, with the doc kind and label that select and name them.
 */
async function codeItems() {
  const items = [];
  for (const file of ROOTS.flatMap(r => walk(path.join(REPO, r)))) {
    const rel = path.relative(REPO, file).split(path.sep).join('/');
    const mod = await import(pathToFileURL(file).href);
    const seen = new Set();
    /** @param {any} node @param {string} at @param {string | undefined} docType */
    const visit = (node, at, docType) => {
      if (!node || typeof node !== 'object' || seen.has(node)) return;
      seen.add(node);
      if (Array.isArray(node)) {
        node.forEach((v, i) => visit(v, `${at}[${i}]`, docType));
        return;
      }
      const type = docType ?? node.type;
      for (const [key, value] of Object.entries(node)) {
        if (key === 'code' && typeof value === 'string') {
          items.push({
            file: rel,
            at: `${at}.code`,
            code: value,
            lang: node.lang ?? node.language ?? null,
            label: node.label ?? node.title ?? null,
            docType: type ?? null,
          });
        } else visit(value, `${at}.${key}`, type);
      }
    };
    for (const [key, value] of Object.entries(mod)) {
      if (key === 'docs' || key === 'doc' || key === 'default')
        visit(value, key, undefined);
    }
  }
  return items;
}

/**
 * Which items an app compiles as TypeScript: examples and TypeScript code
 * blocks. A schema doc's examples are modules an author writes in JavaScript
 * as often as TypeScript (an astryx.config, a codemod), so they are left out,
 * as are the `throws` and prose fields that also carry `code`.
 * @param {any} item
 */
function compiles(item) {
  if (/\.throws\[/.test(item.at) || item.docType === 'schema') return false;
  if (!CODE_LANGS.has(item.lang)) return false;
  return item.lang !== null || /examples\[/.test(item.at);
}

/** @param {string} file */
function ownerOf(file) {
  const pkg = file.split('/')[1];
  return /** @type {keyof typeof OWNERS} */ (pkg in OWNERS ? pkg : 'cli');
}

/**
 * Chart libraries that the visualization recipes import and the CLI package
 * does not install. The compile reads each one's types from the workspace
 * package that installs it, so a recipe that imports it is checked, not left
 * out as unavailable.
 */
const LIBRARY_TYPES = Object.fromEntries(
  Object.entries({
    vega: 'packages/vega/node_modules/vega/index.d.ts',
    'vega-lite': 'packages/vega/node_modules/vega-lite/build/index.d.ts',
    'd3-scale': 'packages/charts/node_modules/@types/d3-scale/index.d.ts',
    'd3-shape': 'packages/charts/node_modules/@types/d3-shape/index.d.ts',
  })
    .filter(([, file]) => fs.existsSync(path.join(REPO, file)))
    .map(([name, file]) => [name, [fs.realpathSync(path.join(REPO, file))]]),
);

const OPTIONS = {
  strict: true,
  jsx: ts.JsxEmit.ReactJSX,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  customConditions: ['source'],
  target: ts.ScriptTarget.ES2022,
  lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
  noEmit: true,
  skipLibCheck: true,
  allowJs: true,
  checkJs: false,
  resolveJsonModule: true,
  esModuleInterop: true,
  types: ['node'],
  paths: LIBRARY_TYPES,
};

/**
 * A compiler host that serves the generated modules from memory.
 * @param {Map<string, string>} files
 */
function memoryHost(files) {
  const host = ts.createCompilerHost(OPTIONS);
  const {fileExists, readFile, getSourceFile} = host;
  host.fileExists = (/** @type {string} */ f) =>
    files.has(f) || fileExists.call(host, f);
  host.readFile = (/** @type {string} */ f) =>
    files.get(f) ?? readFile.call(host, f);
  host.getSourceFile = (
    /** @type {string} */ f,
    /** @type {any} */ lang,
    /** @type {any} */ ...rest
  ) =>
    files.has(f)
      ? ts.createSourceFile(f, files.get(f), lang)
      : getSourceFile.call(host, f, lang, ...rest);
  return host;
}

/**
 * The value exports of a package entry, read from its source.
 * @param {string} fromDir
 * @param {string} specifier
 */
function valueExports(fromDir, specifier) {
  const probe = path.join(fromDir, '__doc_example_exports__.ts');
  const files = new Map([
    [probe, `import * as M from '${specifier}';\nexport {M};\n`],
  ]);
  const program = ts.createProgram([probe], OPTIONS, memoryHost(files));
  const checker = program.getTypeChecker();
  const sym = checker.getSymbolAtLocation(
    program.getSourceFile(probe).statements[0].moduleSpecifier,
  );
  if (!sym) return [];
  return checker
    .getExportsOfModule(sym)
    .filter((/** @type {any} */ s) => {
      const t =
        s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s;
      return (t.flags & ts.SymbolFlags.Value) !== 0;
    })
    .map((/** @type {any} */ s) => s.getName());
}

/** @param {string} code */
function importsOnly(code) {
  try {
    const ast = babel.parse(code, {
      sourceType: 'module',
      plugins: ['jsx', 'typescript'],
      errorRecovery: true,
    });
    const lines = ast.program.body
      .filter((/** @type {any} */ n) => n.type === 'ImportDeclaration')
      .map((/** @type {any} */ n) => code.slice(n.start, n.end));
    return lines.length ? `${lines.join('\n')}\nexport {};\n` : null;
  } catch {
    return null;
  }
}

/**
 * Each workspace package's name and the subpaths its `exports` map lists.
 * @type {Map<string, Set<string>>}
 */
const WORKSPACE_EXPORTS = new Map(
  ['packages', 'packages/themes'].flatMap(root =>
    fs
      .readdirSync(path.join(REPO, root), {withFileTypes: true})
      .filter(e => e.isDirectory())
      .map(e => path.join(REPO, root, e.name, 'package.json'))
      .filter(file => fs.existsSync(file))
      .map(file => {
        const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
        return /** @type {[string, Set<string>]} */ ([
          pkg.name,
          new Set(Object.keys(pkg.exports ?? {'.': null})),
        ]);
      }),
  ),
);

/**
 * Whether a module the compile cannot find is one the example may import
 * without its types: a third-party package the workspace does not install,
 * or an entry a workspace package exports whose types are built output this
 * run has not built. A workspace specifier its package does not export is
 * the example's error.
 * @param {string} specifier
 */
function unavailableModule(specifier) {
  const parts = specifier.split('/');
  const name = specifier.startsWith('@')
    ? parts.slice(0, 2).join('/')
    : parts[0];
  const subpath = ['.', ...parts.slice(name.split('/').length)].join('/');
  const entries = WORKSPACE_EXPORTS.get(name);
  if (entries) return entries.has(subpath);
  return name !== 'react' && name !== 'react-dom';
}

/**
 * Every strict-mode diagnostic in a doc example, as
 * `{file, at, label, code, line, text}`. An example that imports a module
 * whose types this run cannot read (see `unavailableModule`) is left out:
 * without them the rest of the example cannot be typed. `skipped` lists
 * those examples and the modules they miss.
 */
export async function exampleDiagnostics() {
  const items = (await codeItems()).filter(compiles);
  /** @type {Record<string, any>} */
  const scopes = {};
  const lab = (
    await integrationExampleScope(undefined, {
      cwd: path.join(REPO, 'packages/lab'),
    })
  ).data.scope;
  const charts = (
    await integrationExampleScope(undefined, {
      cwd: path.join(REPO, 'packages/charts'),
    })
  ).data.scope;
  scopes.lab = lab;
  scopes.charts = charts;
  scopes.core = {
    ...lab,
    packageName: '@astryxdesign/core',
    packageNames: [],
    dependencies: [
      'react',
      'react-dom',
      '@astryxdesign/core',
      '@stylexjs/stylex',
    ],
  };
  scopes.cli = {
    ...lab,
    packageName: '@astryxdesign/cli',
    packageNames: [],
    dependencies: [
      'react',
      'react-dom',
      '@astryxdesign/core',
      '@astryxdesign/lab',
      '@astryxdesign/charts',
      '@stylexjs/stylex',
    ],
  };
  const coreExports = valueExports(
    path.join(REPO, OWNERS.core.dir),
    '@astryxdesign/core',
  );
  /** @type {Record<string, string[]>} */
  const ownExports = {
    lab: valueExports(path.join(REPO, OWNERS.lab.dir), OWNERS.lab.name),
    charts: valueExports(
      path.join(REPO, OWNERS.charts.dir),
      OWNERS.charts.name,
    ),
    cli: valueExports(path.join(REPO, OWNERS.cli.dir), '@astryxdesign/cli/api'),
  };

  /** @type {Record<string, Array<{item: any, file: string, source: string}>>} */
  const modules = {};
  /** @type {Record<string, Set<string>>} */
  const stubs = {};
  let n = 0;
  for (const item of items) {
    const owner = ownerOf(item.file);
    const base = scopes[owner];
    const ownNames =
      owner === 'cli'
        ? ownExports.cli.map(name => ({name, import: '@astryxdesign/cli/api'}))
        : (ownExports[owner] ?? []).map(name => ({
            name,
            import: OWNERS[owner].name,
          }));
    const code = item.code.replace(
      /(from\s*|import\s*)(['"])(\.{1,2}\/[^'"]+)\2/g,
      (
        /** @type {string} */ _,
        /** @type {string} */ kw,
        /** @type {string} */ q,
      ) => `${kw}${q}doc-example-relative${q}`,
    );
    /** @type {string[]} */
    let undefinedNames = [];
    let module = null;
    let source = code;
    for (let attempt = 0; attempt < 3 && !module; attempt++) {
      const scope = {
        ...base,
        coreNames: [
          ...coreExports.map(name => ({name, import: '@astryxdesign/core'})),
          ...base.coreNames,
          ...undefinedNames.map(name => ({name, import: 'doc-example-app'})),
        ],
        packageNames: [...ownNames, ...base.packageNames],
        dependencies: [...new Set([...base.dependencies, 'doc-example-app'])],
        serverOnlyModules: [],
        serverComponents: base.serverComponents ?? [],
      };
      const read = previewableExample({code: source}, scope);
      if (read.previewable) module = read.module;
      else if (read.setup) break;
      else {
        const undef = read.problems.find(
          (/** @type {any} */ p) => p.code === 'example_undefined_name',
        );
        const nothing = read.problems.find(
          (/** @type {any} */ p) => p.code === 'example_renders_nothing',
        );
        if (
          read.problems.some(
            (/** @type {any} */ p) => p !== undef && p !== nothing,
          )
        )
          break;
        if (undef)
          undefinedNames = [...new Set([...undefinedNames, ...undef.names])];
        if (nothing)
          source = `${source}\nexport default function DocExample() { return null; }\n`;
      }
    }
    module ??= importsOnly(code);
    if (!module) continue;
    const ext = item.lang === 'ts' || item.lang === 'typescript' ? 'ts' : 'tsx';
    const file = path.join(
      REPO,
      OWNERS[owner].dir,
      '__doc_examples__',
      `e${++n}.${ext}`,
    );
    (modules[owner] ??= []).push({item, file, source: module});
    for (const name of undefinedNames) (stubs[owner] ??= new Set()).add(name);
  }

  const found = [];
  /** @type {Array<{file: string, label: string, modules: string[], imports: string[]}>} */
  const skipped = [];
  for (const [owner, list] of Object.entries(modules)) {
    const files = new Map(list.map(m => [m.file, m.source]));
    const stubFile = path.join(
      REPO,
      OWNERS[/** @type {keyof typeof OWNERS} */ (owner)].dir,
      '__doc_examples__',
      'app.d.ts',
    );
    files.set(
      stubFile,
      `declare module 'doc-example-app' {\n${[...(stubs[owner] ?? [])].map(s => `  export const ${s}: any;`).join('\n')}\n}\ndeclare module 'doc-example-relative';\ndeclare module '*.css';\n`,
    );
    const program = ts.createProgram(
      [...files.keys()],
      OPTIONS,
      memoryHost(files),
    );
    for (const m of list) {
      const sf = program.getSourceFile(m.file);
      const diagnostics = [
        ...program.getSyntacticDiagnostics(sf),
        ...program.getSemanticDiagnostics(sf),
      ];
      const missing = diagnostics
        .filter((/** @type {any} */ d) => d.code === 2307)
        .map(
          (/** @type {any} */ d) =>
            /'([^']+)'/.exec(
              ts.flattenDiagnosticMessageText(d.messageText, ' '),
            )?.[1] ?? '',
        )
        .filter(unavailableModule);
      if (missing.length) {
        skipped.push({
          file: m.item.file,
          label: m.item.label,
          modules: missing,
          imports: [
            ...m.item.code.matchAll(/(?:from|import)\s*['"]([^'"]+)['"]/g),
          ].map(match => match[1]),
        });
        continue;
      }
      for (const d of diagnostics) {
        const {line} = sf.getLineAndCharacterOfPosition(d.start ?? 0);
        found.push({
          file: m.item.file,
          at: m.item.at,
          label: m.item.label,
          code: d.code,
          line: line + 1,
          text: ts.flattenDiagnosticMessageText(d.messageText, ' '),
          source: sf.text.split('\n')[line]?.trim(),
        });
      }
    }
  }
  return {items: items.length, diagnostics: found, skipped};
}
