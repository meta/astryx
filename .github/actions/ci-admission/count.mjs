// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file How many jobs CI holds at one look, read the way the admission action
 *   reads it (spec:AST-030 FR16, DEC-16).
 * @input Two run listings (in progress, queued) and each active CI or Main
 *   run's jobs, through functions the caller passes in.
 * @output The other runs' jobs, whether a `main` check waits, the waiting and
 *   recently started pull-request runs, and a log of what each run counted.
 * @position The admission action (action.yml) imports it on every look, and
 *   a tool that grants CI capacity can run it as a command (`node count.mjs
 *   --repo <owner/name> --pr <number> [--reserved <jobs>]`), so both count CI
 *   the same way. Node built-ins only at the top level: the action's checkout
 *   holds this folder alone. The command alone imports the repository's
 *   swizzle-legs.mjs for an unlabelled pull request's legs, counting every leg
 *   when it can't.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

export const CI_CEILING = 120;
// Below this many API calls left this hour, a run starts rather than spend
// the budget every job shares.
export const BUDGET_FLOOR = 1500;
// A step that uses the admission action is named this; a waiting run is found
// by it.
export const STEP = 'Wait for room under the CI ceiling';
// ci.yml's admission job runs a step of this name when the run starts its
// widening matrices at full width, and skips it at tight width.
export const WIDE_STEP = 'Run the legs at full width';

/**
 * The leg width a run's admission picked, read from its jobs: 'full',
 * 'tight', or null while admission has not decided.
 */
export function legWidth(jobs) {
  const step = jobs
    .flatMap(job => job.steps ?? [])
    .find(item => item.name === WIDE_STEP);
  if (step?.status !== 'completed') return null;
  return step.conclusion === 'success' ? 'full' : 'tight';
}
// A pull-request run yields to a waiting `main` run for the first fifteen
// minutes of that wait. After that the `main` run still counts its whole
// peak, so a pull-request run starts only when it fits beside it
// (spec:AST-030 DEC-16).
export const MAIN_YIELD_MS = 15 * 60_000;
// A pull-request run that reaches its longest wait without room starts only
// if no other pull-request run started at its longest wait in the last ten
// minutes, about the time one run takes, and no run that has waited longer
// still waits.
export const AT_LIMIT_SPACING_MS = 10 * 60_000;
// A wait this close to the longest wait counts as one that ran out.
export const AT_LIMIT_SLACK_MS = 30_000;
// ci.yml's `room` job runs a step of this name, which says how many jobs its
// widening matrices add at full width: each `leg-widths` job's `full - tight`
// (its Node leg count follows the recorded Node times).
export const WIDEN_STEP = /^Hold (\d+) more jobs at full width$/;

/**
 * The jobs a run's widening matrices add at full width, read from its jobs,
 * or 0 when it names none (a run that plans no widening matrix).
 */
export function widenOf(jobs) {
  for (const step of jobs.flatMap(job => job.steps ?? [])) {
    const match = WIDEN_STEP.exec(step.name ?? '');
    if (match) return Number(match[1]);
  }
  return 0;
}

// Each leg of a matrix that limits its legs with `max-parallel` runs a step
// of this name, which gives that limit (`strategy.max-parallel`). GitHub lists
// the legs it holds back as queued, but they hold no runner, so a run counts
// at most that many live legs of the matrix.
export const AT_ONCE_STEP = /^Run at most (\d+) legs at once$/;

// A pull-request run without the `ci:run-swizzle` label proves the Core
// targets its own change reaches; ci.yml's `room` job runs a step of this
// name when those legs start, giving how many (spec:AST-110 DEC-3). The label
// counts its legs through `label-legs` instead.
export const SWIZZLE_STEP = /^Hold (\d+) more jobs for the swizzle proof$/;

/** The swizzle-proof legs a run announces (`SWIZZLE_STEP`), or 0. */
export function swizzleOf(jobs) {
  for (const step of jobs.flatMap(job => job.steps ?? [])) {
    const match = SWIZZLE_STEP.exec(step.name ?? '');
    if (match) return Number(match[1]);
  }
  return 0;
}

/** The matrix a job is a leg of, from its `<job> (<index>/<total>)` name. */
const matrixOf = name => /^(.+) \(\d+\/\d+\)$/.exec(name ?? '')?.[1];

/**
 * The jobs a run holds: its live jobs, with each matrix that names its
 * `max-parallel` (AT_ONCE_STEP) counted at no more legs than that.
 */
export function liveJobs(jobs) {
  const live = jobs.filter(job => LIVE.includes(job.status));
  const atOnce = new Map();
  for (const job of live) {
    const matrix = matrixOf(job.name);
    if (matrix == null) continue;
    for (const step of job.steps ?? []) {
      const match = AT_ONCE_STEP.exec(step.name ?? '');
      if (match) atOnce.set(matrix, Number(match[1]));
    }
  }
  const legs = new Map();
  let holds = 0;
  for (const job of live) {
    const matrix = matrixOf(job.name);
    if (matrix != null && atOnce.has(matrix)) {
      legs.set(matrix, (legs.get(matrix) ?? 0) + 1);
    } else {
      holds += 1;
    }
  }
  for (const [matrix, count] of legs) {
    holds += Math.min(count, atOnce.get(matrix));
  }
  return holds;
}

// The most jobs a run holds at once, by workflow: ci.yml's dispatches (the
// daily full WebKit run, and every other dispatch such as a release-check) and
// Main's runs (a push's fast checks or a unit run) from their `peak`
// (ci-admission.test.mjs), a pull-request ci.yml run from its measured most
// at the leg width its admission picked: `peak` at tight width, plus the jobs
// its matrices add (`widenOf`) at full width or while undecided. Every other
// workflow's run holds one or two slim jobs.
// One line per workflow: ci-admission.test.mjs reads each estimate from it.
// prettier-ignore
const ESTIMATE = {
  '.github/workflows/ci.yml': (run, jobs) => (run.event === 'workflow_dispatch' ? (isDailyWebKit(run) ? 10 : 48) : (legWidth(jobs) === 'tight' ? 21 : 21 + widenOf(jobs)) + swizzleOf(jobs)),
  '.github/workflows/deploy.yml': run => (run.event === 'push' ? 4 : 23),
  '.github/workflows/review-signal.yml': () => 2,
  '.github/workflows/audits-at-head.yml': () => 10,
};
export const estimate = (run, jobs = []) =>
  (ESTIMATE[run.path] ?? (() => 1))(run, jobs);
// Jobs always counted for small, unadmitted workflows: they peaked at twenty
// at once in a day's runs and rose by fourteen within two minutes in
// ninety-nine looks of a hundred (spec:AST-030 DEC-16).
export const SMALL_MOST = 18;
const ADMITTED = [
  '.github/workflows/ci.yml',
  '.github/workflows/deploy.yml',
  '.github/workflows/audits-at-head.yml',
];
const admitted = run => ADMITTED.includes(run.path);
const LIVE = ['in_progress', 'queued', 'waiting', 'pending'];
// A run's jobs appear within seconds of its admission; until then it counts at
// its planned most.
const JUST_ADMITTED_MS = 45_000;
// GitHub keeps listing some long-finished runs as queued; a run not updated in
// this long holds no runner.
const STALE_MS = 2 * 60 * 60_000;
export const short = run =>
  (run.path ?? '').replace(/^.*\//, '').replace(/\.ya?ml$/, '');
export const isPullRun = run =>
  run.event === 'pull_request' && run.path === '.github/workflows/ci.yml';
export const isMain = run =>
  ['push', 'schedule', 'workflow_dispatch'].includes(run.event) &&
  ['.github/workflows/ci.yml', '.github/workflows/deploy.yml'].includes(
    run.path,
  );
/**
 * The daily full WebKit run (webkit-daily.yml), by the name ci.yml gives it.
 * It is report-only, so it yields: while it waits, other runs count only the
 * jobs it runs and never wait for it, and it waits for a waiting `main` check
 * as a pull-request run does (it admits with `main: false`).
 */
export const isDailyWebKit = run =>
  run.event === 'workflow_dispatch' &&
  run.path === '.github/workflows/ci.yml' &&
  /^WebKit interaction of /.test(run.display_title ?? '');

/**
 * When a run's wait began and, once admitted, ended: its first wait step's
 * start and its last wait step's end.
 */
export const waitSpan = waits => {
  const times = key =>
    waits.map(step => Date.parse(step[key] ?? '')).filter(Number.isFinite);
  const began = times('started_at');
  const ended = times('completed_at');
  return {
    began: began.length ? Math.min(...began) : NaN,
    ended: ended.length ? Math.max(...ended) : NaN,
  };
};

/** A run's jobs are first read in pages of 100: one call for a run of up to 100 jobs (DEC-16). */
export const FIRST_PAGE = 100;
/** After a 502 or 504 on a page of 100, pages of 30, then 15, then 1 (readAllJobs). */
export const JOB_PAGE = 30;
const SPLIT_STATUSES = new Set([502, 504]);
const MAX_PAGES = 40;

/**
 * Every job of one run. It reads pages of FIRST_PAGE, which is one call for
 * nearly every run. For a large run GitHub can answer HTTP 502 or 504 to a
 * page and still answer smaller ones: then the run is read again from its
 * start in pages of JOB_PAGE, a page of 30 that answers 502 or 504 as its two
 * pages of 15, and a page of 15 as its single jobs. Any other failure, a
 * single job that still fails, or a read that keeps fewer jobs than GitHub's
 * `total_count` (a job that moved onto a page already read) fails the read:
 * a count is never made from part of a run.
 * @param {(perPage: number, page: number) => Promise<{jobs?: object[], total_count?: number}>} readPage
 *   one page of the run's latest jobs; a failure carries its HTTP `status`
 * @returns {Promise<{jobs: object[], calls: number}>}
 */
export async function readAllJobs(readPage) {
  const byId = new Map();
  let calls = 0;
  let total;
  // Reads the jobs of one page, splitting a page of 30 or 15 on a 502 or 504;
  // returns how many it read, which is short only at the end of the run.
  const read = async (perPage, page) => {
    calls += 1;
    try {
      const {jobs = [], total_count: count} = await readPage(perPage, page);
      if (Number.isInteger(count)) total = count;
      // A page boundary can shift between reads; the id keeps a job once.
      for (const job of jobs) byId.set(job.id ?? Symbol('job'), job);
      return jobs.length;
    } catch (error) {
      if (perPage === 1 || perPage === FIRST_PAGE) throw error;
      if (!SPLIT_STATUSES.has(error?.status)) throw error;
    }
    const size = perPage === JOB_PAGE ? 15 : 1;
    const parts = perPage / size;
    let got = 0;
    for (let part = 1; part <= parts; part += 1) {
      const n = await read(size, (page - 1) * parts + part);
      got += n;
      if (n < size || whole()) break;
    }
    return got;
  };
  // Every job GitHub counts is kept: no page after the last one is read.
  const whole = () => total !== undefined && byId.size >= total;
  const readRun = async perPage => {
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      if ((await read(perPage, page)) < perPage || whole()) return;
    }
    throw new Error(`a run with more than ${MAX_PAGES * perPage} jobs`);
  };
  try {
    await readRun(FIRST_PAGE);
  } catch (error) {
    if (!SPLIT_STATUSES.has(error?.status)) throw error;
    byId.clear();
    total = undefined;
    await readRun(JOB_PAGE);
  }
  if (total !== undefined && byId.size < total) {
    throw new Error(`read ${byId.size} of the run's ${total} jobs`);
  }
  return {jobs: [...byId.values()], calls};
}

/**
 * One page of a run's jobs through the admission action's GitHub client. A
 * page that can still be split (more than one job) is sent once without the
 * client's retries, since a 502 or 504 there repeats and readAllJobs splits the
 * page instead; any other failure sends it again with the client's retries, as
 * every read was sent before. A single job always has the retries.
 * @param {(params: object) => Promise<{data: object}>} request listJobsForWorkflowRun
 * @param {object} params the request's parameters, with per_page and page
 * @returns {Promise<object>} the page
 */
export async function readJobsPage(request, params) {
  if (params.per_page > 1) {
    try {
      return (await request({...params, request: {retries: 0}})).data;
    } catch (error) {
      if (SPLIT_STATUSES.has(error?.status)) throw error;
    }
  }
  return (await request(params)).data;
}

/**
 * One look at CI.
 * @param {object} options
 * @param {(status: string) => Promise<{runs: object[], remaining?: number}>} options.listRuns
 * @param {(runId: number) => Promise<object[] | {jobs: object[], calls: number}>} options.listJobs
 *   a run's jobs, alone (one call) or with the calls the read made (readAllJobs)
 * @param {number | null} options.selfId this run's id, left out of the count
 * @param {boolean} options.main whether the looking run is a `main` check
 * @param {number} options.maxWaitMs a pull-request run's longest wait
 * @param {() => Promise<number>} [options.ownWaitStart] when the looking `main`
 *   run began waiting, on GitHub's clock
 * @returns {Promise<{lowBudget?: number, others: number, large: number, small: number, smallBy: Record<string, number>, mainWaiting: boolean, pullWaiters: {id: number, began: number}[], startedAtLimit: {id: number, ago: number}[], counted: string[], stale: number, calls: number}>}
 */
export async function countLook({
  listRuns,
  listJobs,
  selfId,
  main,
  maxWaitMs,
  ownWaitStart = async () => NaN,
}) {
  const seen = new Set();
  let large = 0;
  let small = 0;
  let mainWaiting = false;
  let calls = 0;
  // Pull-request runs that started at their longest wait lately, and those
  // still waiting, by when their wait began.
  const startedAtLimit = [];
  const pullWaiters = [];
  // What each run counted, logged on every look.
  const counted = [];
  const smallBy = {};
  let stale = 0;
  for (const status of ['in_progress', 'queued']) {
    calls += 1;
    const {runs, remaining} = await listRuns(status);
    if (Number.isFinite(remaining) && remaining < BUDGET_FLOOR) {
      return {lowBudget: remaining, calls};
    }
    for (const run of runs) {
      if (seen.has(run.id) || run.id === selfId) continue;
      seen.add(run.id);
      if (Date.now() - Date.parse(run.updated_at ?? '') > STALE_MS) {
        stale += 1;
        continue;
      }
      if (!admitted(run)) {
        small += estimate(run);
        smallBy[short(run)] = (smallBy[short(run)] ?? 0) + estimate(run);
        continue;
      }
      const listed = await listJobs(run.id);
      const jobs = Array.isArray(listed) ? listed : listed.jobs;
      calls += Array.isArray(listed) ? 1 : listed.calls;
      // A CI run waits in `room`, then in `admission`.
      const waits = jobs
        .flatMap(job => job.steps ?? [])
        .filter(step => step.name === STEP);
      const span = waitSpan(waits);
      if (waits.some(step => step.status === 'in_progress')) {
        if (isPullRun(run)) pullWaiters.push({id: run.id, began: span.began});
        // Still waiting for room. A `main` run holds its whole peak, ahead of
        // this one. A pull-request run holds what it runs: the job that waits,
        // its Storybook build, which starts beside it, and its superseded-runs
        // sweep, which starts with the run. `main` runs queue
        // by when they began waiting, both read on GitHub's clock, a tie going
        // to the lower run id: a `main` run that began after this one holds
        // only what it runs, so of two waiting `main` runs exactly one counts
        // the other's peak.
        // The daily full WebKit run waits behind every other run.
        const mainRun = isMain(run) && !isDailyWebKit(run);
        const mine = main && mainRun ? await ownWaitStart() : NaN;
        const ahead =
          !main ||
          !(span.began > mine || (span.began === mine && run.id > selfId));
        const holds =
          mainRun && ahead ? estimate(run) : Math.max(1, liveJobs(jobs));
        if (mainRun && !main && !(Date.now() - span.began >= MAIN_YIELD_MS))
          mainWaiting = true;
        large += holds;
        counted.push(`${short(run)} ${run.id} ${run.event}: ${holds} waiting`);
        continue;
      }
      if (
        isPullRun(run) &&
        span.ended - span.began >= maxWaitMs - AT_LIMIT_SLACK_MS
      ) {
        // Out of time: it started only once its admission job succeeded.
        // Until admission decides, it ranks as a waiter; a run CI was full
        // for never started.
        const decided = jobs.find(
          job => job.name === 'admission' && job.status === 'completed',
        );
        if (decided == null) pullWaiters.push({id: run.id, began: span.began});
        else if (
          decided.conclusion === 'success' &&
          Date.now() - span.ended < AT_LIMIT_SPACING_MS
        ) {
          startedAtLimit.push({id: run.id, ago: Date.now() - span.ended});
        }
      }
      const live = liveJobs(jobs);
      const ended = waits
        .map(step => Date.parse(step.completed_at ?? ''))
        .filter(Number.isFinite);
      const admittedAt = ended.length > 0 ? Math.max(...ended) : NaN;
      const fresh = Date.now() - admittedAt < JUST_ADMITTED_MS;
      const holds = fresh ? Math.max(live, estimate(run, jobs)) : live;
      large += holds;
      counted.push(
        `${short(run)} ${run.id} ${run.event}: ${holds}${fresh && holds > live ? ` (admitted just now, ${live} live)` : ' live'}`,
      );
    }
  }
  return {
    others: large + Math.max(small, SMALL_MOST),
    large,
    small,
    smallBy,
    mainWaiting,
    pullWaiters,
    startedAtLimit,
    counted,
    stale,
    calls,
  };
}

function ghJson(path) {
  try {
    return JSON.parse(
      execFileSync('gh', ['api', path], {
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      }),
    );
  } catch (error) {
    // gh names the HTTP status on stderr ("HTTP 502"); readAllJobs splits on it.
    const status = /HTTP (\d{3})/.exec(String(error.stderr ?? ''))?.[1];
    if (status) error.status = Number(status);
    throw error;
  }
}

/**
 * A pull-request run's peak as ci.yml's admission step declares it: its
 * pull-request `peak` plus the jobs each of the pull request's labels adds
 * (`label-legs`), plus, without `ci:run-swizzle`, the swizzle legs its own
 * change starts (`auto-legs`, swizzle-legs.mjs `autoLegs`). Read from the
 * workflow itself, so the sizes live in one place.
 * @param {string} workflow ci.yml's text
 * @param {string[]} labels
 * @param {number} [autoLegs]
 */
export function pullRequestPeak(workflow, labels, autoLegs = 0) {
  const peak =
    /peak: \$\{\{ github\.event_name == 'workflow_dispatch' && (?:\d+|\([^)]*\)) \|\| (\d+) \}\}/.exec(
      workflow,
    );
  const legs = /label-legs: '([^']*)'/.exec(workflow);
  if (!peak || !legs)
    throw new Error("ci.yml's admission step has no peak or label-legs.");
  const extra = JSON.parse(legs[1]);
  return labels.reduce(
    (total, label) => total + (extra[label] ?? 0),
    Number(peak[1]) + (labels.includes('ci:run-swizzle') ? 0 : autoLegs),
  );
}

/**
 * The command a capacity tool runs: one look, read through `gh api`, as a
 * pull-request run sees CI. `--pr` takes the run's peak from that pull
 * request's labels and ci.yml; `--peak` sets it instead; `--main` looks as a
 * `main` check. `--reserved` adds jobs the tool has granted that do not show
 * yet, and `--run` leaves out the pull request's own run if it already waits. It prints one JSON line and exits 0, or 2 when a lookup fails, which
 * the tool reads as no room.
 */
async function main() {
  const argv = process.argv.slice(2);
  const value = name => {
    const at = argv.indexOf(name);
    return at === -1 ? undefined : argv[at + 1];
  };
  const repo = value('--repo');
  const pr = value('--pr');
  const reserved = Number(value('--reserved') ?? 0);
  // The pull request's own CI run, if it already waits: left out, as
  // admission leaves itself out, so its jobs are not counted twice.
  const runId = value('--run') == null ? null : Number(value('--run'));
  const usage = () => {
    console.error(
      'usage: count.mjs --repo <owner/name> (--pr <number> | --peak <jobs>) [--reserved <jobs>] [--run <id>] [--main]',
    );
    process.exit(2);
  };
  if (!repo || !Number.isInteger(reserved) || reserved < 0) usage();
  const isMainCheck = argv.includes('--main');
  try {
    let peak = Number(value('--peak'));
    // Every API call this command makes, the labels read included.
    let labelCalls = 0;
    if (value('--peak') == null && pr != null) {
      labelCalls = 1;
      const workflow = fs.readFileSync(
        fileURLToPath(new URL('../../workflows/ci.yml', import.meta.url)),
        'utf8',
      );
      const labels = ghJson(`repos/${repo}/pulls/${pr}`).labels.map(
        label => label.name,
      );
      // The swizzle legs the pull request's own change starts, counted as
      // admission counts them (every leg when the scope can't be read).
      let auto = 0;
      if (!labels.includes('ci:run-swizzle')) {
        // Every leg when the planner or the files can't be read, as admission.
        auto = 8;
        try {
          const {autoLegs} = await import(
            new URL('../../scripts/swizzle-legs.mjs', import.meta.url).href
          );
          const files = [];
          for (let page = 1; page <= 30; page += 1) {
            labelCalls += 1;
            const batch = ghJson(
              `repos/${repo}/pulls/${pr}/files?per_page=100&page=${page}`,
            );
            files.push(...batch.map(file => file.filename));
            if (batch.length < 100) break;
          }
          ({legs: auto} = await autoLegs(files));
        } catch {
          auto = 8;
        }
      }
      peak = pullRequestPeak(workflow, labels, auto);
    }
    if (!Number.isInteger(peak) || peak < 1) usage();
    const look = await countLook({
      listRuns: async status => ({
        runs: ghJson(`repos/${repo}/actions/runs?status=${status}&per_page=100`)
          .workflow_runs,
      }),
      listJobs: async id =>
        readAllJobs(async (perPage, page) =>
          ghJson(
            `repos/${repo}/actions/runs/${id}/jobs?filter=latest&per_page=${perPage}&page=${page}`,
          ),
        ),
      selfId: runId,
      main: isMainCheck,
      maxWaitMs: (isMainCheck ? 120 : 12) * 60_000,
    });
    const others = look.others + reserved;
    console.log(
      JSON.stringify({
        others,
        reserved,
        peak,
        ceiling: CI_CEILING,
        fits: others + peak <= CI_CEILING && (isMainCheck || !look.mainWaiting),
        mainWaiting: look.mainWaiting,
        calls: look.calls + labelCalls,
        counted: look.counted,
      }),
    );
  } catch (error) {
    console.error(`CI could not be counted: ${error.message}`);
    process.exit(2);
  }
}

// Real paths on both sides: Node keeps a symlinked path as typed in argv but
// resolves the module's own URL.
if (
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await main();
