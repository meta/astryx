// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CLI behavior for `astryx theme list`.
 *
 * `theme list` shows the themes this project can add now. Themes in packages
 * it has not installed are `discover`'s, so the list ends by pointing there:
 * an agent that never learns `discover` exists searches the registry instead.
 */

import {describe, it, expect, beforeEach, afterEach} from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import {runCli} from '../../../test-utils/run-cli.mjs';

let tmpDir;
beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-cli-theme-list-'));
});
afterEach(() => {
  fs.rmSync(tmpDir, {recursive: true, force: true});
});

describe('astryx theme list', () => {
  it('lists bundled themes and points at import, eject, and discover', async () => {
    // Inside a project; outside one there is no app to import into
    // (outside-project.test.mjs).
    fs.writeFileSync(
      path.join(tmpDir, 'package.json'),
      '{"name":"app","dependencies":{"@astryxdesign/core":"*"}}',
    );
    const {status, stdout} = await runCli(['theme', 'list'], {cwd: tmpDir});

    expect(status).toBe(0);
    expect(stdout).toMatch(/^slug:\s+neutral$/m);
    expect(stdout).toMatch(/^package:\s+@astryxdesign\/cli$/m);
    expect(stdout).toMatch(/Import one: .*theme add <slug>/m);
    expect(stdout).not.toContain('theme add <slug> --import');
    expect(stdout).toMatch(/Fork source: .*theme eject <slug>/m);
    expect(stdout).toMatch(/More themes in packages you could add: .*discover theme$/m);
  });

  it('keeps the JSON envelope free of the hint', async () => {
    const {status, stdout} = await runCli(['--json', 'theme', 'list'], {cwd: tmpDir});

    expect(status).toBe(0);
    expect(stdout).not.toContain('discover');
    expect(JSON.parse(stdout).type).toBe('theme.list');
  });

  // A --package filter that matches nothing is not a project without themes:
  // the text names the filter and the same list without it (JSON stays data: []).
  it.each([
    ['theme list', ['theme', 'list'], '@nope/x', /^Without the filter: .*theme list$/m],
    ['theme add --list', ['theme', 'add', '--list'], '@nope/x', /^Without the filter: .*theme add --list$/m],
    ['theme list with an empty --package', ['theme', 'list'], '', /^Without the filter: .*theme list$/m],
  ])('names the package filter when %s matches nothing', async (_label, command, filter, unfiltered) => {
    fs.writeFileSync(
      path.join(tmpDir, 'package.json'),
      '{"name":"app","dependencies":{"@astryxdesign/core":"*"}}',
    );
    const {status, stdout} = await runCli([...command, `--package=${filter}`], {cwd: tmpDir});

    expect(status).toBe(0);
    expect(stdout).toContain(`No themes match --package "${filter}".`);
    expect(stdout).not.toContain('No themes are available in this project.');
    expect(stdout).toMatch(unfiltered);
    expect(stdout).toMatch(/More themes in packages you could add: .*discover theme$/m);
  });

  it('keeps the JSON list empty when --package matches nothing', async () => {
    const {status, stdout} = await runCli(['--json', 'theme', 'list', '--package', '@nope/x'], {cwd: tmpDir});

    expect(status).toBe(0);
    const body = JSON.parse(stdout);
    expect(body.type).toBe('theme.list');
    expect(body.data).toEqual([]);
  });

  it('lists the themes a matching --package names', async () => {
    fs.writeFileSync(
      path.join(tmpDir, 'package.json'),
      '{"name":"app","dependencies":{"@astryxdesign/core":"*"}}',
    );
    const {status, stdout} = await runCli(['theme', 'list', '--package', '@astryxdesign/theme-neutral'], {cwd: tmpDir});

    expect(status).toBe(0);
    expect(stdout).toMatch(/^slug:\s+neutral$/m);
    expect(stdout).not.toContain('No themes');
  });
});
