// Copyright (c) Meta Platforms, Inc. and affiliates.

// A small JSON Schema (draft-07) validator for the package's own schemas: the config plugin's options
// (plugin/options.schema.json, checked in normalize() at prebuild) and the capability declarations
// (declarations/schema.json, checked by the repository's layout check). No dependency: the plugin runs inside an app's
// a framework's prebuild with nothing of its own installed. The subset is what those two schemas use — `type`, `const`, `enum`,
// `required`, `properties`, `additionalProperties`, `items`, `minItems`, `maxItems`, `uniqueItems`, `minLength`,
// `maxLength`, `pattern`, `minimum`, `maximum`, `oneOf`, `anyOf`, `allOf`, `not`, `if` / `then` / `else`, and `$ref` into
// the same document (`#/definitions/<name>`, `#/properties/…`) — and a keyword outside it is refused, so a schema never
// silently relaxes.
//
//   const problems = validate(schema, value, 'options');
//   // → [{path: '', keyword: 'additionalProperties', message: 'options has unknown keys capabilites (the keys are …)'}, …]
//
// `path` names the failing value relative to the root (`''` for the root itself, `web.callbackScheme`,
// `web.projectCallbackHosts[0].host`); the third argument names the root in messages (`options`, a file name); `keyword`
// is the schema keyword that failed, so a caller can word one failure its own way. Problems come in document order, the
// first one at each value only (a value that is the wrong type is not also checked for its keys).
'use strict';

const KEYWORDS = new Set(['$schema', '$id', '$comment', '$ref', 'title', 'description', 'definitions', 'default', 'examples', 'type', 'const', 'enum', 'required', 'properties', 'additionalProperties', 'items', 'minItems', 'maxItems', 'uniqueItems', 'minLength', 'maxLength', 'pattern', 'minimum', 'maximum', 'oneOf', 'anyOf', 'allOf', 'not', 'if', 'then', 'else']);

const typeOf = value => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value === 'number' ? (Number.isInteger(value) ? 'integer' : 'number') : typeof value);
const isType = (value, type) => {
  const actual = typeOf(value);
  return type === actual || (type === 'number' && actual === 'integer');
};
const article = (type, schema) => ({
  array: 'an array',
  object: 'an object',
  string: schema.minLength >= 1 ? 'a non-empty string' : 'a string',
  boolean: 'true or false',
  integer: 'an integer',
  number: 'a number',
  null: 'null',
})[type] ?? type;

/** The schema `ref` points at inside `root` (`#/definitions/name`, `#/properties/web`); a reference elsewhere is refused. */
function resolve(root, ref) {
  if (typeof ref !== 'string' || !ref.startsWith('#/')) throw new Error(`schema: unsupported $ref ${JSON.stringify(ref)} (only references into the same document)`);
  let node = root;
  for (const part of ref.slice(2).split('/')) {
    node = node?.[part.replace(/~1/g, '/').replace(/~0/g, '~')];
    if (node === undefined) throw new Error(`schema: $ref ${ref} names nothing`);
  }
  return node;
}

/**
 * The problems `value` has against `schema` (`[]` when it conforms). `label` names the root value in messages
 * (`options`); `path` is the value's place under the root (`''` for the root); `root` is the document `$ref`s resolve in
 * (the schema itself by default).
 */
function validate(schema, value, label = 'value', path = '', root = schema) {
  const at = path === '' ? label : path;
  const next = (schema, value, child) => validate(schema, value, label, child, root);
  if (schema === true) return [];
  if (schema === false) return [{path, keyword: 'false', message: `${at} is not allowed`}];
  for (const keyword of Object.keys(schema)) {
    if (!KEYWORDS.has(keyword)) throw new Error(`schema: unsupported keyword ${keyword} at ${at}`);
  }
  if (schema.$ref !== undefined) return next(resolve(root, schema.$ref), value, path);
  const problem = (keyword, message) => [{path, keyword, message}];
  if (schema.const !== undefined && JSON.stringify(value) !== JSON.stringify(schema.const)) return problem('const', `${at} must be ${JSON.stringify(schema.const)}`);
  if (schema.enum !== undefined && !schema.enum.some(option => JSON.stringify(option) === JSON.stringify(value))) return problem('enum', `${at} must be one of ${schema.enum.map(option => JSON.stringify(option)).join(', ')}`);
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some(type => isType(value, type))) return problem('type', `${at} must be ${types.map(type => article(type, schema)).join(' or ')}`);
  }
  if (schema.oneOf !== undefined) {
    const matching = schema.oneOf.filter(option => next(option, value, path).length === 0);
    if (matching.length !== 1) return problem('oneOf', `${at} must match exactly one of ${schema.oneOf.length} shapes (${matching.length} match)`);
  }
  if (schema.anyOf !== undefined && !schema.anyOf.some(option => next(option, value, path).length === 0)) return problem('anyOf', `${at} matches none of ${schema.anyOf.length} shapes`);
  if (schema.allOf !== undefined) {
    const problems = schema.allOf.flatMap(option => next(option, value, path));
    if (problems.length) return problems;
  }
  if (schema.not !== undefined && next(schema.not, value, path).length === 0) return problem('not', `${at} is not allowed here`);
  if (schema.if !== undefined) {
    const branch = next(schema.if, value, path).length === 0 ? schema.then : schema.else;
    if (branch !== undefined) {
      const problems = next(branch, value, path);
      if (problems.length) return problems;
    }
  }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) return problem('minLength', `${at} must be ${schema.minLength === 1 ? 'a non-empty string' : `at least ${schema.minLength} characters`}`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) return problem('maxLength', `${at} must be at most ${schema.maxLength} characters`);
    if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(value)) return problem('pattern', `${at} ${JSON.stringify(value)} does not match ${schema.pattern}`);
  }
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) return problem('minimum', `${at} must be at least ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) return problem('maximum', `${at} must be at most ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) return problem('minItems', `${at} must list at least ${schema.minItems} ${schema.minItems === 1 ? 'item' : 'items'}`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) return problem('maxItems', `${at} must list at most ${schema.maxItems} ${schema.maxItems === 1 ? 'item' : 'items'}`);
    if (schema.uniqueItems && new Set(value.map(item => JSON.stringify(item))).size !== value.length) return problem('uniqueItems', `${at} lists an item twice`);
    if (schema.items !== undefined) {
      const problems = [];
      value.forEach((item, index) => problems.push(...next(schema.items, item, `${path}[${index}]`)));
      return problems;
    }
  }
  if (typeOf(value) === 'object') {
    const problems = [];
    const properties = schema.properties ?? {};
    const missing = (schema.required ?? []).filter(key => value[key] === undefined);
    if (missing.length) problems.push(...problem('required', `${at} needs ${missing.join(', ')}`));
    const extra = Object.keys(value).filter(key => !(key in properties));
    if (extra.length && schema.additionalProperties === false) {
      problems.push(...problem('additionalProperties', `${at} has unknown keys ${extra.join(', ')} (the keys are ${Object.keys(properties).join(', ')})`));
    } else if (extra.length && typeof schema.additionalProperties === 'object') {
      for (const key of extra) problems.push(...next(schema.additionalProperties, value[key], path === '' ? key : `${path}.${key}`));
    }
    for (const [key, property] of Object.entries(properties)) {
      if (value[key] !== undefined) problems.push(...next(property, value[key], path === '' ? key : `${path}.${key}`));
    }
    return problems;
  }
  return [];
}

module.exports = {validate};
