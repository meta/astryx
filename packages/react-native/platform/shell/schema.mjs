// Copyright (c) Meta Platforms, Inc. and affiliates.

// `manifest.schema.json` from `manifest.d.ts`: a JSON Schema (draft-07, the dialect the package's own validator reads,
// plugin/schema.js) of `astryx.shell`, generated from the one typed description of the manifest. `node schema.mjs --write`
// writes it, `node schema.mjs --check` (the default) fails when the file is stale. `manifest.js` validates a manifest
// against it first (the shape: keys, types, enums), then checks what a schema cannot carry (the refused Info.plist keys,
// build-setting references, the capability names, cross-field rules); `shell.test.cjs` holds the schema's key lists to
// the checker's. TypeScript's compiler API comes from the app that hosts the repository's tooling, as the spec-rule
// checker's does.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const TYPES = path.join(here, 'manifest.d.ts');
const SCHEMA = path.join(here, 'manifest.schema.json');
let ts;
try {
  ts = createRequire(path.join(here, '../../package.json'))('typescript');
} catch {
  console.error('schema.mjs needs typescript from the package\'s development dependencies (install them): it reads manifest.d.ts with the compiler API');
  process.exit(2);
}

/** The JSDoc text of a declaration, one line. */
function docOf(node) {
  const docs = ts.getJSDocCommentsAndTags(node).filter(tag => tag.kind === ts.SyntaxKind.JSDoc);
  const text = docs.map(doc => (typeof doc.comment === 'string' ? doc.comment : (doc.comment ?? []).map(part => part.text).join(''))).join(' ').replace(/\s+/g, ' ').trim();
  return text || undefined;
}

/**
 * The schema of a type node. Interfaces and aliases become `$defs` references; `Pick<T, 'a' | 'b'>` inlines the picked
 * members; a union of string literals is an `enum`; index signatures become `additionalProperties`.
 */
function schemaOf(node, declarations, defs) {
  switch (node.kind) {
    case ts.SyntaxKind.StringKeyword:
      return {type: 'string'};
    case ts.SyntaxKind.NumberKeyword:
      return {type: 'number'};
    case ts.SyntaxKind.BooleanKeyword:
      return {type: 'boolean'};
    case ts.SyntaxKind.ArrayType:
      return {type: 'array', items: schemaOf(node.elementType, declarations, defs)};
    case ts.SyntaxKind.ParenthesizedType:
      return schemaOf(node.type, declarations, defs);
    case ts.SyntaxKind.LiteralType:
      if (ts.isStringLiteral(node.literal)) return {const: node.literal.text};
      throw new Error(`schema: unsupported literal ${node.getText()}`);
    case ts.SyntaxKind.UnionType: {
      const members = node.types.map(member => schemaOf(member, declarations, defs));
      if (members.every(member => 'const' in member)) return {type: 'string', enum: members.map(member => member.const)};
      return {anyOf: members};
    }
    case ts.SyntaxKind.TypeLiteral:
      return objectSchema(node.members, declarations, defs);
    case ts.SyntaxKind.TypeReference: {
      const name = node.typeName.getText();
      if (name === 'Pick') {
        const [target, keys] = node.typeArguments;
        const picked = new Set((keys.kind === ts.SyntaxKind.UnionType ? keys.types : [keys]).map(key => key.literal.text));
        const declaration = declarations.get(target.typeName.getText());
        return objectSchema(declaration.members.filter(member => picked.has(member.name.getText())), declarations, defs);
      }
      if (!declarations.has(name)) throw new Error(`schema: unknown type ${name}`);
      defineType(name, declarations, defs);
      return {$ref: `#/definitions/${name}`};
    }
    default:
      throw new Error(`schema: unsupported type ${ts.SyntaxKind[node.kind]} (${node.getText()})`);
  }
}

function objectSchema(members, declarations, defs) {
  const schema = {type: 'object', properties: {}, additionalProperties: false};
  const required = [];
  for (const member of members) {
    if (ts.isIndexSignatureDeclaration(member)) {
      schema.additionalProperties = schemaOf(member.type, declarations, defs);
      continue;
    }
    if (!ts.isPropertySignature(member)) throw new Error(`schema: unsupported member ${member.getText()}`);
    const name = member.name.getText();
    const property = schemaOf(member.type, declarations, defs);
    const doc = docOf(member);
    if (doc) property.description = doc;
    schema.properties[name] = property;
    if (!member.questionToken) required.push(name);
  }
  if (!Object.keys(schema.properties).length) delete schema.properties;
  if (required.length) schema.required = required;
  return schema;
}

function defineType(name, declarations, defs) {
  if (defs[name]) return;
  const declaration = declarations.get(name);
  defs[name] = {}; // reserve: a recursive type (PlistValue) refers to itself
  const schema = ts.isInterfaceDeclaration(declaration) ? objectSchema(declaration.members, declarations, defs) : schemaOf(declaration.type, declarations, defs);
  const doc = docOf(declaration);
  if (doc) schema.description = doc;
  defs[name] = schema;
}

export function generate() {
  const source = ts.createSourceFile(TYPES, fs.readFileSync(TYPES, 'utf8'), ts.ScriptTarget.Latest, true);
  const declarations = new Map();
  for (const statement of source.statements) if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) declarations.set(statement.name.text, statement);
  const defs = {};
  defineType('AstryxShellManifest', declarations, defs);
  const root = defs.AstryxShellManifest;
  delete defs.AstryxShellManifest;
  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    title: 'astryx.shell',
    description: 'The shell manifest in an app\'s package.json (`astryx.shell`): what `npx @astryxdesign/react-native shell` generates ios/ and android/ from. Generated from platform/shell/manifest.d.ts by schema.mjs. The generator validates a manifest against this schema first (plugin/schema.js), then checks what a schema cannot say: the refused Info.plist keys, build-setting references, capability names and cross-field rules (manifest.js).',
    ...root,
    definitions: defs,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = `${JSON.stringify(generate(), null, 2)}\n`;
  if (process.argv.includes('--write')) {
    fs.writeFileSync(SCHEMA, text);
    console.log(`manifest.schema.json: written (${Object.keys(JSON.parse(text).properties).length} top-level keys)`);
  } else {
    const current = fs.existsSync(SCHEMA) ? fs.readFileSync(SCHEMA, 'utf8') : '';
    if (current !== text) {
      console.error('manifest.schema.json is stale: run node platform/shell/schema.mjs --write');
      process.exit(1);
    }
    console.log('manifest.schema.json: current');
  }
}
