// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Each checkout step in ci.yml has its own time bound. A shallow checkout
 * stops after 2 minutes (1 in a job of 8 minutes or less) and is tried up to
 * three times, and the job stops with "checkout failed three times" when all
 * three failed, so a fetch that hangs in the git service costs a retry of a
 * minute or two instead of the job. A full-history checkout stops after the
 * bound its job names and keeps one try. The bounds are for the tool alone:
 * they lower no test budget.
 */

import {spawn, spawnSync} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';
import {withoutReportGate} from './ci-pr-gate.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const ci = yaml.parse(
  fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8'),
);

/** Every checkout step, named by its job and position. */
const checkouts = Object.entries(ci.jobs).flatMap(([job, spec]) =>
  /** @type {any} */ (spec.steps ?? [])
    .map((/** @type {any} */ step, /** @type {number} */ i) => ({
      job,
      where: `${job} step ${i + 1}${step.name ? ` (${step.name})` : ''}`,
      step,
    }))
    .filter((/** @type {any} */ {step}) =>
      String(step.uses ?? '').startsWith('actions/checkout@'),
    ),
);

// Full-history checkouts take longer: release-bump took up to 143 s in recent
// runs, and release-merge-back fetches the same history. release-authority
// keeps no step bound: the release lanes read its failure as a refused
// authority, while its job time already bounds a stalled checkout.
const BOUND = {'release-bump': 10, 'release-merge-back': 10};
const UNBOUNDED = new Set(['release-authority']);

/** A job whose own time is 8 minutes or less. */
const shortJob = (/** @type {string} */ job) => {
  const cap = ci.jobs[job]['timeout-minutes'];
  return typeof cap === 'number' && cap <= 8;
};

// A successful first try took 12 s at the median and 23 s at p99 over 3,197
// first checkouts (12/25 to 12/26); a hung one never finishes by itself, and
// its retry finishes in seconds. Three tries of a short job's bound (3
// minutes) fit where one try of 3 minutes did before.
const TRY = 2;
const SHORT_TRY = 1;

/** The bound of each try of a checkout in this job. */
const tryBound = (/** @type {string} */ job) =>
  shortJob(job) ? SHORT_TRY : TRY;

/** A step condition without its `${{ }}`: the second try and the stop carry it over. */
const unwrap = (/** @type {unknown} */ condition) =>
  condition == null
    ? ''
    : withoutReportGate(
        String(condition)
          .replace(/^\$\{\{\s*/, '')
          .replace(/\s*\}\}$/, ''),
      );

/** A checkout tried three times: not a full-history one. */
const retried = (/** @type {string} */ job) =>
  !UNBOUNDED.has(job) && BOUND[job] === undefined;

const CLEAR = "Clear the first try's folder";
const CLEAR_SECOND = "Clear the second try's folder";
const STOP = 'Stop when the checkout failed three times';

/** Every retried checkout in every workflow: the try before, the steps between, and the retry. */
const twoTries = fs
  .readdirSync(path.join(root, '.github/workflows'))
  .filter(file => /\.ya?ml$/.test(file))
  .flatMap(file => {
    const workflow = yaml.parse(
      fs.readFileSync(path.join(root, '.github/workflows', file), 'utf8'),
    );
    return Object.entries(workflow.jobs ?? {}).flatMap(([job, spec]) => {
      const steps = /** @type {any[]} */ (spec.steps ?? []);
      return steps.flatMap((again, i) => {
        if (!String(again.uses ?? '').startsWith('actions/checkout@'))
          return [];
        // A second try follows its first try; a third try follows the second.
        const match = /^(.+)([_-])(again|third)$/.exec(String(again.id ?? ''));
        if (!match) return [];
        const before =
          match[3] === 'again' ? match[1] : `${match[1]}${match[2]}again`;
        const first = steps.findIndex(step => step.id === before);
        return [
          {
            where: `${file} ${job} ${again.id}`,
            first: steps[first],
            between: steps.slice(first + 1, i),
            again,
          },
        ];
      });
    });
  });

describe('ci.yml checkout steps', () => {
  it('exist', () => {
    expect(checkouts.length).toBeGreaterThan(0);
  });

  it('each stop after their bound: 2 minutes a try, 1 in a short job, or the bound their job names', () => {
    const wrong = checkouts
      .filter(({job, step}) =>
        UNBOUNDED.has(job)
          ? step['timeout-minutes'] !== undefined
          : step['timeout-minutes'] !== (BOUND[job] ?? tryBound(job)),
      )
      .map(({where}) => where);
    expect(wrong).toEqual([]);
  });

  it('each stop before their job does', () => {
    const late = checkouts
      .filter(({job, step}) => {
        const cap = ci.jobs[job]['timeout-minutes'];
        return (
          typeof cap === 'number' &&
          step['timeout-minutes'] !== undefined &&
          step['timeout-minutes'] >= cap
        );
      })
      .map(({where}) => where);
    expect(late).toEqual([]);
  });

  it('each try again after a failure, up to three tries, and the job stops when all three failed', () => {
    const wrong = [];
    for (const [job, spec] of Object.entries(ci.jobs)) {
      if (!retried(job)) continue;
      const steps = /** @type {any[]} */ (spec.steps ?? []);
      steps.forEach((step, i) => {
        if (!String(step.uses ?? '').startsWith('actions/checkout@')) return;
        if (/_(again|third)$/.test(String(step.id ?? ''))) return;
        const where = `${job} step ${i + 1}`;
        let at = i + 1;
        const clear = steps[at]?.name === CLEAR ? steps[at++] : undefined;
        const again = steps[at++];
        const clearSecond =
          steps[at]?.name === CLEAR_SECOND ? steps[at++] : undefined;
        const third = steps[at++];
        const stop = steps[at];
        const id = step.id;
        const admission = step.with?.path === '.ci-admission-primary';
        const sameFolder =
          (again?.with?.path ?? '.') === (step.with?.path ?? '.');
        const withFor = (/** @type {string} */ folder) =>
          JSON.stringify(admission ? {...step.with, path: folder} : step.with);
        const ok =
          typeof id === 'string' &&
          // A retry into the same folder, the workspace included, starts
          // from a cleared folder.
          (clear !== undefined) === sameFolder &&
          (clearSecond !== undefined) === sameFolder &&
          (!clear || clear.if === `steps.${id}.outcome == 'failure'`) &&
          (!clearSecond ||
            (clearSecond.if === `steps.${id}_again.outcome == 'failure'` &&
              clearSecond.run === clear?.run)) &&
          step['continue-on-error'] === true &&
          again?.id === `${id}_again` &&
          third?.id === `${id}_third` &&
          [again, third].every(
            t =>
              t.uses === step.uses &&
              t['continue-on-error'] === true &&
              t['timeout-minutes'] === step['timeout-minutes'],
          ) &&
          JSON.stringify(again.with) === withFor('.ci-admission-retry') &&
          JSON.stringify(third.with) === withFor('.ci-admission-third') &&
          unwrap(again.if).endsWith(
            `steps.${id}.outcome != 'success' && steps.${id}.outcome != 'skipped'`,
          ) &&
          String(again.if).includes(unwrap(step.if)) &&
          // The second try runs only inside the first try's gate, after a
          // failed first try, so its outcome alone decides the third.
          third.if === `steps.${id}_again.outcome == 'failure'` &&
          stop?.name === STOP &&
          stop.if === `steps.${id}_third.outcome == 'failure'` &&
          /checkout failed three times/.test(stop.run) &&
          /exit 1\s*$/.test(stop.run);
        if (!ok) wrong.push(where);
      });
    }
    expect(wrong).toEqual([]);
  });

  it('gives each admission checkout try its own folder and links the one that succeeded', () => {
    const deploy = yaml.parse(
      fs.readFileSync(path.join(root, '.github/workflows/deploy.yml'), 'utf8'),
    );
    // ci.yml tries three times; deploy.yml keeps two tries.
    const jobs = [
      ['room', ci.jobs.room, ['checkout', 'checkout_again', 'checkout_third']],
      [
        'admission',
        ci.jobs.admission,
        ['checkout', 'checkout_again', 'checkout_third'],
      ],
      [
        'main-commit',
        deploy.jobs['main-commit'],
        ['checkout', 'checkout-again'],
      ],
    ];
    const folders = ['primary', 'retry', 'third'];
    for (const [name, job, ids] of jobs) {
      const steps = /** @type {any[]} */ (job.steps);
      const tries = ids.map(id => steps.find(step => step.id === id));
      // No job shares a folder between its tries.
      expect(
        tries.map(t => t.with.path),
        name,
      ).toEqual(folders.slice(0, ids.length).map(f => `.ci-admission-${f}`));
      const select = steps.find(
        step => step.name === 'Use the successful admission checkout',
      );
      expect(select.if, name).toBe(
        ids.map(id => `steps.${id}.outcome == 'success'`).join(' || '),
      );
      // The path expression names each try's folder in order, the last as
      // the fallback.
      const expected =
        '${{ ' +
        ids
          .slice(0, -1)
          .map(
            (id, k) =>
              `steps.${id}.outcome == 'success' && '.ci-admission-${folders[k]}' || `,
          )
          .join('') +
        `'.ci-admission-${folders[ids.length - 1]}' }}`;
      expect(select.env.CHECKOUT_PATH, name).toBe(expected);
      // The link step resolves the local action's path to the chosen folder.
      for (const attempt of folders.slice(0, ids.length)) {
        const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-admission-'));
        try {
          for (const source of folders) {
            const checkout = path.join(cwd, `.ci-admission-${source}`);
            fs.mkdirSync(checkout);
            fs.writeFileSync(path.join(checkout, 'marker'), source);
          }
          const result = spawnSync('bash', ['-ec', select.run], {
            cwd,
            env: {...process.env, CHECKOUT_PATH: `.ci-admission-${attempt}`},
            encoding: 'utf8',
          });
          expect(result.status, result.stderr).toBe(0);
          expect(
            fs.readFileSync(path.join(cwd, '.ci-admission/marker'), 'utf8'),
            name,
          ).toBe(attempt);
        } finally {
          fs.rmSync(cwd, {recursive: true, force: true});
        }
      }
    }
  });

  it('never give a retry the folder the try before it left behind', () => {
    // A timed-out first try can leave a half-written repository, or its git
    // still running; a second try in the same folder then fails on its index
    // or its HEAD. The workspace (path .) is a folder like any other.
    expect(twoTries.length).toBeGreaterThan(0);
    const wrong = twoTries
      .filter(({first, between, again}) => {
        const folder = first.with?.path ?? '.';
        if ((again.with?.path ?? '.') !== folder) return between.length !== 0;
        const [clear] = between;
        const clearName = /third$/.test(again.id) ? CLEAR_SECOND : CLEAR;
        return !(
          between.length === 1 &&
          clear.name === clearName &&
          clear.if === `steps.${first.id}.outcome == 'failure'` &&
          clear.run === `bash -c "$CLEAR_FIRST_TRY" - ${folder} || true`
        );
      })
      .map(({where}) => where);
    expect(wrong).toEqual([]);
  });

  it('keep every workflow file under 500,000 bytes, below the 512 KiB limit', () => {
    // GitHub starts no job of a workflow file over 512 KiB.
    const dir = path.join(root, '.github/workflows');
    const large = fs
      .readdirSync(dir)
      .filter(file => /\.ya?ml$/.test(file))
      .map(file => [file, fs.statSync(path.join(dir, file)).size])
      .filter(([, size]) => size >= 500_000);
    expect(large).toEqual([]);
  });

  it('write one clear script in every workflow that clears a folder', () => {
    const files = [
      ...new Set(
        twoTries
          .filter(({between}) => between.some(step => step.name === CLEAR))
          .map(({where}) => where.split(' ')[0]),
      ),
    ];
    expect(files).toEqual(expect.arrayContaining(['ci.yml', 'deploy.yml']));
    for (const file of files) {
      const workflow = yaml.parse(
        fs.readFileSync(path.join(root, '.github/workflows', file), 'utf8'),
      );
      expect(workflow.env?.CLEAR_FIRST_TRY, file).toBe(ci.env.CLEAR_FIRST_TRY);
    }
  });

  /** The workflow's clear script, and the run line of each clear step. */
  const clearScript = () => {
    const runs = new Set(
      twoTries.flatMap(({between}) =>
        between.filter(step => step.name === CLEAR).map(step => step.run),
      ),
    );
    expect(runs.size).toBeGreaterThan(0);
    expect(typeof ci.env.CLEAR_FIRST_TRY).toBe('string');
    return {script: ci.env.CLEAR_FIRST_TRY, runs: [...runs]};
  };

  /** Runs one clear step's line as the step would, in `workspace`. */
  const runClear = (run, workspace, script) =>
    spawnSync('bash', ['-ec', run], {
      cwd: workspace,
      env: {
        ...process.env,
        GITHUB_WORKSPACE: workspace,
        CLEAR_FIRST_TRY: script,
      },
      encoding: 'utf8',
    });

  it('clear only the first try’s folder, its hidden files included', () => {
    const {script, runs} = clearScript();
    for (const run of runs) {
      const folder = run.split(' - ')[1].replace(/ \|\| true$/, '');
      const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'clear-try-'));
      try {
        const target = path.join(workspace, folder);
        fs.mkdirSync(path.join(target, '.git'), {recursive: true});
        fs.writeFileSync(path.join(target, '.git/index.lock'), '');
        fs.writeFileSync(path.join(target, 'file'), '');
        fs.mkdirSync(path.join(workspace, '.other'));
        const result = runClear(run, workspace, script);
        expect(result.status, result.stderr).toBe(0);
        expect(fs.readdirSync(target), folder).toEqual([]);
        // The workspace itself stays, empty; a subfolder's siblings stay.
        expect(fs.readdirSync(workspace).sort(), folder).toEqual(
          folder === '.' ? [] : ['.other', folder].sort(),
        );
      } finally {
        fs.rmSync(workspace, {recursive: true, force: true});
      }
    }
  });

  it('keep its job going under strict error handling, even when it fails', () => {
    // A job whose shell is bash -euo pipefail, and a folder that is not there.
    const {script, runs} = clearScript();
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'clear-strict-'));
    try {
      for (const run of runs) {
        const result = spawnSync(
          'bash',
          ['-euo', 'pipefail', '-c', `${run}\necho next step`],
          {
            cwd: workspace,
            env: {
              ...process.env,
              GITHUB_WORKSPACE: workspace,
              CLEAR_FIRST_TRY: script,
            },
            encoding: 'utf8',
          },
        );
        expect(result.status, `${run}: ${result.stderr}`).toBe(0);
        expect(result.stdout).toContain('next step');
      }
    } finally {
      fs.rmSync(workspace, {recursive: true, force: true});
    }
  });

  it('clear nothing when a step names no folder', () => {
    const {script} = clearScript();
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'clear-none-'));
    try {
      fs.writeFileSync(path.join(workspace, 'file'), '');
      const result = spawnSync('bash', ['-c', script, '-', ''], {
        env: {...process.env, GITHUB_WORKSPACE: workspace},
        encoding: 'utf8',
      });
      expect(result.status).not.toBe(0);
      expect(fs.readdirSync(workspace)).toEqual(['file']);
    } finally {
      fs.rmSync(workspace, {recursive: true, force: true});
    }
  });

  const spawnGitStandIn = (cwd, name, bashCopy) => {
    // A renamed copy of Bash can still report `bash` in /proc. Set the
    // Linux process name explicitly and signal when it is in place.
    const args = bashCopy
      ? ['-c', 'echo ready; while :; do sleep 1; done']
      : [
          '-e',
          'process.title = process.argv[1]; console.log("ready"); setInterval(() => {}, 1000);',
          name,
        ];
    return spawn(bashCopy ?? process.execPath, args, {
      cwd,
      stdio: ['ignore', 'pipe', 'inherit'],
    });
  };

  const waitForStandIn = async child => {
    await once(child.stdout, 'readable');
    expect(child.stdout.read()?.toString(), 'Git stand-in readiness').toBe(
      'ready\n',
    );
  };

  it('stop a git the first try left running in its folder, and only there', async ({
    skip,
  }) => {
    const {script, runs} = clearScript();
    const run = runs.find(each => each.includes(' - .test-scope '));
    expect(run).toBeDefined();
    const workspace = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), 'clear-git-')),
    );
    const target = path.join(workspace, '.test-scope');
    const sibling = path.join(workspace, '.other');
    for (const dir of [target, sibling]) fs.mkdirSync(dir);
    let bashCopy;
    if (process.platform !== 'linux') {
      // Without /proc, pgrep looks for the name of the executable.
      bashCopy = path.join(workspace, 'git');
      fs.copyFileSync(
        fs.realpathSync(
          spawnSync('bash', ['-c', 'command -v bash'], {
            encoding: 'utf8',
          }).stdout.trim(),
        ),
        bashCopy,
      );
      fs.chmodSync(bashCopy, 0o755);
      if (spawnSync(bashCopy, ['-c', 'exit 0']).status !== 0) {
        fs.rmSync(workspace, {recursive: true, force: true});
        skip('this machine does not run a copy of bash');
      }
    }
    const inside = spawnGitStandIn(target, 'git', bashCopy);
    const outside = spawnGitStandIn(sibling, 'git', bashCopy);
    const done = child => child.exitCode !== null || child.signalCode !== null;
    const exited = child =>
      done(child)
        ? Promise.resolve(true)
        : Promise.race([
            new Promise(resolve => child.once('exit', () => resolve(true))),
            new Promise(resolve =>
              setTimeout(() => resolve(done(child)), 5000),
            ),
          ]);
    try {
      await Promise.all([inside, outside].map(waitForStandIn));
      expect([done(inside), done(outside)], 'stand-ins alive first').toEqual([
        false,
        false,
      ]);
      const result = runClear(run, workspace, script);
      expect(result.status, result.stderr).toBe(0);
      expect(await exited(inside), result.stderr).toBe(true);
      expect(done(outside)).toBe(false);
      expect(fs.existsSync(sibling)).toBe(true);
      expect(fs.readdirSync(target)).toEqual([]);
    } finally {
      inside.kill();
      outside.kill();
      fs.rmSync(workspace, {recursive: true, force: true});
    }
  });

  it('without /proc, clear the workspace itself and keep its own shell running', async ({
    skip,
  }) => {
    // Forces the pgrep and lsof branch that runs where there is no /proc.
    // Linux procps pgrep lists the script's own shell, whose folder is the
    // workspace; macOS pgrep leaves out its ancestors.
    for (const tool of ['pgrep', 'lsof'])
      if (spawnSync('bash', ['-c', `command -v ${tool}`]).status !== 0)
        skip(`this machine has no ${tool}`);
    const {script, runs} = clearScript();
    const noProc = script.replace('[ -r /proc/self/cwd ]', 'false');
    expect(noProc).not.toBe(script);
    const run = runs.find(each => each.includes(' - . '));
    expect(run).toBeDefined();
    const workspace = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), 'clear-self-')),
    );
    fs.writeFileSync(path.join(workspace, 'left-behind'), '');
    let bashCopy;
    if (process.platform !== 'linux') {
      bashCopy = path.join(os.tmpdir(), `git-${process.pid}`, 'git');
      fs.mkdirSync(path.dirname(bashCopy), {recursive: true});
      fs.copyFileSync(
        fs.realpathSync(
          spawnSync('bash', ['-c', 'command -v bash'], {
            encoding: 'utf8',
          }).stdout.trim(),
        ),
        bashCopy,
      );
      fs.chmodSync(bashCopy, 0o755);
    }
    const inside = spawnGitStandIn(workspace, 'git', bashCopy);
    const done = child => child.exitCode !== null || child.signalCode !== null;
    const exited = child =>
      done(child)
        ? Promise.resolve(true)
        : Promise.race([
            new Promise(resolve => child.once('exit', () => resolve(true))),
            new Promise(resolve =>
              setTimeout(() => resolve(done(child)), 5000),
            ),
          ]);
    try {
      await waitForStandIn(inside);
      expect(done(inside), 'stand-in alive first').toBe(false);
      const result = spawnSync('bash', ['-ec', run.replace(' || true', '')], {
        cwd: workspace,
        env: {
          ...process.env,
          GITHUB_WORKSPACE: workspace,
          CLEAR_FIRST_TRY: noProc,
        },
        encoding: 'utf8',
      });
      expect(result.status, result.stderr).toBe(0);
      expect(await exited(inside), result.stderr).toBe(true);
      expect(fs.readdirSync(workspace)).toEqual([]);
    } finally {
      inside.kill();
      fs.rmSync(workspace, {recursive: true, force: true});
      if (bashCopy)
        fs.rmSync(path.dirname(bashCopy), {recursive: true, force: true});
    }
  });

  it('stop a left-behind git from /proc, with no pgrep on the path', async ({
    skip,
  }) => {
    // A runner image without procps: the script reads /proc on its own.
    if (!fs.existsSync('/proc/self/cwd')) skip('this machine has no /proc');
    const {script, runs} = clearScript();
    const run = runs.find(each => each.includes(' - .test-scope '));
    const workspace = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), 'clear-proc-')),
    );
    const tools = path.join(workspace, 'tools');
    const target = path.join(workspace, '.test-scope');
    const sibling = path.join(workspace, '.other');
    for (const dir of [tools, target, sibling]) fs.mkdirSync(dir);
    const which = name =>
      spawnSync('bash', ['-c', `command -v ${name}`], {
        encoding: 'utf8',
      }).stdout.trim();
    // Only what the step needs: no pgrep, no lsof.
    for (const tool of [
      'bash',
      'cat',
      'readlink',
      'find',
      'rm',
      'sed',
      'sleep',
    ])
      fs.symlinkSync(which(tool), path.join(tools, tool));
    const children = [
      spawnGitStandIn(target, 'git'),
      spawnGitStandIn(target, 'git-remote-https'),
      spawnGitStandIn(sibling, 'git'),
    ];
    const [inside, insideHelper, outside] = children;
    const done = child => child.exitCode !== null || child.signalCode !== null;
    const exited = child =>
      done(child)
        ? Promise.resolve(true)
        : Promise.race([
            new Promise(resolve => child.once('exit', () => resolve(true))),
            new Promise(resolve =>
              setTimeout(() => resolve(done(child)), 5000),
            ),
          ]);
    const read = file => {
      try {
        return fs.readFileSync(file, 'utf8').trim();
      } catch {
        return '(gone)';
      }
    };
    const processes = () =>
      children
        .map(child => {
          let cwd = '(gone)';
          try {
            cwd = fs.readlinkSync(`/proc/${child.pid}/cwd`);
          } catch {}
          return `${child.pid} comm=${read(`/proc/${child.pid}/comm`)} cwd=${cwd} exit=${child.exitCode ?? child.signalCode}`;
        })
        .join('; ');
    try {
      await Promise.all(children.map(waitForStandIn));
      expect(
        children.filter(done),
        `stand-ins alive first: ${processes()}`,
      ).toEqual([]);
      const result = spawnSync('bash', ['-euo', 'pipefail', '-c', run], {
        cwd: workspace,
        env: {
          PATH: tools,
          GITHUB_WORKSPACE: workspace,
          CLEAR_FIRST_TRY: script,
        },
        encoding: 'utf8',
      });
      const why = `${processes()}; step stderr: ${result.stderr}`;
      expect(result.status, why).toBe(0);
      expect(await exited(inside), why).toBe(true);
      expect(await exited(insideHelper), why).toBe(true);
      expect(done(outside), why).toBe(false);
      expect(fs.readdirSync(target), why).toEqual([]);
    } finally {
      for (const child of children) child.kill();
      fs.rmSync(workspace, {recursive: true, force: true});
    }
  });

  it('end all three tries before their job does', () => {
    const late = checkouts
      .filter(({job, step}) => {
        const cap = ci.jobs[job]['timeout-minutes'];
        return (
          retried(job) &&
          typeof cap === 'number' &&
          3 * step['timeout-minutes'] >= cap
        );
      })
      .map(({where}) => where);
    expect(late).toEqual([]);
  });

  it('give every step id once in a job', () => {
    const dup = Object.entries(ci.jobs).flatMap(([job, spec]) => {
      const ids = /** @type {any[]} */ (spec.steps ?? [])
        .map(step => step.id)
        .filter(Boolean);
      return ids
        .filter((id, i) => ids.indexOf(id) !== i)
        .map(id => `${job}: ${id}`);
    });
    expect(dup).toEqual([]);
  });
});
