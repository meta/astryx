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
  // One edit from Core's useFocusTrap, and without an importPath.
  fs.writeFileSync(
    path.join(hookDir, 'useFocusTraps.doc.mjs'),
    [
      'export default {',
      "  type: 'function',",
      "  name: 'useFocusTraps',",
      "  usage: {description: 'Traps focus in several regions.'},",
      "  params: [{name: 'regions', type: 'number', description: 'How many regions.'}],",
      '  returns: [],',
      '};',
      '',
    ].join('\n'),
  );
  // Named like Core's Card component, which is not a hook.
  fs.writeFileSync(
    path.join(hookDir, 'useCard.doc.mjs'),
    [
      'export default {',
      "  type: 'function',",
      "  name: 'useCard',",
      "  importPath: '@test/widgets',",
      "  usage: {description: 'Reads the nearest card.'},",
      '  params: [],',
      '  returns: [],',
      '};',
      '',
    ].join('\n'),
  );
  // A doc that fails to load.
  fs.writeFileSync(
    path.join(hookDir, 'Gadget.doc.mjs'),
    "import './missing-module.mjs';\nexport default {name: 'Gadget'};\n",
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

  it('folds case as Core does', async () => {
    const run = await runCli(['hook', 'usewidgetstate', '--json'], fixtureDir);
    expect(run.code, run.stderr).toBe(0);
    expect(JSON.parse(run.stdout).data.name).toBe('useWidgetState');
  });

  it('prefers the integration hook to a near Core name', async () => {
    const run = await runCli(['hook', 'useFocusTraps', '--json'], fixtureDir);
    expect(run.code, run.stderr).toBe(0);
    const result = JSON.parse(run.stdout);
    expect(result.package).toBe('@test/widgets');
    expect(result.data.name).toBe('useFocusTraps');
  });

  it('reads an integration hook whose name matches a Core component, not the component', async () => {
    const run = await runCli(['hook', 'Card', '--json'], fixtureDir);
    expect(run.code, run.stderr).toBe(0);
    const result = JSON.parse(run.stdout);
    expect(result.type).toBe('hook.detail');
    expect(result.package).toBe('@test/widgets');
    expect(result.data.name).toBe('useCard');
  });

  it('imports a hook without importPath from its package', async () => {
    const run = await runCli(
      ['hook', 'useFocusTraps', '--detail', 'compact'],
      fixtureDir,
    );
    expect(run.code, run.stderr).toBe(0);
    expect(run.stdout).toContain("from '@test/widgets'");
    expect(run.stdout).not.toContain('@astryxdesign/core/hooks');
  });

  it('skips a doc that fails to load', async () => {
    const run = await runCli(['hook', 'Gadget', '--json'], fixtureDir);
    expect(run.code).toBe(1);
    expect(JSON.parse(run.stdout).code).toBe('ERR_UNKNOWN_HOOK');
  });

  it('answers from Core alone when the config cannot load', async () => {
    const broken = fs.mkdtempSync(
      path.join(os.tmpdir(), 'astryx-hook-broken-config-'),
    );
    try {
      fs.mkdirSync(path.join(broken, 'packages'), {recursive: true});
      fs.symlinkSync(findCoreDir(), path.join(broken, 'packages', 'core'));
      fs.writeFileSync(
        path.join(broken, 'package.json'),
        JSON.stringify({name: 'broken-app', version: '1.0.0'}),
      );
      fs.writeFileSync(
        path.join(broken, 'astryx.config.mjs'),
        "throw new Error('config fails');\n",
      );
      const core = await runCli(['hook', 'useFocusTrap', '--json'], broken);
      expect(core.code, core.stderr).toBe(0);
      expect(JSON.parse(core.stdout).package).toBe('@astryxdesign/core');
      const miss = await runCli(['hook', 'useWidgetState', '--json'], broken);
      expect(miss.code).toBe(1);
      expect(JSON.parse(miss.stdout).code).toBe('ERR_UNKNOWN_HOOK');
    } finally {
      fs.rmSync(broken, {recursive: true, force: true});
    }
  });

  it('still reads a Core hook as Core’s', async () => {
    const run = await runCli(['hook', 'useFocusTrap', '--json'], fixtureDir);
    expect(run.code, run.stderr).toBe(0);
    expect(JSON.parse(run.stdout).package).toBe('@astryxdesign/core');
  });
});
