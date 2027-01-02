// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component docs (src/**/<Name>.doc.mjs, what `astryx component <Name>` serves) against the package:
//   - coverage: every component a public entry exports (public-exports.json; not `./internal` or `./examples`) whose own
//     same-name source is under src/ has a doc beside that source;
//   - import: every doc names the specifier the CLI prints (`import`), an entry of public-exports.json that exports the
//     component (the package root where it does);
//   - props: every doc's props (name, type, requiredness, default) are its contract's (scripts/component-docs-contract.mjs
//     reads src/<Folder>/<Name>.contract.ts), or, for a component with no contract, the props its source declares;
//   - examples: every code example type-checks the way an app's module compiles it: strict TypeScript, React Native's
//     TypeScript settings, the package imported by its name (resolved to its source), once per platform (the platform's
//     module suffixes), and an example compiles on every platform it is for (all of them, unless its first line is
//     `// iOS only.` or `// Android only.`). An example written as bare JSX (with statements before it) becomes the
//     body of a default-exported component. A name it uses but never defines or imports is app data and is declared
//     as `any` when it is a lower-case or ALL_CAPS name, or one of the doc site's stand-ins (PLACEHOLDERS); a name the
//     package exports that the example does not import, and any other undefined component name, fail.
// The modules compile in memory; nothing is written.
//
//   node --test scripts/component-docs.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import test from 'node:test';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {allowedApiNames, loadWebText, nativePropTypes, splitSentences, webComparable, webTextDigest, citeIndex, citedCode, citedDigest, reviewStatus, proposedWhere, notOfferedForms, notOfferedNames, propTypeReviewProblems, propsWithOtherTypes, reviewedPropTypes, webPropTypes, webPropTypesFromSources, webExports, webExportsFromSources, contractProjections, contractProps, contractWebOnly, defaultFits, nativeDefault, exportedComponents, exportFields, typePromises, packageIdentifiers, statesDefault, hostProps, propVocabulary, sourceProps, typeLiterals, unknownCode, webCatalogNames} from './component-docs-contract.mjs';

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(PACKAGE_ROOT, 'package.json'));
const ts = require('typescript');
const PACKAGE_NAME = require('./package.json').name;
const EXAMPLES_DIR = path.join(PACKAGE_ROOT, '__doc_examples__');
const STUB_MODULE = 'doc-example-app';
/** "Cannot find name 'x'", its "Did you mean" form and a shorthand entry with no value in scope: a name the example leaves to the app. */
const UNDEFINED_NAME = new Set([2304, 2552, 18004]);
/** The doc site's stand-ins an example may draw without defining them (placeholder boxes, static drawings of open surfaces, sample screens). */
export const PLACEHOLDERS = new Set([
  'ActionSample', 'CodeSample', 'ContainerSample', 'CustomThemeScreen', 'DrawerPreview', 'ExampleTile', 'FieldSample',
  'LayerSample', 'MediaSample', 'MediaSurface', 'MenuPreview', 'MiniPlayer', 'MultiSelectorListPreview', 'PhotoSample',
  'PlaceholderArt', 'PopoverPreview', 'RangePanel', 'ResultsPreview', 'RouterSample', 'SampleBlock', 'SampleTile',
  'SampleTrigger', 'SelectorListPreview', 'SizeSample', 'StringsSample', 'ThemeSample', 'TimestampCardPreview',
  'TokenizerMenuPreview',
]);
const PLATFORMS = ['ios', 'android'];
const ONLY = /^\n?\/\/ (iOS|Android) only\.\n/;

/** Every name the package's entries export (public-exports.json), with the specifier that exports it. */
function packageExports() {
  const snapshot = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'public-exports.json'), 'utf8'));
  const names = new Map();
  for (const [entry, list] of Object.entries(snapshot.entries ?? {})) {
    for (const name of Object.keys(list ?? {})) if (!names.has(name)) names.set(name, entry === '.' ? PACKAGE_NAME : `${PACKAGE_NAME}/${entry.slice(2)}`);
  }
  return names;
}

/** Whether an undefined name may stand for app data or a doc-site stand-in. */
function isAppName(name) {
  if (/^use[A-Z]/.test(name)) return false;
  return /^[a-z_$]/.test(name) || /^[A-Z][A-Z0-9_]+$/.test(name) || PLACEHOLDERS.has(name);
}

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
      const only = ONLY.exec(example.code);
      out.push({
        file: path.relative(PACKAGE_ROOT, file),
        label: example.label ?? `examples[${index}]`,
        code: only ? example.code.slice(only[0].length) : example.code,
        platforms: only ? [only[1].toLowerCase()] : PLATFORMS,
      });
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
  const exported = packageExports();
  const first = compile(build([]), new Set(), options);
  const undefinedNames = first.map(list => [...new Set(list.filter(item => item.name && isAppName(item.name) && !exported.has(item.name)).map(item => item.name))].sort());
  const modules = build(undefinedNames);
  const diagnostics = compile(modules, new Set(undefinedNames.flat()), options).map(list =>
    list.map(item => (item.name && exported.has(item.name) ? {...item, text: `${item.text} (${item.name} is exported by ${exported.get(item.name)}: import it)`} : item)),
  );
  return {modules, diagnostics};
}

/**
 * Every strict-mode diagnostic in the examples (default: every doc's): `{file, label, platform, line, text, source}`.
 * An example compiles for each platform it is for; a diagnostic on any of them fails it.
 */
export async function exampleDiagnostics(items) {
  items ??= await examples();
  const runs = Object.fromEntries(PLATFORMS.map(platform => [platform, platformDiagnostics(items, platform)]));
  const diagnostics = [];
  items.forEach((item, index) => {
    for (const platform of item.platforms ?? PLATFORMS) {
      const {modules, diagnostics: lists} = runs[platform];
      for (const diagnostic of lists[index]) {
        diagnostics.push({file: item.file, label: item.label, platform, line: diagnostic.line, text: diagnostic.text, source: modules[index].source.split('\n')[diagnostic.line - 1]?.trim()});
      }
    }
  });
  return {count: items.length, diagnostics};
}

/** Each doc with the contract its props come from: its own `<Name>.contract.ts`, or its target's for a second name. */
async function docsWithContracts() {
  const coverage = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'src/coverage.json'), 'utf8')).components ?? {};
  const contracts = new Map();
  for (const file of docFiles().map(file => path.dirname(file))) {
    for (const entry of fs.readdirSync(file)) if (entry.endsWith('.contract.ts')) contracts.set(entry.slice(0, -'.contract.ts'.length), path.join(file, entry));
  }
  const sources = new Map(exportedComponents().map(item => [item.name, item.file]));
  const out = [];
  for (const file of docFiles()) {
    const module = await import(pathToFileURL(file).href);
    const doc = module.default ?? module.docs;
    if (!doc || doc.type !== 'component') continue;
    const source = coverage[doc.name]?.aliasOf ?? doc.name;
    out.push({file: path.relative(PACKAGE_ROOT, file), doc, source, contract: contracts.get(source) ?? null, sourceFile: sources.get(source) ?? null});
  }
  return out;
}

/** Where a doc's props differ from its contract's: one line per difference. */
export function propsDrift(doc, props) {
  const shape = list => list.map(prop => JSON.stringify([prop.name, prop.type, Boolean(prop.required), prop.default ?? null]));
  const have = shape(doc.props ?? []);
  const want = shape(props);
  return [...want.filter(item => !have.includes(item)).map(item => `missing or different: ${item}`), ...have.filter(item => !want.includes(item)).map(item => `not in the contract: ${item}`)];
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

test('every component a public entry exports with its own source under src/ has a doc beside that source', () => {
  const missing = exportedComponents()
    .filter(({file}) => !fs.existsSync(file.replace(/\.tsx$/, '.doc.mjs')))
    .map(({name, file}) => `${name} (${path.relative(PACKAGE_ROOT, file)})`);
  assert.deepEqual(missing, []);
});

/** Whether a doc's `import` (what the CLI prints) is set and is an entry that exports the component. */
export function importProblem(doc, snapshot) {
  if (!doc.import) return `${doc.name} has no import`;
  const specifier = doc.import;
  const entry = specifier === PACKAGE_NAME ? '.' : specifier.startsWith(`${PACKAGE_NAME}/`) ? `./${specifier.slice(PACKAGE_NAME.length + 1)}` : null;
  return entry && (snapshot.entries?.[entry] ?? {})[doc.name] ? null : `${doc.name} is not exported by ${specifier}`;
}

test("every component doc names its import, an entry that exports the component", async () => {
  const snapshot = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'public-exports.json'), 'utf8'));
  const problems = [];
  for (const {file, doc} of await docsWithContracts()) {
    const problem = importProblem(doc, snapshot);
    if (problem) problems.push(`${file}: ${problem}`);
  }
  assert.deepEqual(problems, []);
  // The check itself: a component the root does not export, printed with the root import, is reported.
  assert.equal(importProblem({name: 'StackHeader', import: PACKAGE_NAME}, snapshot), `StackHeader is not exported by ${PACKAGE_NAME}`);
  assert.equal(importProblem({name: 'StackHeader'}, snapshot), 'StackHeader has no import');
  assert.equal(importProblem({name: 'StackHeader', import: `${PACKAGE_NAME}/navigation`}, snapshot), null);
});

/**
 * The doc words that describe the component for an app (not the "Differences from the web component" list, which may
 * name a web API to say it is not offered): the purpose, best practices and prop words.
 */
function readerTexts(doc) {
  const [purpose] = (doc.usage?.description ?? '').split('\n\nOn React Native (');
  return [purpose, ...(doc.usage?.bestPractices ?? []).map(item => item.description), ...(doc.props ?? []).map(prop => prop.description)].filter(Boolean);
}

test("no component doc's words name code an app of this package cannot use", async () => {
  // Hooks and theme or registry functions, backticked calls and camelCase names, and JSX with its props, in each doc's
  // purpose, best practices and prop words (examples compile, above). Each must be exported by a public entry, React or
  // React Native, be a prop the component (or the JSX's component) accepts, a React Native host prop or style key, a
  // value its prop types take, or the package's own code vocabulary; a sentence that says an API is absent may name it.
  const docs = await docsWithContracts();
  const propsOf = new Map(docs.map(({doc}) => [doc.name, new Set((doc.props ?? []).map(prop => prop.name))]));
  const webOnlyOf = new Map(docs.map(({file, doc}) => [doc.name, contractWebOnly(path.join(PACKAGE_ROOT, path.dirname(file), `${doc.name}.contract.ts`))]));
  const vocabularyOf = new Map(docs.map(({file, doc}) => [doc.name, propVocabulary(doc.name, path.join(PACKAGE_ROOT, path.dirname(file), `${doc.name}.tsx`))]));
  const shared = {allowed: allowedApiNames(), webNames: webCatalogNames(), host: hostProps(), propsOf, webOnlyOf, vocabularyOf, fields: exportFields()};
  const contextOf = ({doc}) => ({
    ...shared,
    props: [...propsOf.get(doc.name)],
    literals: typeLiterals(doc),
    types: (doc.props ?? []).map(prop => prop.type).join(' '),
    webOnly: webOnlyOf.get(doc.name),
    vocabulary: vocabularyOf.get(doc.name),
  });
  const problems = [];
  for (const item of docs) {
    const {file, doc} = item;
    const context = contextOf(item);
    const names = [...new Set(readerTexts(doc).flatMap(text => unknownCode(text, context)))];
    if (names.length) problems.push(`${file}: ${names.join(', ')}`);
  }
  assert.deepEqual(problems, []);
  // The check itself: a web hook, a theme function, xstyle, a web-only component, an unknown backticked name and a JSX
  // prop the component does not take are reported; a package export, a React hook, a host prop, the component's own prop
  // and a sentence that says an API is absent are not.
  const probe = {...shared, props: ['hasSnap'], literals: new Set(), webNames: new Set([...shared.webNames, 'InfoTip']), webOnly: new Set(['clickAction'])};
  assert.deepEqual(unknownCode('Use useToast() or defineTheme(); pass xstyle; wrap it in InfoTip; set `fooBarBaz`; render <Button fooBarBaz>.', probe).sort(), ['Button.fooBarBaz', 'InfoTip', 'defineTheme', 'fooBarBaz', 'useToast', 'xstyle'].sort());
  // Bare names too: a factory or parser function, a plugin, a web-only prop, a type no entry exports, and a name a
  // sentence calls exported that no entry exports.
  // Sentences a review found in these docs, each reported in its component's own context.
  const inDoc = name => contextOf(docs.find(({doc}) => doc.name === name));
  const cited = [
    ['Markdown', 'Use createMarkdownTextTransform for prose matching; it preserves code, links, images, citations, math, and accepted extension syntax as protected contexts.', 'createMarkdownTextTransform'],
    ['TextArea', 'Consumers validating the limit should count with characterCount (exported from the package) so enforcement matches the displayed count.', 'characterCount'],
    ['Selector', 'Use presentation="adaptive" when the selector should become a bottom sheet on compact touch screens.', 'presentation'],
    ['IconButton', 'Keep the button pressable while a clickAction is pending: the spinner and aria-busy still show, but the button is not disabled.', 'clickAction'],
    ['Breadcrumbs', 'An arrow glyph such as → and any Icon separator are not, so those do need rtlStyles.mirror.', 'rtlStyles'],
    ['InternationalizationProvider', 'Cast custom catalog maps to `any`; the i18n package exports `ProviderMessagesByLocale` and `RuntimeCatalog` for local catalog types.', 'ProviderMessagesByLocale'],
    ['Markdown', 'Do not pass plugins from a Server Component into Markdown: function-bearing plugin entries cannot cross the client boundary.', 'plugins'],
    ['DateRangeInput', 'Same template literal type as `min`: use a YYYY-MM-DD string literal or cast with `as ISODateString`.', 'ISODateString'],
    ['Tokenizer', 'The trigger is the control: ref receives the trigger button there, so type a ref as `Ref<HTMLInputElement | HTMLButtonElement>`.', 'HTMLInputElement'],
    ['DateRangeInput', 'Minimum selectable date. `ISODateString` is a template literal type.', 'ISODateString'],
    ['BreadcrumbItem', 'Marks this item as the current page, applying aria-current="page".', 'aria-current'],
    ['Tab', 'URL to navigate to. Ignored in a TabList given an explicit role="tablist".', 'role'],
    ['CollapsibleGroup', 'When set, the group renders a wrapper div and items default to balanced density.', 'div'],
    ['Button', 'Standard press handler (passed through from ButtonHTMLAttributes).', 'ButtonHTMLAttributes'],
  ];
  for (const [component, sentence, name] of cited) assert.ok(unknownCode(sentence, inDoc(component)).includes(name), `${component}: ${name} passes`);
  // A backticked call and a registry function.
  assert.deepEqual(unknownCode('Call `fooBarBaz()` first, then registerFooBar() once.', probe).sort(), ['fooBarBaz', 'registerFooBar']);
  assert.deepEqual(unknownCode('Build one with createFooTransform and parseFooAst, add fooSoftBreaksPlugin, set clickAction, type it as FooParseOptions. Use fooBarCount (exported from the package).', probe).sort(), ['FooParseOptions', 'clickAction', 'createFooTransform', 'fooBarCount', 'fooSoftBreaksPlugin', 'parseFooAst'].sort());
  assert.deepEqual(unknownCode('Use Button with useState; set hasSnap and `onLayout`; render <Button label="Save" />. Core’s useSnapPaging is not offered here.', probe), []);
});

test('every web-doc sentence a doc leaves out keeps its fact: the names it was left out for are listed as not offered', async () => {
  // scripts/component-docs-dropped.json records each sentence a doc leaves out, with the names it was left out for and
  // the fact it carried, reviewed by hand: where the doc restates it, or why it holds only on the web. A left-out
  // sentence may name only web code (listed under the doc's "Not offered here"), never an internal name (that fact is
  // rewritten in words an app can use instead).
  const record = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'scripts/component-docs-dropped.json'), 'utf8'));
  const docs = new Map((await docsWithContracts()).map(item => [item.file, item]));
  const webOnlyAll = new Set([...docs.values()].flatMap(({file, doc}) => [...contractWebOnly(path.join(PACKAGE_ROOT, path.dirname(file), `${doc.name}.contract.ts`))]));
  const allowed = allowedApiNames();
  const internal = packageIdentifiers();
  const problems = [];
  for (const [file, drops] of Object.entries(record)) {
    if (file === '$comment') continue;
    const item = docs.get(file);
    if (!item) {
      problems.push(`${file}: no such doc`);
      continue;
    }
    const notOffered = /Not offered here: ([^\n]*)/.exec(item.doc.usage?.description ?? '')?.[1] ?? '';
    const differences = (item.doc.usage?.description ?? '').split(/Differences from the web component:|\nNotes:/)[1] ?? '';
    for (const {where, names, sentence} of drops) {
      for (const name of names) {
        if (!/^(?:div|span)$/.test(name) && internal.has(name) && !allowed.has(name) && !webOnlyAll.has(name)) problems.push(`${file} ${where}: left out for internal ${name}`);
        if (!name.includes('.') && !name.startsWith('<') && !notOffered.includes(`\`${name}`) && !differences.includes(name)) problems.push(`${file} ${where}: ${name} is not listed as not offered`);
      }
      const entry = drops.find(item => item.where === where && item.sentence === sentence);
      if (!entry.fact) problems.push(`${file} ${where}: no fact recorded for: ${sentence}`);
      else if (entry.webOnly !== true && !entry.restatedIn) problems.push(`${file} ${where}: the fact is neither restated nor web-only: ${sentence}`);
      else if (entry.webOnly === true && !entry.reason) problems.push(`${file} ${where}: a web-only fact has no reason: ${sentence}`);
      else if (entry.restatedIn && !JSON.stringify(item.doc).includes(JSON.stringify(entry.restatedIn).slice(1, -1))) problems.push(`${file} ${where}: the doc does not carry "${entry.restatedIn}"`);
      if (statesDefault(sentence) && entry.webOnly !== true && !entry.restatedIn) problems.push(`${file} ${where}: left out a default: ${sentence}`);
      if (JSON.stringify(item.doc).includes(JSON.stringify(sentence).slice(1, -1)) && sentence.length > 20) problems.push(`${file} ${where}: still has the sentence`);
    }
  }
  assert.deepEqual(problems, []);
  // Facts a review found left out, each kept: SelectorOption's purpose, AstryxProvider's tokens, IconButton's
  // isInterruptible.
  const doc = name => [...docs.values()].find(entry => entry.doc.name === name).doc;
  const prop = (name, key) => doc(name).props.find(entry => entry.name === key).description;
  assert.match(doc('SelectorOption').usage.description, /^SelectorOption is one option row/);
  assert.match(prop('AstryxProvider', 'tokens'), /^Token values laid over/);
  assert.match(prop('IconButton', 'isInterruptible'), /pressable while isLoading/);
  assert.match(prop('LayerProvider', 'toast'), /`inset`: the extra distance in dp/);
  // No prop's words are only its name where its source had words.
  // (A prop whose words were web text awaiting review reads as its name by design: see the web-text test.)
  const awaiting = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'scripts/component-docs-web-text-backlog.json'), 'utf8')).components;
  const webReviewed = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'scripts/component-docs-web-text-reviewed.json'), 'utf8')).components;
  const heldBack = (entry, file, key) => {
    const contract = file.replace(/\.doc\.mjs$/, '.contract.ts');
    const words = fs.existsSync(path.join(PACKAGE_ROOT, contract)) ? (contractProps(entry.name, path.join(PACKAGE_ROOT, contract)).find(item => item.name === key)?.description ?? '') : '';
    const held = [...(awaiting[entry.name] ?? []), ...Object.entries(webReviewed[entry.name] ?? {}).filter(([, review]) => review.verdict !== 'native').map(([sentence]) => sentence)];
    return held.some(sentence => words.includes(sentence.replace(/\.$/, '')));
  };
  for (const [file, {doc: entry}] of docs) for (const item of entry.props ?? []) if (item.description === `${item.name}.` && !heldBack(entry, file, item.name)) assert.ok(!(record[file] ?? []).some(drop => drop.where === `props.${item.name}`), `${entry.name}.${item.name} lost its words`);
});

test("no prop's words promise a value its React Native type rejects", async () => {
  // An icon-name prop is not an element or an SVG component; a string prop is not a ReactNode or a template-literal
  // type; a union of string values takes no ReactNode; an array prop takes no single object.
  const problems = [];
  for (const {file, doc} of await docsWithContracts()) {
    for (const prop of doc.props ?? []) {
      const found = typePromises(prop.type, prop.description ?? '');
      if (found.length) problems.push(`${file} ${prop.name} (${prop.type}): ${found.join(', ')}`);
    }
  }
  // A purpose may not offer SVG components where no prop takes one (Icon: "Supports both direct SVG components").
  for (const {file, doc} of await docsWithContracts()) {
    const [purpose] = (doc.usage?.description ?? '').split('\n\nOn React Native (');
    const takesComponent = (doc.props ?? []).some(prop => /ReactElement|ReactNode|ComponentType/.test(String(prop.type)));
    if (!takesComponent && /\bSVG (?:icon )?components?\b/i.test(purpose)) problems.push(`${file} purpose: offers SVG components`);
  }
  assert.deepEqual(problems, []);
  // Lines a review found, as probes.
  assert.deepEqual(typePromises('IconName', 'Semantic icon name or SVG component.'), ['SVG component']);
  assert.deepEqual(typePromises('IconName', 'Icon element rendered before the label text.'), ['Icon element']);
  assert.deepEqual(typePromises('string', 'Title text or ReactNode displayed in the header.'), ['ReactNode']);
  assert.deepEqual(typePromises('string', '`ISODateString` is a template literal type.'), ['template literal type']);
  assert.deepEqual(typePromises("'auto' | 'number' | 'none'", "'none' hides it, or pass any ReactNode for a custom indicator."), ['any ReactNode']);
  assert.deepEqual(typePromises('ReadonlyArray<LightboxMediaItem>', 'Pass a single object for one item.'), ['a single object']);
  assert.deepEqual(typePromises('IconName | React.ReactElement', 'Icon element rendered inside the button.'), []);
  assert.deepEqual(typePromises('0 | 1 | 2 | 3 | 4 | 5 | 6', 'Accepts a number (0=Sunday) or a three-letter day name.'), ['three-letter', 'day name']);
  assert.deepEqual(typePromises("'fill'", 'Width of the bubble (number = pixels, string = used as-is).'), ['number = ', 'string = ']);
  assert.deepEqual(typePromises('string', 'When a number, formatted as N results.'), ['When a number']);
  assert.deepEqual(typePromises("'content' | 'fill'", 'Width of the button. Numbers are treated as pixels, strings are used as-is.'), ['Numbers are treated as', 'strings are used as-is']);
  assert.deepEqual(typePromises('string', 'A function receives the ISO value and returns a custom string.'), ['A function receives']);
  assert.deepEqual(typePromises('string', 'Numeric zero is preserved; null, booleans, and empty strings render no label.'), ['Numeric zero', 'null', 'booleans']);
  assert.deepEqual(typePromises('string', 'Rich labels may contain links or buttons.'), ['Rich labels']);
});

test('a doc says "this library only" exactly where neither core nor lab exports the component', async () => {
  // Decided by the web packages' exports (scripts/component-docs-web-exports.json, checked against packages/core and
  // packages/lab where they sit beside this package), not by whether a web doc exists.
  const fromSources = webExportsFromSources();
  if (fromSources) {
    const snapshot = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'scripts/component-docs-web-exports.json'), 'utf8'));
    assert.deepEqual({core: snapshot.core, lab: snapshot.lab}, fromSources, 'scripts/component-docs-web-exports.json is stale: core or lab changed what it exports. In packages/react-native, run `node scripts/component-docs.mjs --update-web-exports` and commit the result.');
  }
  const web = webExports();
  const problems = [];
  for (const {file, doc} of await docsWithContracts()) {
    const words = doc.usage?.description ?? '';
    const compares = /: (?:it matches the web component|partial: the differences from the web component)|Differences from the web component:/.test(words);
    const alone = /: this library only\b/.test(words);
    if (web.has(doc.name) && alone) problems.push(`${file}: core or lab exports ${doc.name}`);
    if (!web.has(doc.name) && compares) problems.push(`${file}: neither core nor lab exports ${doc.name}`);
  }
  assert.deepEqual(problems, []);
  // Docs a review found, as probes: core exports InputClearButton, lab exports TabBar, neither exports Image.
  assert.ok(web.has('InputClearButton') && web.has('TabBar') && !web.has('Image'));
});

test("no doc calls a prop of its component, or a package export, web-only or not offered", async () => {
  // Checked against the component's own props and every name a public entry exports (TableSelectionToolbar once called
  // the exported useTableSelectionState web-only).
  const exported = allowedApiNames();
  const problems = [];
  for (const {file, doc} of await docsWithContracts()) {
    const props = new Set((doc.props ?? []).map(prop => prop.name));
    const named = notOfferedNames(doc.usage?.description ?? '').filter(name => props.has(name) || exported.has(name));
    if (named.length) problems.push(`${file}: ${named.join(', ')}`);
  }
  assert.deepEqual(problems, []);
  // Lines a review found, as probes.
  assert.deepEqual(notOfferedNames('x\n\nDifferences from the web component:\n- renderTrigger is web-only (a render function returning web UI): the trigger is always the built-in button.'), ['renderTrigger']);
  assert.deepEqual(notOfferedNames('x\n\nDifferences from the web component:\n- overflowRenderer is web-only (a render function returning web UI).'), ['overflowRenderer']);
  assert.deepEqual(notOfferedNames('x\n\nDifferences from the web component:\n- Not offered here: `useToast`, `defineTheme()` (web only).'), ['useToast', 'defineTheme']);
  assert.ok(exported.has('useTableSelectionState'));
  assert.deepEqual(notOfferedNames('x\n\nDifferences from the web component:\n- Not offered here: `useTableSelectionState` (web only).'), ['useTableSelectionState']);
});

test("every prop whose React Native type differs from the web's has a reviewed entry for its current types", async () => {
  // The closed list (component-docs-contract.mjs propsWithOtherTypes): the web prop types are core's or lab's as the TS
  // checker reads them (scripts/component-docs-web-prop-types.json, checked against packages/core and packages/lab where
  // they sit beside this package); ours are the contract's, or the component's own type where it restates a prop.
  const docs = await docsWithContracts();
  const fromSources = webPropTypesFromSources(Object.fromEntries(docs.map(({doc}) => [doc.name, (doc.props ?? []).map(prop => prop.name)])));
  if (fromSources) {
    const snapshot = webPropTypes();
    const stale = Object.keys(fromSources).filter(name => JSON.stringify(fromSources[name]) !== JSON.stringify(snapshot[name] ?? {}));
    assert.deepEqual(stale, [], "scripts/component-docs-web-prop-types.json is stale for these components: core or lab changed a prop type their React Native docs document. In packages/react-native, run `node scripts/component-docs.mjs --update-web-prop-types` and commit the result; it lists any reviewed entry to read again.");
  }
  const list = propsWithOtherTypes(docs.map(({file, doc}) => ({file: path.join(PACKAGE_ROOT, file), doc})));
  assert.deepEqual(propTypeReviewProblems(list), [], "Each prop below needs a reviewed entry for its current types in scripts/component-docs-prop-types-reviewed.json: read its React Native doc against the web type, then set type, the digest shown, verdict ('fits' or 'rewritten') and reason.");
  // Props a review found, as probes: each is on the list, and an entry for other types, or none, fails.
  const keys = new Map(list.map(item => [item.key, item]));
  for (const key of ['Selector.options', 'MultiSelector.options', 'Banner.collapsible', 'Slider.value', 'SideNav.collapsible', 'DropdownMenu.items', 'LinkProvider.component', 'DateRangeInput.onChange', 'TimeInput.onChange', 'Button.width', 'PowerSearch.onChange', 'OverflowList.overflowRenderer', 'InternationalizationProvider.overrides']) assert.ok(keys.has(key), key);
  const reviewed = reviewedPropTypes();
  assert.equal(propTypeReviewProblems([keys.get('Slider.value')], {'Slider.value': {...reviewed['Slider.value'], digest: '00000000'}}).length, 1);
  assert.match(propTypeReviewProblems([keys.get('Slider.value')], {})[0], /no reviewed entry/);
  // A prop the component's own type restates shows that type, so its words may describe the wider form (Grid's
  // GridColumns, AppShell's mobileNav object).
  const grid = docs.find(({doc}) => doc.name === 'Grid').doc.props.find(prop => prop.name === 'columns');
  assert.equal(grid.type, 'number | GridColumns');
  assert.ok(!keys.has('Grid.columns'));
});

test('a prop\'s words are its whole comment, past an @ inside the words', async () => {
  // TypeScript's own reading ends a comment at the first @: CodeBlock isDiff once ended "- removed," and syntaxTheme "a
  // preset from".
  const codeBlock = contractProps('CodeBlock', path.join(PACKAGE_ROOT, 'src/CodeBlock/CodeBlock.contract.ts'));
  assert.match(codeBlock.find(prop => prop.name === 'isDiff').description, /@@ is a hunk header/);
  assert.match(codeBlock.find(prop => prop.name === 'syntaxTheme').description, /Defaults to the nearest SyntaxTheme ancestor/);
});

test("no doc calls a form the component's own props type takes not offered or web-only", async () => {
  // Read from the component itself (its exported first parameter, every own field and value to depth 4), not only its
  // contract: Grid's `columns` object and AppShell's `mobileNav` object were once called not offered though Grid and
  // AppShell take them.
  const problems = [];
  for (const {file, doc, source, sourceFile} of await docsWithContracts()) {
    if (!sourceFile) continue;
    // Names: a prop or field of the component's own type. Object forms: every key one of its fields.
    const own = propVocabulary(source, sourceFile, {values: false});
    const types = nativePropTypes(source, sourceFile);
    const named = notOfferedForms(doc.usage?.description ?? '').filter(form =>
      form.endsWith(':object') ? (types[form.slice(0, -':object'.length)] ?? '').includes('{') : form.startsWith('{') ? form.slice(1, -1).split(',').every(key => own.has(key)) : own.has(form),
    );
    if (named.length) problems.push(`${file}: ${named.join(', ')}`);
  }
  assert.deepEqual(problems, []);
  // The two lines a review found, as probes: each names a form Grid or AppShell takes.
  const grid = 'x\n\nDifferences from the web component:\n- Responsive columns ({minWidth, max, repeat}) are not offered: only the numeric form is kept.';
  assert.deepEqual(notOfferedForms(grid), ['{minWidth,max,repeat}']);
  const gridOwn = propVocabulary('Grid', path.join(PACKAGE_ROOT, 'src/Grid/Grid.tsx'), {values: false});
  assert.ok(['minWidth', 'max', 'repeat'].every(name => gridOwn.has(name)));
  const appShell = "x\n\nDifferences from the web component:\n- mobileNav's configuration object (hasToggle, isOpen/onOpenChange, content, breakpoint, defaultIsMobile) is not offered: the contract keeps its content form.";
  assert.deepEqual(notOfferedForms(appShell), ['mobileNav:object']);
  assert.ok(nativePropTypes('AppShell', path.join(PACKAGE_ROOT, 'src/AppShell/AppShell.tsx')).mobileNav.includes('{'));
  const appShellOwn = propVocabulary('AppShell', path.join(PACKAGE_ROOT, 'src/AppShell/AppShell.tsx'));
  assert.ok(['hasToggle', 'isOpen', 'onOpenChange', 'content'].every(name => appShellOwn.has(name)));
  // A form attributed to core stays out.
  assert.deepEqual(notOfferedForms("x\n\nDifferences from the web component:\n- collapsible takes true or false only: core's config object ({defaultIsOpen}, or controlled {isOpen, onOpenChange}) is not offered."), []);
});

test("every sentence a doc carries word for word from the web doc has a current review saying React Native does it", async () => {
  // The closed list: a sentence of a purpose, a best practice or a prop's words that the component's web doc carries
  // word for word. Each one shipped has a review (scripts/component-docs-web-text-reviewed.json) for its words and the
  // code it cites, current, with the code line; every other one is left out and listed in
  // scripts/component-docs-web-text-backlog.json. The web docs: the vendored copy in this repository, else
  // @astryxdesign/core's own beside this package (meta/astryx).
  const vendored = path.join(PACKAGE_ROOT, 'upstream/core/src');
  const webText = loadWebText(fs.existsSync(vendored) ? vendored : path.join(PACKAGE_ROOT, '../core/src'));
  const reviewed = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'scripts/component-docs-web-text-reviewed.json'), 'utf8')).components;
  const backlog = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'scripts/component-docs-web-text-backlog.json'), 'utf8'));
  const problems = [];
  const cache = new Map();
  for (const {file, doc} of await docsWithContracts()) {
    const words = webText(doc.name) || webText(path.basename(file, '.doc.mjs'));
    if (!words) continue;
    const [purpose] = (doc.usage?.description ?? '').split('\n\nOn React Native (');
    // A prop with no reviewed words left reads as its name: that is not web text.
    const texts = [purpose, ...(doc.usage?.bestPractices ?? []).map(item => item.description), ...(doc.props ?? []).filter(item => item.description !== `${item.name}.`).map(item => item.description)];
    for (const text of texts) {
      for (const {sentence} of splitSentences(text ?? '')) {
        const comparable = webComparable(sentence);
        if (!comparable || !words.includes(comparable) || sentence.trim() === `${doc.displayName}.`) continue;
        const review = reviewed[doc.name]?.[sentence.trim()];
        if (review?.verdict !== 'native') problems.push(`${file}: web text shipped without a review that React Native does it: ${sentence.trim()}`);
      }
    }
  }
  // Every review is current, the shipped ones and the rest (a removed verdict, a sentence a held best practice carries).
  let checked = 0;
  for (const [name, entries] of Object.entries(reviewed)) {
    for (const [sentence, review] of Object.entries(entries)) {
      checked += 1;
      if (reviewStatus(sentence, review, undefined, cache).state === 'stale') problems.push(`${name}: stale review (read it again, then run node scripts/component-docs.mjs --update-reviewed-digests): ${sentence}`);
    }
  }
  assert.equal(checked, Object.values(reviewed).reduce((sum, entries) => sum + Object.keys(entries).length, 0));
  assert.deepEqual(problems, []);
  assert.equal(backlog.sentences, Object.values(backlog.components).flat().length);
  // The commonest docs are reviewed: none of their web sentences waits.
  for (const name of ['Button', 'IconButton', 'Text', 'Heading', 'TextInput', 'Card', 'Dialog', 'DropdownMenu', 'Table', 'TabList', 'Toast']) assert.deepEqual(backlog.components[name] ?? [], [], name);
  // A review carries the code line, and a stale digest is caught.
  const button = reviewed.Button['Disables the button.'];
  assert.match(button.where, /^src\/Button\/internal\/ButtonFrame\.tsx:\d+$/);
  assert.equal(reviewStatus('Disables the button.', {...button, digest: '00000000'}).state, 'stale');
  // The digest ignores spacing and trailing commas.
  assert.equal(webTextDigest('x', 'f(a,\n  b,\n);'), webTextDigest('x', 'f(a,b);'));
});

test('a web-text review digests the lines it cites and their declaration: an edit to either is stale, a new statement below them is not', () => {
  const reviewed = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'scripts/component-docs-web-text-reviewed.json'), 'utf8')).components;
  const sentence = "Don't put long or multi-line content in a toast; it disappears after 5 seconds and the user may not finish reading.";
  const review = reviewed.Toast[sentence];
  const [file, line] = review.where.split(':');
  const original = fs.readFileSync(path.join(PACKAGE_ROOT, file), 'utf8');
  const lines = original.split('\n');
  assert.match(lines[Number(line) - 1], /autoHideDuration: \{kind: 'number', required: false, default: 5000\}/);
  const withFile = text => name => (name === file ? text : fs.readFileSync(path.join(PACKAGE_ROOT, name), 'utf8'));
  assert.deepEqual(reviewStatus(sentence, review, withFile(original)), {state: 'current', where: review.where, digest: review.digest});

  // A new top-level statement below the cited lines, in the cited file or the component's own source, leaves the reviews
  // current.
  assert.equal(reviewStatus(sentence, review, withFile(`${original}\nexport const appended = 1;\n`)).state, 'current');
  const toastSource = fs.readFileSync(path.join(PACKAGE_ROOT, 'src/Toast/Toast.tsx'), 'utf8');
  const readEditedToast = name => (name === 'src/Toast/Toast.tsx' ? `${toastSource}\nexport const appended = 1;\n` : fs.readFileSync(path.join(PACKAGE_ROOT, name), 'utf8'));
  for (const [text, entry] of Object.entries(reviewed.Toast)) assert.equal(reviewStatus(text, entry, readEditedToast).state, 'current', text);

  // An edit to the cited line, or elsewhere in its declaration, is stale.
  const citedEdit = lines.map((text, index) => (index === Number(line) - 1 ? text.replace('5000', '4000') : text)).join('\n');
  assert.equal(reviewStatus(sentence, review, withFile(citedEdit)).state, 'stale');
  const otherLine = lines.findIndex(text => /uniqueID: \{kind: 'string', required: false\}/.test(text));
  assert.notEqual(otherLine, -1);
  const declarationEdit = lines.map((text, index) => (index === otherLine ? text.replace("kind: 'string'", "kind: 'number'") : text)).join('\n');
  assert.equal(reviewStatus(sentence, review, withFile(declarationEdit)).state, 'stale');

  // Moved code is stale for the docs test; the update command proposes the one place that gives the digest.
  const shifted = original.replace(/\n(?=export )/, '\nexport const before = 1;\n');
  assert.notEqual(shifted, original);
  assert.equal(reviewStatus(sentence, review, withFile(shifted)).state, 'stale');
  assert.equal(proposedWhere(sentence, review, withFile(shifted)), `${file}:${Number(line) + 1}`);

  // Probes on small sources.
  const readProbe = text => name => (name === 'src/probe.ts' ? text : null);
  const stamp = (text, first, last = first) => ({where: `src/probe.ts:${first}${last > first ? `-${last}` : ''}`, digest: citedDigest('s', citeIndex('src/probe.ts', text), first, last)});
  const state = (entry, text) => reviewStatus('s', entry, readProbe(text)).state;
  // A twinned declaration: an edit inside the cited one is stale; the twin is only proposed, for a person to read.
  const twins = 'const t = () => {\n  a();\n  b();\n};\nconst t = () => {\n  a();\n  b();\n};\n';
  const atTwin = stamp(twins, 2);
  assert.equal(state(atTwin, twins), 'current');
  const editedTwin = twins.replace('b();', 'c();');
  assert.equal(state(atTwin, editedTwin), 'stale');
  assert.equal(proposedWhere('s', atTwin, readProbe(editedTwin)), 'src/probe.ts:6');
  // A line of an arrow function's expression body: an edit to another line of it is stale.
  const arrow = 'const g = (p) =>\n  p.a +\n  p.b;\n';
  assert.equal(state(stamp(arrow, 2), arrow.replace('p.b', 'p.c')), 'stale');
  // A repeated whole top-level statement: an edit to the cited copy is stale.
  const statements = 'register(1);\nregister(1);\nregister(1);\n';
  assert.equal(state(stamp(statements, 1), statements.replace('register(1);', 'register(2);')), 'stale');
  // A range starting on a function header, and a one-line header: an edit to the body is stale.
  const header = 'function f() {\n  return 1;\n  more();\n}\n';
  assert.equal(state(stamp(header, 1, 2), header.replace('more();', 'other();')), 'stale');
  assert.equal(state(stamp(header, 1, 2), header.replace('return 1;', 'return 2;')), 'stale');
  const oneLine = 'function g() { return 1;\n  more();\n}\n';
  assert.equal(state(stamp(oneLine, 1), oneLine.replace('return 1;', 'return 2;')), 'stale');
  // Two identical lines in one declaration: after a line is added above, the update command proposes the cited one,
  // never its twin; with no single match it proposes nothing.
  const twinLines = 'const T = () => {\n  a();\n  a();\n};\n';
  const atSecond = stamp(twinLines, 3);
  const shiftedTwins = `const pad = 0;\n${twinLines}`;
  assert.equal(state(atSecond, shiftedTwins), 'stale');
  assert.equal(proposedWhere('s', atSecond, readProbe(shiftedTwins)), 'src/probe.ts:4');
  assert.equal(proposedWhere('s', stamp(twinLines, 2), readProbe(shiftedTwins)), 'src/probe.ts:3');
  assert.equal(proposedWhere('s', atSecond, readProbe(twinLines.replace('a();\n};', 'b();\n};'))), null);
  // A copy elsewhere does not touch the review; an edit in another declaration does not either, while it adds or
  // removes no lines above the cited ones (those move the review: stale, with a proposed new line when exactly one
  // place gives its digest and the `where` is still in the file).
  const two = 'const a = {\n  size: 1,\n};\nconst b = {\n  size: 1,\n};\n';
  assert.equal(state(stamp(two, 2), two.replace(/size: 1,(?![\s\S]*size: 1,)/, 'size: 2,')), 'current');
  assert.equal(state(stamp(two, 5), two.replace('size: 1,', 'size: 1,\n  more: 2,')), 'stale');
  assert.equal(proposedWhere('s', stamp(two, 5), readProbe(two.replace('size: 1,', 'size: 1,\n  more: 2,'))), 'src/probe.ts:6');
  assert.equal(state(stamp(two, 2), `${two}const c = {\n  size: 1,\n};\n`), 'current');
  // A comment on the same line after a declaration belongs to that declaration: not to the next one, and an edit to it
  // makes the reviews in its own declaration stale.
  const trailing = 'const a = {};\nconst b = {\n  x: 1,\n};\n';
  assert.equal(state(stamp(trailing, 3), trailing.replace('const a = {};', 'const a = {}; // note')), 'current');
  assert.equal(state(stamp(trailing, 3), trailing.replace('\n};\n', '\n}; // note\n')), 'stale');
  // A `where` one line past the end (the empty entry after a final newline) names no code either.
  assert.equal(state({...stamp(trailing, 4), where: 'src/probe.ts:5'}, trailing), 'stale');
  assert.equal(proposedWhere('s', {...stamp(trailing, 4), where: 'src/probe.ts:5'}, readProbe(trailing)), null);
  // Lines past the end of the file name no code: stale, and nothing is proposed.
  const short = 'const a = {\n  x: 1,\n};\nconst b = {\n  x: 1,\n};\n';
  const atEnd = stamp(short, 5);
  const shortened = short.replace('const a = {\n  x: 1,\n};\n', '');
  assert.equal(state({...atEnd, where: 'src/probe.ts:9'}, shortened), 'stale');
  assert.equal(proposedWhere('s', {...atEnd, where: 'src/probe.ts:9'}, readProbe(shortened)), null);
  // A cited file that is gone is stale, and a review with no code digests its sentence alone.
  assert.equal(reviewStatus(sentence, review, () => null).state, 'stale');
  assert.equal(reviewStatus('x', {digest: webTextDigest('x', ''), verdict: 'removed'}).state, 'current');
});

test('what a review cites: its lines and the whole top-level declaration they sit in', () => {
  const cite = (source, first, last = first) => citedCode(citeIndex('probe.tsx', source), first, last);
  const source = '// header\nimport x from "x";\n\n/** Doc. */\nexport function F(p) {\n  return p;\n}\nconst z = 1;\n// trailing\n';
  // The declaration includes its leading comment; the file header belongs to the first statement.
  assert.equal(cite(source, 6), '  return p;\u0000at:2\u0000in:/** Doc. */\nexport function F(p) {\n  return p;\n}');
  assert.equal(cite(source, 1), '// header\u0000at:0\u0000in:// header\nimport x from "x";');
  // Lines across two statements cite both; lines outside every statement cite the whole file.
  assert.equal(cite(source, 7, 8), '}\nconst z = 1;\u0000at:3\u0000in:/** Doc. */\nexport function F(p) {\n  return p;\n}\nconst z = 1;');
  assert.equal(cite(source, 9), `// trailing\u0000at:8\u0000in:${source}`);
  // Lines past the end cite nothing.
  assert.equal(cite(source, 20), null);
});

test("every prop's default is one its React Native type takes", async () => {
  const problems = [];
  for (const {file, doc} of await docsWithContracts()) {
    for (const prop of doc.props ?? []) if (prop.default !== undefined && !defaultFits(prop.type, prop.default)) problems.push(`${file} ${prop.name} (${prop.type}): default ${prop.default}`);
  }
  assert.deepEqual(problems, []);
  // Defaults a review found, as probes.
  assert.equal(defaultFits("'content' | 'fill'", "'fit-content'"), false);
  assert.equal(defaultFits('number', "'100%'"), false);
  assert.equal(defaultFits("'0' | '1' | '2' | '3' | '4' | 'none' | 'rounded'", '3'), false);
  assert.equal(defaultFits("'content' | 'fill'", "'content'"), true);
});

test('the coverage list keeps components whose second letter is a capital (HStack) and leaves out constants', () => {
  const names = new Set(exportedComponents().map(item => item.name));
  for (const name of ['HStack', 'VStack', 'TokenGroup']) assert.ok(names.has(name), `${name} is missing from the coverage list`);
  assert.ok(![...names].some(name => /^[A-Z0-9_]+$/.test(name)), 'an ALL_CAPS constant is in the coverage list');
});

test("every component doc's props are its contract's (or, with no contract, its source's)", async () => {
  const problems = [];
  for (const {file, doc, source, contract, sourceFile} of await docsWithContracts()) {
    if (!contract && !sourceFile) {
      if ((doc.props ?? []).length) problems.push(`${file}: no ${source}.contract.ts or exported ${source}.tsx for its props`);
      continue;
    }
    const projections = contract ? contractProjections(contract) : {};
    // A contract's default reads in native terms (its projections), and one the type cannot take is not documented.
    const props = (contract ? contractProps(source, contract) : sourceProps(source, sourceFile)).map(prop => ({...prop, default: nativeDefault(prop.type, prop.default, projections[prop.name])}));
    for (const line of propsDrift(doc, props)) problems.push(`${file}: ${line}`);
  }
  assert.deepEqual(problems, []);
});

test('the props check reports a prop whose type or presence differs from the contract', () => {
  const props = [{name: 'label', type: 'string', required: true, default: null}, {name: 'size', type: "'sm' | 'md'", required: false, default: "'md'"}];
  assert.deepEqual(propsDrift({props: [{name: 'label', type: 'string', required: true}, {name: 'size', type: "'sm' | 'md'", default: "'md'"}]}, props), []);
  assert.equal(propsDrift({props: [{name: 'label', type: 'number', required: true}, {name: 'size', type: "'sm' | 'md'", default: "'md'"}]}, props).length, 2);
  assert.equal(propsDrift({props: [{name: 'label', type: 'string', required: true}]}, props).length, 1);
});

test('the compile check fails a missing import, a misspelled component and a one-platform prop on both platforms', async () => {
  const item = (label, code, platforms = PLATFORMS) => ({file: 'probe', label, code, platforms});
  const {diagnostics} = await exampleDiagnostics([
    item('ok', `import {Button} from '${PACKAGE_NAME}';\n\n<Button label="Go" />\n`),
    item('missing import', '<Button label="Go" />\n'),
    item('misspelled', `import {Button} from '${PACKAGE_NAME}';\n\n<Buton label="Go" />\n`),
    item('iOS prop everywhere', `import {Selector} from '${PACKAGE_NAME}';\n\n<Selector label="Fruit" options={[]} value="" menuStyle="popUp" />\n`),
    item('iOS prop on iOS', `import {Selector} from '${PACKAGE_NAME}';\n\n<Selector label="Fruit" options={[]} value="" menuStyle="popUp" />\n`, ['ios']),
    item('app data and a stand-in', `import {Button} from '${PACKAGE_NAME}';\n\n<SampleTile>{items.length}</SampleTile>\n<Button label={TITLE} onClick={handleClick} />\n`),
  ]);
  const failed = label => diagnostics.filter(entry => entry.label === label).map(entry => entry.platform);
  assert.deepEqual(failed('ok'), []);
  assert.deepEqual([...new Set(failed('missing import'))], ['ios', 'android']);
  assert.deepEqual([...new Set(failed('misspelled'))], ['ios', 'android']);
  assert.deepEqual([...new Set(failed('iOS prop everywhere'))], ['android']);
  assert.deepEqual(failed('iOS prop on iOS'), []);
  assert.deepEqual(failed('app data and a stand-in'), []);
});
