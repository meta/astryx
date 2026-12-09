// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx hook <name>` reads a hook doc that an installed integration
 * documents, and names the integration's package.
 */

import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {findCoreDir} from '../../../foundation/fs/paths.mjs';
import {runCli} from '../../../test-utils/run-cli.mjs';

/** @type {string} */
let fixtureDir;

beforeAll(() => {
  // Outside the source tree, so a scan of the repo's docs never finds it.
  fixtureDir = fs.mkdtempSync(
    path.join(os.tmpdir(), 'astryx-hook-integration-'),
  );
  fs.mkdirSync(path.join(fixtureDir, 'packages'), {recursive: true});
  fs.symlinkSync(findCoreDir(), path.join(fixtureDir, 'packages', 'core'));
  fs.writeFileSync(
    path.join(fixtureDir, 'package.json'),
    JSON.stringify({name: 'fixture-app', version: '1.0.0'}),
  );
  fs.writeFileSync(
    path.join(fixtureDir, 'astryx.config.mjs'),
    "export default { integrations: ['@test/widgets'] };",
  );
  const intDir = path.join(fixtureDir, 'node_modules', '@test', 'widgets');
  const hookDir = path.join(intDir, 'components', 'Widget');
  fs.mkdirSync(hookDir, {recursive: true});
  fs.writeFileSync(
    path.join(intDir, 'package.json'),
    JSON.stringify({name: '@test/widgets', version: '1.0.0', exports: {}}),
  );
  fs.writeFileSync(
    path.join(intDir, 'astryx.integration.mjs'),
    "export default { components: './components' };",
  );
  fs.writeFileSync(
    path.join(hookDir, 'useWidgetState.doc.mjs'),
    [
      'export default {',
      "  type: 'function',",
      "  name: 'useWidgetState',",
      "  displayName: 'useWidgetState',",
      "  importPath: '@test/widgets',",
      "  usage: {description: 'Keeps the state of a widget.'},",
      "  params: [{name: 'initial', type: 'boolean', description: 'The first state.'}],",
      "  returns: [{name: 'isOpen', type: 'boolean', description: 'The current state.'}],",
      '};',
      '',
    ].join('\n'),
  );
});

afterAll(() => {
  fs.rmSync(fixtureDir, {recursive: true, force: true});
});

describe('hook <name> reads an integration hook doc', () => {
  it('prints the doc and names the integration package', async () => {
    const run = await runCli(['hook', 'useWidgetState', '--json'], fixtureDir);
    expect(run.code, run.stderr).toBe(0);
    const result = JSON.parse(run.stdout);
    expect(result.type).toBe('hook.detail');
    expect(result.package).toBe('@test/widgets');
    expect(result.data.name).toBe('useWidgetState');
  });

  it('prints its parameters with --params', async () => {
    const run = await runCli(
      ['hook', 'useWidgetState', '--params', '--json'],
      fixtureDir,
    );
    expect(run.code, run.stderr).toBe(0);
    const result = JSON.parse(run.stdout);
    expect(result.type).toBe('hook.detail.params');
    expect(result.package).toBe('@test/widgets');
    expect(result.data.map((/** @type {any} */ p) => p.name)).toEqual([
      'initial',
    ]);
  });

  it('names the package in text output', async () => {
    const run = await runCli(['hook', 'useWidgetState'], fixtureDir);
    expect(run.code, run.stderr).toBe(0);
    expect(run.stdout).toContain('package: @test/widgets');
    expect(run.stdout).toContain('# useWidgetState');
  });

  it('still reads a Core hook as Core’s', async () => {
    const run = await runCli(['hook', 'useFocusTrap', '--json'], fixtureDir);
    expect(run.code, run.stderr).toBe(0);
    expect(JSON.parse(run.stdout).package).toBe('@astryxdesign/core');
  });
});
