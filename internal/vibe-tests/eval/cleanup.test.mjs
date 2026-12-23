// Copyright (c) Meta Platforms, Inc. and affiliates.

import {spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const EVAL_DIR = path.dirname(fileURLToPath(import.meta.url));

// Stand-ins for npm, the arm's tools and the agent, so the real runner needs
// no network, browser or model. The install makes enough folders that a second
// signal arrives while the runner removes them. Like npm, it writes by absolute
// path, so it can create a folder again after the runner removed it.
const PROGRAMS = {
  npm: 'mkdir -p $(seq -f "$PWD/node_modules/dep%g" 2000); [ -z "$SLOW_INSTALL" ] || { sleep 0.5; mkdir -p "$PWD/node_modules/late"; }',
  npx: `if grep -q notAProp src/App.tsx; then
  echo "src/App.tsx(1,1): error TS1: first"; echo "src/App.tsx(2,1): error TS2: second"; exit 1
fi
mkdir -p dist && touch dist/index.html`,
  'failing-agent': 'exit 1',
  'hanging-agent': 'sleep 60',
};

describe.skipIf(process.platform === 'win32')('the packages a run installs', () => {
  let root;
  let out;

  beforeEach(() => {
    root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'vibe-cleanup-')));
    out = path.join(root, 'out');
    fs.cpSync(EVAL_DIR, path.join(root, 'repo/internal/vibe-tests/eval'), {recursive: true});
    const playwright = path.join(root, 'repo/node_modules/playwright-core');
    fs.mkdirSync(playwright, {recursive: true});
    fs.writeFileSync(path.join(playwright, 'index.js'), 'exports.chromium = {launch: async () => ({close: async () => {}})};\n');
    fs.mkdirSync(path.join(root, 'bin'));
    for (const [name, script] of Object.entries(PROGRAMS)) {
      fs.writeFileSync(path.join(root, 'bin', name), `#!/bin/sh\n${script}\n`, {mode: 0o755});
    }
  });

  afterEach(() => {
    fs.rmSync(root, {recursive: true, force: true});
  });

  /** Starts the runner. Its log, its exit code and a way to signal it. */
  function startEval(args, env) {
    const child = spawn(
      process.execPath,
      [path.join(root, 'repo/internal/vibe-tests/eval/run.mjs'), '--tasks', 'newsletter-signup', '--arms', 'astryx-vite', '--out', out, ...args],
      {
        env: {...process.env, PATH: `${path.join(root, 'bin')}:${process.env.PATH}`, ...env},
        stdio: ['ignore', 'ignore', 'pipe'],
      },
    );
    const run = {log: '', signal: name => child.kill(name)};
    child.stderr.on('data', chunk => (run.log += chunk));
    run.exit = new Promise(resolve => child.on('close', resolve));
    return run;
  }

  const installed = () =>
    fs.existsSync(out)
      ? fs
          .readdirSync(out, {recursive: true})
          .filter(file => path.basename(file) === 'node_modules')
          .sort()
      : [];
  const agentRun = ['--model', 'm', '--budget-usd', '9', '--reps', '2'];

  it('leave each workspace when its agent fails, and stay in the base for a regrade', async () => {
    const run = startEval(agentRun, {VIBE_EVAL_AGENT_BIN: path.join(root, 'bin/failing-agent')});
    expect(await run.exit).toBe(0);
    expect(installed()).toEqual(['bases/astryx-vite/node_modules']);
  }, 20_000);

  it('leave each workspace when Ctrl-C stops the run, also when pnpm forwards a second signal', async () => {
    const run = startEval(agentRun, {VIBE_EVAL_AGENT_BIN: path.join(root, 'bin/hanging-agent')});
    await vi.waitUntil(() => run.log.includes('r2: agent started'), {timeout: 15_000});
    run.signal('SIGINT');
    await vi.waitUntil(() => run.log.includes('SIGINT'), {interval: 1});
    run.signal('SIGINT');
    const code = await run.exit;
    expect(installed()).toEqual(['bases/astryx-vite/node_modules']);
    expect(code).toBe(130);
  }, 20_000);

  it('all go after a self-test', async () => {
    await startEval(['--self-test']).exit;
    expect(fs.existsSync(path.join(out, 'self-test.json'))).toBe(true);
    expect(installed()).toEqual([]);
  }, 20_000);

  it('all go when Ctrl-C stops a self-test during the install, which ends with it', async () => {
    const run = startEval(['--self-test'], {SLOW_INSTALL: '1'});
    await vi.waitUntil(() => installed().length > 0, {timeout: 15_000});
    run.signal('SIGINT');
    const code = await run.exit;
    await sleep(800);
    expect(installed()).toEqual([]);
    expect(code).toBe(130);
  }, 20_000);
});
