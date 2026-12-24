// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file A JSON Schema validator for the keywords the contract schema uses.
 * @input A JSON Schema (draft 2020-12 subset) and a value.
 * @output Problems, each with the JSON path of the value it is about.
 * @position Lets `check-contracts` validate blocks with no dependency.
 */

/**
 * Validates `value` against `schema`. Supports `$ref` (local), `type`,
 * `enum`, `const`, `pattern`, `minLength`, `properties`, `required`,
 * `additionalProperties`, `propertyNames`, `minProperties`,
 * `maxProperties`, `items`, `minItems`, `maxItems`, `oneOf`, `allOf`,
 * and `if`/`then`.
 */
export function validate(schema, value, root = schema, at = '') {
  const s = resolve(schema, root);
  const problems = [];
  const say = message => problems.push(`${at || '(root)'}: ${message}`);

  if (s.$ref) throw new Error(`unsupported $ref ${s.$ref}`);
  if (s.allOf) {
    for (const sub of s.allOf) problems.push(...validate(sub, value, root, at));
  }
  if (s.oneOf) {
    const results = s.oneOf.map(sub => validate(sub, value, root, at));
    const passing = results.filter(r => r.length === 0).length;
    if (passing !== 1) {
      if (passing === 0) {
        // Report the closest branch of the value's own type: for an
        // object, the object branch's problems, not "must be string".
        const sameType = results.filter((_, i) => {
          const branch = resolve(s.oneOf[i], root);
          return !branch.type || typeMatches(branch.type, value);
        });
        const pool = sameType.length ? sameType : results;
        const best = pool.reduce((a, b) => (b.length < a.length ? b : a));
        problems.push(...best);
      } else {
        say(`matches ${passing} alternatives; expected exactly one`);
      }
    }
  }
  if (s.if && validate(s.if, value, root, at).length === 0 && s.then) {
    problems.push(...validate(s.then, value, root, at));
  }
  if ('const' in s && JSON.stringify(s.const) !== JSON.stringify(value)) {
    say(`must be ${JSON.stringify(s.const)}`);
  }
  if (
    s.enum &&
    !s.enum.some(v => JSON.stringify(v) === JSON.stringify(value))
  ) {
    say(
      `${JSON.stringify(value)} is not one of ${s.enum.map(v => JSON.stringify(v)).join(', ')}`,
    );
  }
  if (s.type && !typeMatches(s.type, value)) {
    say(`must be ${[].concat(s.type).join(' or ')}`);
    return problems;
  }
  if (typeof value === 'string') {
    if (s.minLength !== undefined && value.length < s.minLength)
      say(`must not be empty`);
    if (s.pattern && !new RegExp(s.pattern, 'u').test(value)) {
      say(`${JSON.stringify(value)} does not match ${s.pattern}`);
    }
  }
  if (Array.isArray(value)) {
    if (s.minItems !== undefined && value.length < s.minItems)
      say(`needs at least ${s.minItems} item(s)`);
    if (s.maxItems !== undefined && value.length > s.maxItems)
      say(`takes at most ${s.maxItems} item(s)`);
    if (s.items)
      value.forEach((v, i) =>
        problems.push(...validate(s.items, v, root, `${at}[${i}]`)),
      );
  }
  if (isObject(value)) {
    const keys = Object.keys(value);
    for (const key of s.required ?? [])
      if (!(key in value)) say(`missing required key "${key}"`);
    if (s.minProperties !== undefined && keys.length < s.minProperties)
      say(`needs at least ${s.minProperties} key(s)`);
    if (s.maxProperties !== undefined && keys.length > s.maxProperties)
      say(`takes at most ${s.maxProperties} key(s)`);
    for (const key of keys) {
      const where = `${at}.${key}`;
      if (s.propertyNames) {
        for (const p of validate(s.propertyNames, key, root, where))
          problems.push(p.replace(/^[^:]*: /, `${where}: key `));
      }
      if (s.properties && key in s.properties) {
        problems.push(...validate(s.properties[key], value[key], root, where));
      } else if (s.additionalProperties === false) {
        if (!s.properties || !(key in s.properties))
          say(`unknown key "${key}"`);
      } else if (isObject(s.additionalProperties)) {
        problems.push(
          ...validate(s.additionalProperties, value[key], root, where),
        );
      }
    }
  }
  return problems;
}

function resolve(schema, root) {
  if (
    schema &&
    typeof schema.$ref === 'string' &&
    schema.$ref.startsWith('#/')
  ) {
    const target = schema.$ref
      .slice(2)
      .split('/')
      .reduce((node, key) => node?.[key], root);
    if (!target) throw new Error(`unresolved $ref ${schema.$ref}`);
    return resolve(target, root);
  }
  return schema ?? {};
}

function isObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function typeMatches(type, value) {
  return [].concat(type).some(t => {
    if (t === 'object') return isObject(value);
    if (t === 'array') return Array.isArray(value);
    if (t === 'integer') return Number.isInteger(value);
    if (t === 'null') return value === null;
    return typeof value === t;
  });
}
