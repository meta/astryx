// Copyright (c) Meta Platforms, Inc. and affiliates.

// How many Metro workers this CLI asks for, sized from MEMORY, not cores. Metro's default is about one transform worker
// per core, and `preview bundle --platform both` runs two Metros at once: on a 174-core runner that is ~350 workers,
// ~20 GB resident within seconds, and an OOM kill in an 8 GiB container. Every path in this CLI that starts Metro
// (`preview bundle`, `preview serve`, `preview share`, the `preview` dev server, `run`'s dev server) asks this module for
// `--max-workers` and, when it starts more than one Metro, whether they may run side by side.
//
// Budget: each Metro's main process (the module graph) and each worker are counted at ~1.5 GB. Available memory is the
// smallest of what the kernel says is available (/proc/meminfo MemAvailable) and what the cgroup still allows
// (v2 memory.max − working set, v1 memory.limit_in_bytes − working set, at this process's cgroup and every parent),
// never os.totalmem() alone. CPUs are the cores this process may use: os.availableParallelism() (the affinity mask)
// and, on Linux, the cgroup CPU quota (v2 cpu.max, v1 cpu.cfs_quota_us / cpu.cfs_period_us) at this process's cgroup and
// every parent, rounded up. Memory alone is not a ceiling on a big box: with hundreds of GB free, a worker per core
// still adds up to tens of GB while a preview bundle stops getting faster after a handful of transform workers, so the
// default never goes above DEFAULT_MAX_WORKERS across every Metro running at once (measured: the CHANGELOG entry).
// An explicit `--max-workers <n>` or ASTRYX_MAX_WORKERS sets the per-Metro count and skips that ceiling.
'use strict';

const path = require('path');
const {UsageError} = require('./io');

const GIB = 1024 ** 3;
/** One Metro transform worker's budget. */
const WORKER_BYTES = 1.5 * GIB;
/** One Metro main process's budget (graph, serializer, the CLI around it). */
const MAIN_BYTES = 1.5 * GIB;
/** Side by side only when each Metro still gets at least this many workers; otherwise one after another. */
const MIN_PARALLEL_WORKERS = 2;
/** The default ceiling on transform workers across every Metro running at once (an override is not capped). */
const DEFAULT_MAX_WORKERS = 16;
const ENV = 'ASTRYX_MAX_WORKERS';
const FLAG = '--max-workers';

function realSystem() {
  const fs = require('fs');
  const os = require('os');
  return {
    platform: process.platform,
    readFile: file => {
      try {
        return fs.readFileSync(file, 'utf8');
      } catch {
        return null;
      }
    },
    totalmem: () => os.totalmem(),
    freemem: () => os.freemem(),
    cpus: () => (typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length),
  };
}

/** `/proc/self/cgroup` → [{version, root, relative}] for the memory (v1) or unified (v2) hierarchy, or cpu (v1). */
function cgroupPlaces(system, v1Controller) {
  const self = system.readFile('/proc/self/cgroup');
  if (!self) return [];
  const places = [];
  for (const line of self.split('\n')) {
    const [, controllers, relative] = /^\d+:([^:]*):(.*)$/.exec(line.trim()) ?? [];
    if (relative === undefined) continue;
    if (controllers === '') places.push({version: 2, root: '/sys/fs/cgroup', relative});
    else if (controllers.split(',').includes(v1Controller)) places.push({version: 1, root: `/sys/fs/cgroup/${controllers}`, fallbackRoot: `/sys/fs/cgroup/${v1Controller}`, relative});
  }
  return places;
}

/** A cgroup directory and each parent up to the mount (a container with its own cgroup namespace sees "/"). */
function cgroupDirs(root, relativePath) {
  const dirs = [];
  let relative = path.posix.normalize(relativePath || '/');
  for (;;) {
    dirs.push(path.posix.join(root, relative));
    if (relative === '/' || relative === '.') break;
    relative = path.posix.dirname(relative);
  }
  return dirs;
}

/**
 * The tightest cgroup CPU quota over this process's cgroup and its parents, in CPUs (quota / period, rounded up, at
 * least 1), or null when none applies. v2 cpu.max "<quota|max> <period>"; v1 cpu.cfs_quota_us (-1 = none) and
 * cpu.cfs_period_us, under /sys/fs/cgroup/cpu,cpuacct or /sys/fs/cgroup/cpu.
 */
function cgroupCpus(system) {
  let best = null;
  for (const place of cgroupPlaces(system, 'cpu')) {
    const roots = place.version === 2 ? [place.root] : [place.root, place.fallbackRoot];
    for (const root of roots) {
      for (const dir of cgroupDirs(root, place.relative)) {
        let quota = null;
        let period = null;
        if (place.version === 2) {
          const [q, p] = (system.readFile(path.posix.join(dir, 'cpu.max')) ?? '').trim().split(/\s+/);
          quota = q === 'max' ? null : numberOrNull(q);
          period = numberOrNull(p) ?? 100000;
        } else {
          const q = Number(String(system.readFile(path.posix.join(dir, 'cpu.cfs_quota_us')) ?? '').trim());
          quota = Number.isFinite(q) && q > 0 ? q : null;
          period = numberOrNull(system.readFile(path.posix.join(dir, 'cpu.cfs_period_us'))) ?? 100000;
        }
        if (quota === null || !(quota > 0) || !(period > 0)) continue;
        const cpus = Math.max(1, Math.ceil(quota / period));
        if (best === null || cpus < best) best = cpus;
      }
    }
  }
  return best;
}

/** The CPUs this process may use: the affinity count, lowered by a Linux cgroup CPU quota. {cpus, quota}. */
function availableCpus(system = realSystem()) {
  const affinity = Math.max(1, Math.floor(system.cpus()) || 1);
  const quota = system.platform === 'linux' ? cgroupCpus(system) : null;
  return {cpus: quota !== null && quota < affinity ? quota : affinity, quota: quota !== null && quota < affinity ? quota : null};
}

/** A worker count from a flag or the environment: a whole number ≥ 1, else a message naming where it came from. */
function parseMaxWorkers(value, where = FLAG) {
  const text = String(value).trim();
  if (!/^\d+$/.test(text) || Number(text) < 1) throw new UsageError(`${where} ${value}: a whole number of Metro workers, 1 or more`);
  return Number(text);
}

function numberOrNull(text) {
  if (text === null || text === undefined) return null;
  const trimmed = String(text).trim();
  if (trimmed === '' || trimmed === 'max') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** `key value` lines (memory.stat, /proc/meminfo) → {key: number}. */
function statLines(text) {
  const result = {};
  for (const line of (text ?? '').split('\n')) {
    const match = /^(\w+):?\s+(\d+)/.exec(line.trim());
    if (match) result[match[1]] = Number(match[2]);
  }
  return result;
}

/**
 * The tightest cgroup memory limit over this process's cgroup and its parents, with the room left under it
 * (limit − working set; the working set leaves out inactive page cache, which the kernel reclaims first).
 * Returns {limit, room, version, path} or null when no limit applies (no cgroup, or limits above physical memory).
 */
function cgroupMemory(system, total) {
  let best = null;
  for (const place of cgroupPlaces(system, 'memory')) {
    const files = place.version === 2
      ? {roots: [place.root], limitFile: 'memory.max', usageFile: 'memory.current', inactive: 'inactive_file'}
      : {roots: ['/sys/fs/cgroup/memory'], limitFile: 'memory.limit_in_bytes', usageFile: 'memory.usage_in_bytes', inactive: 'total_inactive_file'};
    for (const root of files.roots) {
      for (const dir of cgroupDirs(root, place.relative)) {
        const limit = numberOrNull(system.readFile(path.posix.join(dir, files.limitFile)));
        // v1 writes "no limit" as a page-rounded 2^63; any limit at or above physical memory is no limit here.
        if (limit === null || limit <= 0 || (total && limit >= total)) continue;
        const usage = numberOrNull(system.readFile(path.posix.join(dir, files.usageFile))) ?? 0;
        const inactive = statLines(system.readFile(path.posix.join(dir, 'memory.stat')))[files.inactive] ?? 0;
        const working = Math.max(0, usage - inactive);
        const room = Math.max(0, limit - working);
        if (!best || room < best.room) best = {limit, room, version: place.version, path: dir};
      }
    }
  }
  return best;
}

/**
 * The memory Metro may use now: {available, total, cgroup, source}. Linux: min(MemAvailable, the cgroup's room).
 * Elsewhere (macOS, Windows) the OS's free count leaves out reclaimable cache (macOS reports a few hundred MB free on a
 * busy 64 GB Mac), so half of physical memory stands in when that is larger.
 */
function availableMemory(system = realSystem()) {
  const total = system.totalmem();
  if (system.platform === 'linux') {
    const meminfo = statLines(system.readFile('/proc/meminfo'));
    const host = meminfo.MemAvailable !== undefined ? meminfo.MemAvailable * 1024 : system.freemem();
    const cgroup = cgroupMemory(system, total);
    if (cgroup && cgroup.room < host) return {available: cgroup.room, total, cgroup, source: `cgroup v${cgroup.version} limit ${gb(cgroup.limit)}`};
    return {available: host, total, cgroup, source: 'available memory'};
  }
  return {available: Math.max(system.freemem(), total / 2), total, cgroup: null, source: 'half of memory'};
}

/**
 * The plan for `metros` Metro processes that could run side by side (2 for `--platform both`):
 * {workers (per Metro), parallel, total, reason}. Without an override: side by side when each Metro gets at least
 * MIN_PARALLEL_WORKERS workers within memory, its share of the cores and its share of `cap`; else one after another with
 * clamp(1, floor((available − one main) / per worker), cpus, cap). With an override: that many workers per Metro, side
 * by side only when memory holds every Metro with them. `reason`: 'set', 'memory' (memory decided), 'cpus', 'cap' or
 * 'tight' (one after another because two did not fit).
 */
function planMetroWorkers({available, cpus, metros = 1, override = null, cap = DEFAULT_MAX_WORKERS}) {
  const cores = Math.max(1, Math.floor(cpus) || 1);
  const count = Math.max(1, Math.floor(metros) || 1);
  const fit = n => Math.floor((available - n * MAIN_BYTES) / WORKER_BYTES);
  if (override !== null && override !== undefined) {
    const parallel = count > 1 && fit(count) >= count * override;
    return {workers: override, parallel, total: parallel ? count * override : override, reason: 'set'};
  }
  const ceiling = Math.max(1, Math.floor(cap) || 1);
  const pick = limits => {
    const value = Math.min(...Object.values(limits));
    return {value, reason: Object.keys(limits).find(key => limits[key] === value)};
  };
  let tightBy = null;
  if (count > 1) {
    const each = pick({memory: Math.floor(fit(count) / count), cpus: Math.floor(cores / count), cap: Math.floor(ceiling / count)});
    if (each.value >= MIN_PARALLEL_WORKERS) return {workers: each.value, parallel: true, total: each.value * count, reason: each.reason};
    tightBy = each.reason;
  }
  const one = pick({memory: fit(1), cpus: cores, cap: ceiling});
  const workers = Math.max(1, one.value);
  return {workers, parallel: false, total: workers, reason: count > 1 ? 'tight' : one.reason, ...(tightBy ? {tightBy} : null)};
}

/** The override from `--max-workers` (already parsed) or ASTRYX_MAX_WORKERS, or null. */
function workerOverride(option, env = {}) {
  if (option !== null && option !== undefined) return option;
  const raw = env[ENV];
  if (raw === undefined || raw === '') return null;
  return parseMaxWorkers(raw, ENV);
}

/**
 * The whole decision for a verb: {workers, parallel, total, line}. `io.memorySystem` replaces the machine in tests.
 * `line` is the one line the verb prints.
 */
function metroWorkerPlan(io, {metros = 1, option = null} = {}) {
  const system = io.memorySystem ?? realSystem();
  const override = workerOverride(option, io.env ?? {});
  const memory = availableMemory(system);
  const {cpus, quota} = availableCpus(system);
  const plan = planMetroWorkers({available: memory.available, cpus, metros, override});
  const per = `${plan.workers} ${plan.workers === 1 ? 'worker' : 'workers'}${metros > 1 ? ' each' : ''}`;
  const cpuText = `${cpus} ${cpus === 1 ? 'CPU' : 'CPUs'}${quota !== null ? ' (cgroup quota)' : ''}`;
  const capText = plan.reason === 'cap' ? `, default ceiling ${DEFAULT_MAX_WORKERS}` : '';
  const why = plan.reason === 'set' ? (option !== null && option !== undefined ? FLAG : ENV) : `${gb(memory.available)} free (${memory.source}), ${cpuText}${capText}`;
  const order = metros > 1 ? (plan.parallel ? ', side by side' : `, one after another (${plan.reason === 'set' ? 'memory holds one at a time' : plan.tightBy === 'cpus' ? 'few CPUs' : 'memory is tight'})`) : '';
  const {tightBy, ...result} = plan;
  return {...result, memory, cpus, line: `Metro:        ${per}${order} — ${why}; ${FLAG} <n> or ${ENV} sets it`};
}

function gb(bytes) {
  return `${(bytes / GIB).toFixed(1)} GB`;
}

module.exports = {WORKER_BYTES, MAIN_BYTES, MIN_PARALLEL_WORKERS, DEFAULT_MAX_WORKERS, ENV, FLAG, parseMaxWorkers, availableMemory, availableCpus, cgroupCpus, cgroupMemory, planMetroWorkers, workerOverride, metroWorkerPlan};
