// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Contract: required lint's format step leaves a release merge-back to
 *   its byte-equality validator.
 * @input Lint workflow YAML
 * @output The format and merge-back steps' conditions for each branch kind
 * @position Node contract beside ci-merge-back-scope.test.mjs
 *
 * A merge-back must carry the published release outputs byte for byte, so it
 * cannot reformat a published changelog. The format step skips that branch;
 * the merge-back validator in the same job still runs and checks the bytes.
 */

import fs from 'node:fs';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

const lint = yaml.parse(
  fs.readFileSync(new URL('../workflows/lint.yml', import.meta.url), 'utf8'),
);
const steps = lint.jobs.lint.steps;
const step = name => steps.find(each => each.name === name);

function runs(name, {event = 'pull_request', mergeBack}) {
  // The step id has hyphens, so the expression reads it as one name.
  const expression = step(name)
    .if.replace(/^\$\{\{\s*|\s*\}\}$/g, '')
    .replaceAll('steps.release-merge-back-scope.outputs.required', 'required');
  return Function(
    'github',
    'required',
    `return Boolean(${expression});`,
  )({event_name: event}, String(mergeBack));
}

const FORMAT = 'Check formatting of changed files';
const VALIDATE = 'Validate release merge-back in required lint';

describe('formatting and the release merge-back', () => {
  it('checks formatting on an ordinary pull request', () => {
    expect(runs(FORMAT, {mergeBack: false})).toBe(true);
  });

  it('leaves a merge-back branch to the byte-equality validator', () => {
    expect(runs(FORMAT, {mergeBack: true})).toBe(false);
    expect(runs(VALIDATE, {mergeBack: true})).toBe(true);
  });

  it('runs neither check outside a pull request', () => {
    expect(runs(FORMAT, {event: 'push', mergeBack: false})).toBe(false);
  });

  it('detects the merge-back branch before the format step', () => {
    const names = steps.map(each => each.name);
    expect(
      names.indexOf('Detect the release merge-back branch contract'),
    ).toBeLessThan(names.indexOf(FORMAT));
  });
});
