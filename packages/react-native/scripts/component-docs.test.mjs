// Copyright (c) Meta Platforms, Inc. and affiliates.

// Every code example of the component docs (src/**/<Name>.doc.mjs, `examples[].code`) type-checks the way an app's
// module compiles it, as the Astryx CLI checks web's doc examples: strict TypeScript, React Native's TypeScript settings,
// the package imported by its name (resolved to its source). An example written as bare JSX (with statements before it)
// becomes the body of a default-exported component; a name it uses but never defines or imports (app data such as
// `items`, a placeholder such as `SampleTile`) is declared as `any`. The modules compile in memory; nothing is written.
//
//   node --test scripts/component-docs.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import test from 'node:test';
import {fileURLToPath, pathToFileURL} from 'node:url';

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(PACKAGE_ROOT, 'package.json'));
const ts = require('typescript');
const PACKAGE_NAME = require('./package.json').name;
const EXAMPLES_DIR = path.join(PACKAGE_ROOT, '__doc_examples__');
const STUB_MODULE = 'doc-example-app';
/** "Cannot find name 'x'", its "Did you mean" form and a shorthand entry with no value in scope: a name the example leaves to the app. */
const UNDEFINED_NAME = new Set([2304, 2552, 18004]);

/** Every component doc under src/ (a `.doc.mjs` whose default export has examples). */
function docFiles(dir = path.join(PACKAGE_ROOT, 'src'), into = []) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) docFiles(full, into);
    else if (entry.name.endsWith('.doc.mjs')) into.push(full);
  }
  return into.sort();
}

/** Each entry of the package's `exports` by its import specifier, resolved to its type source. */
function entryPaths() {
  const exports = require('./package.json').exports ?? {};
  const paths = {};
  for (const [key, value] of Object.entries(exports)) {
    const types = typeof value === 'string' ? value : value?.types;
    if (typeof types === 'string' && !key.includes('*') && /\.tsx?$/.test(types)) paths[key === '.' ? PACKAGE_NAME : `${PACKAGE_NAME}/${key.slice(2)}`] = [types];
  }
  return paths;
}

/**
 * A compiler's options for one platform (tsconfig.<platform>.json: its module suffixes resolve the platform's files):
 * the package's own paths, JSX and libraries as an app has them, strict, and the package by name.
 */
function compilerOptions(platform) {
  const config = ts.readConfigFile(path.join(PACKAGE_ROOT, `tsconfig.${platform}.json`), ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, PACKAGE_ROOT);
  return {
    ...parsed.options,
    strict: true,
    // An app's settings (React Native's TypeScript config), not the library's own stricter ones.
    exactOptionalPropertyTypes: false,
    noUncheckedIndexedAccess: false,
    noEmit: true,
    skipLibCheck: true,
    types: ['react', 'node'],
    paths: {...parsed.options.paths, ...entryPaths()},
  };
}

function isJsx(node) {
  while (ts.isParenthesizedExpression(node)) node = node.expression;
  return ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node);
}

/**
 * An example's code as a module: its imports, then the rest as a default-exported component (statements first, the
 * trailing JSX returned in a fragment), or the code itself when it already exports one.
 */
export function exampleModule(code, extraImports = '') {
  const lines = code.replace(/^\n/, '').split('\n');
  let at = 0;
  while (at < lines.length && (/^import\s/.test(lines[at]) || lines[at].trim() === '')) at += 1;
  const imports = lines.slice(0, at).filter(line => line.trim() !== '').join('\n');
  const body = lines.slice(at).join('\n').trimEnd();
  const head = [imports, extraImports].filter(Boolean).join('\n');
  if (/^export\s+default\s/m.test(body)) return `${head}\n${body}\n`;
  const source = ts.createSourceFile('body.tsx', body, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const statements = source.statements;
  let first = statements.length;
  while (first > 0 && ts.isExpressionStatement(statements[first - 1]) && isJsx(statements[first - 1].expression)) first -= 1;
  const clean = source.parseDiagnostics.length === 0 && first < statements.length && statements.slice(0, first).every(statement => !(ts.isExpressionStatement(statement) && isJsx(statement.expression)));
  if (source.parseDiagnostics.length === 0 && first === statements.length) return `${head}\n${body}\n`;
  if (clean) {
    const before = body.slice(0, statements[first].getStart()).trimEnd();
    const jsx = body.slice(statements[first].getStart()).trim().replace(/;\s*$/, '');
    return `${head}\nexport default function DocExample() {\n${before}\n  return (\n    <>\n${jsx}\n    </>\n  );\n}\n`;
  }
  return `${head}\nexport default function DocExample() {\n  return (\n    <>\n${body}\n    </>\n  );\n}\n`;
}

/** Every example of every doc: `{file, label, code}`. */
async function examples() {
  const out = [];
  for (const file of docFiles()) {
    const module = await import(pathToFileURL(file).href);
    const doc = module.default ?? module.docs;
    for (const [index, example] of (doc?.examples ?? []).entries()) {
      if (example?.kind === 'setup' || typeof example?.code !== 'string') continue;
      out.push({file: path.relative(PACKAGE_ROOT, file), label: example.label ?? `examples[${index}]`, code: example.code});
    }
  }
  return out;
}

/** Compiles the modules together; returns each module's diagnostics. */
function compile(modules, stubs, options) {
  const files = new Map(modules.map(item => [item.path, item.source]));
  files.set(path.join(EXAMPLES_DIR, 'app.d.ts'), `declare module '${STUB_MODULE}' {\n${[...stubs].sort().map(name => `  export const ${name}: any;`).join('\n')}\n}\n`);
  const host = ts.createCompilerHost(options);
  const {fileExists, readFile, getSourceFile} = host;
  host.fileExists = file => files.has(file) || fileExists.call(host, file);
  host.readFile = file => files.get(file) ?? readFile.call(host, file);
  host.getSourceFile = (file, language, ...rest) => (files.has(file) ? ts.createSourceFile(file, files.get(file), language) : getSourceFile.call(host, file, language, ...rest));
  const program = ts.createProgram([...files.keys()], options, host);
  return modules.map(item => {
    const source = program.getSourceFile(item.path);
    return [...program.getSyntacticDiagnostics(source), ...program.getSemanticDiagnostics(source)].map(diagnostic => ({
      code: diagnostic.code,
      line: source.getLineAndCharacterOfPosition(diagnostic.start ?? 0).line + 1,
      text: ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '),
      name: UNDEFINED_NAME.has(diagnostic.code) ? /'([^']+)'/.exec(ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '))?.[1] : undefined,
    }));
  });
}

/** One platform's diagnostics for every example (two passes: the second declares the names the first found undefined). */
function platformDiagnostics(items, platform) {
  const options = compilerOptions(platform);
  const build = undefinedNames =>
    items.map((item, index) => {
      const names = undefinedNames[index] ?? [];
      return {...item, path: path.join(EXAMPLES_DIR, `e${index + 1}.tsx`), source: exampleModule(item.code, names.length ? `import {${names.join(', ')}} from '${STUB_MODULE}';` : '')};
    });
  const first = compile(build([]), new Set(), options);
  const undefinedNames = first.map(list => [...new Set(list.filter(item => item.name).map(item => item.name))].sort());
  const modules = build(undefinedNames);
  return {modules, diagnostics: compile(modules, new Set(undefinedNames.flat()), options)};
}

/**
 * Every strict-mode diagnostic in the docs' examples: `{file, label, line, text, source}`. Each example compiles for
 * iOS and for Android (a platform's own props resolve through its files); it fails when it compiles for neither, and
 * the iOS diagnostics are reported.
 */
export async function exampleDiagnostics() {
  const items = await examples();
  const ios = platformDiagnostics(items, 'ios');
  const android = platformDiagnostics(items, 'android');
  return {
    count: items.length,
    diagnostics: ios.diagnostics.flatMap((list, index) =>
      android.diagnostics[index].length === 0
        ? []
        : list.map(item => ({file: ios.modules[index].file, label: ios.modules[index].label, line: item.line, text: item.text, source: ios.modules[index].source.split('\n')[item.line - 1]?.trim()})),
    ),
  };
}

test('exampleModule returns trailing JSX from a component and keeps the statements before it', () => {
  const module = exampleModule("\nimport {Button} from 'pkg';\n\nconst label = 'Go';\n<Button label={label} />\n");
  assert.match(module, /^import \{Button\} from 'pkg';\nexport default function DocExample\(\) \{\nconst label = 'Go';\n {2}return \(\n {4}<>\n<Button label=\{label\} \/>\n {4}<\/>\n {2}\);\n\}\n$/);
});

test('exampleModule wraps sibling elements in one fragment', () => {
  assert.match(exampleModule('<A />\n<B />\n'), /<>\n<A \/>\n<B \/>\n {4}<\/>/);
});

test('every component doc example compiles as strict TypeScript', async () => {
  const {count, diagnostics} = await exampleDiagnostics();
  assert.ok(count > 0, 'no component doc examples found under src/');
  assert.deepEqual(
    diagnostics.map(item => `${item.file} › ${item.label}: line ${item.line}: ${item.text}${item.source ? ` (${item.source})` : ''}`),
    [],
  );
});
