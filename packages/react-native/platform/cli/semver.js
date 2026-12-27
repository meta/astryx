// Copyright (c) Meta Platforms, Inc. and affiliates.

// The slice of semver the command line needs, with no dependency (the package has no runtime dependencies): parse a
// version, compare two, and test one against a range as package.json writes them — `1.2.3`, `>=1.2.3`, `<2.0.0`,
// `~1.2.3`, `^1.2.3`, `1.x`, `*`, space for and, `||` for or, prerelease tags ordered as semver orders them.
'use strict';

const VERSION = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

/** `{major, minor, patch, prerelease: string[]}` or null when `text` is not a version. */
function parse(text) {
  const match = VERSION.exec(String(text).trim());
  if (!match) return null;
  return {major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]), prerelease: match[4] ? match[4].split('.') : []};
}

function compareIdentifiers(a, b) {
  const [na, nb] = [/^\d+$/.test(a), /^\d+$/.test(b)];
  if (na && nb) return Number(a) - Number(b);
  if (na) return -1; // numeric identifiers sort before alphanumeric ones
  if (nb) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Negative, zero or positive as `a` is below, equal to or above `b` (both parsed or parseable). */
function compare(a, b) {
  const [va, vb] = [typeof a === 'string' ? parse(a) : a, typeof b === 'string' ? parse(b) : b];
  if (!va || !vb) throw new Error(`not a version: ${!va ? a : b}`);
  for (const key of ['major', 'minor', 'patch']) if (va[key] !== vb[key]) return va[key] - vb[key];
  if (!va.prerelease.length || !vb.prerelease.length) return (va.prerelease.length ? -1 : 0) - (vb.prerelease.length ? -1 : 0); // a release is above its prereleases
  for (let i = 0; i < Math.max(va.prerelease.length, vb.prerelease.length); i++) {
    if (va.prerelease[i] === undefined) return -1;
    if (vb.prerelease[i] === undefined) return 1;
    const c = compareIdentifiers(va.prerelease[i], vb.prerelease[i]);
    if (c) return c;
  }
  return 0;
}

/** A partial version (`1`, `1.2`, `1.x`, `1.2.3-beta.1`) to `{version, parts}`: how many parts were given. */
function partial(text) {
  const clean = text.replace(/^v/, '');
  const [core, pre] = clean.split('-');
  const parts = core.split('.').filter(part => part !== '' && part !== 'x' && part !== 'X' && part !== '*');
  if (parts.length > 3 || parts.some(part => !/^\d+$/.test(part))) return null;
  const [major = 0, minor = 0, patch = 0] = parts.map(Number);
  return {version: {major, minor, patch, prerelease: pre ? pre.split('.') : []}, parts: parts.length};
}

/** One comparator (`>=1.2.3`, `~1.2`, `^0.1.0`, `1.x`, `1.2.3`) to a list of `{op, version}` tests. */
function comparator(text) {
  const match = /^(>=|<=|>|<|=|~|\^)?\s*(.+)$/.exec(text.trim());
  if (!match) return null;
  const [, op = '=', rest] = match;
  const p = partial(rest);
  if (!p) return null;
  const {version: v, parts} = p;
  const next = (major, minor) => ({major, minor, patch: 0, prerelease: parts ? ['0'] : []}); // `<2.0.0-0`: no 2.0.0 prerelease passes
  if (op === '~' || (op === '=' && parts === 2)) return [{op: '>=', version: v}, {op: '<', version: next(v.major, v.minor + 1)}];
  if (op === '^') {
    if (v.major > 0 || parts === 1) return [{op: '>=', version: v}, {op: '<', version: {major: v.major + 1, minor: 0, patch: 0, prerelease: ['0']}}];
    if (v.minor > 0 || parts === 2) return [{op: '>=', version: v}, {op: '<', version: next(0, v.minor + 1)}];
    return [{op: '>=', version: v}, {op: '<', version: {major: 0, minor: 0, patch: v.patch + 1, prerelease: ['0']}}];
  }
  if (op === '=') {
    if (parts === 0) return []; // `*` or `x`
    if (parts === 1) return [{op: '>=', version: v}, {op: '<', version: {major: v.major + 1, minor: 0, patch: 0, prerelease: ['0']}}];
    return [{op: '=', version: v}];
  }
  return [{op, version: v}];
}

/** True when `version` satisfies the package.json `range` (a prerelease version passes only a comparator that names a prerelease on the same major.minor.patch, as npm does). */
function satisfies(version, range) {
  const v = parse(version);
  if (!v) return false;
  return String(range).split('||').some(clause => {
    const tests = clause.trim().split(/\s+/).filter(Boolean).flatMap(part => comparator(part) ?? [{op: 'invalid', version: v}]);
    if (tests.some(test => test.op === 'invalid')) return false;
    if (v.prerelease.length && !tests.some(test => test.version.prerelease.length && test.version.major === v.major && test.version.minor === v.minor && test.version.patch === v.patch)) return false;
    return tests.every(({op, version: w}) => {
      const c = compare(v, w);
      return op === '=' ? c === 0 : op === '>=' ? c >= 0 : op === '>' ? c > 0 : op === '<=' ? c <= 0 : c < 0;
    });
  });
}

/** True when the text parses as a range this module understands (every comparator known). */
function validRange(range) {
  return String(range).split('||').every(clause => clause.trim().split(/\s+/).filter(Boolean).every(part => comparator(part) !== null));
}

module.exports = {parse, compare, satisfies, validRange};
