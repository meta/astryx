// Copyright (c) Meta Platforms, Inc. and affiliates.

'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');

const {planMetroWorkers, availableMemory, availableCpus, cgroupCpus, cgroupMemory, workerOverride, metroWorkerPlan, parseMaxWorkers, DEFAULT_MAX_WORKERS} = require('./metroWorkers');

const GIB = 1024 ** 3;

/** A fake Linux machine: files by path, physical memory, CPUs. */
function linux(files, {total = 700 * GIB, cpus = 174} = {}) {
  return {platform: 'linux', readFile: file => files[file] ?? null, totalmem: () => total, freemem: () => total / 2, cpus: () => cpus};
}

test('planMetroWorkers: many cores and plenty of memory → side by side, but never more than the default ceiling in total', () => {
  assert.equal(DEFAULT_MAX_WORKERS, 16);
  assert.deepEqual(planMetroWorkers({available: 600 * GIB, cpus: 174, metros: 2}), {workers: 8, parallel: true, total: 16, reason: 'cap'});
  assert.deepEqual(planMetroWorkers({available: 32 * GIB, cpus: 174, metros: 2}), {workers: 8, parallel: true, total: 16, reason: 'cap'});
  assert.deepEqual(planMetroWorkers({available: 32 * GIB, cpus: 174, metros: 1}), {workers: 16, parallel: false, total: 16, reason: 'cap'});
  assert.deepEqual(planMetroWorkers({available: 16 * GIB, cpus: 174, metros: 2}), {workers: 4, parallel: true, total: 8, reason: 'memory'});
  // The ceiling is a parameter: the planner itself still sizes from memory and cores under a larger one.
  assert.deepEqual(planMetroWorkers({available: 32 * GIB, cpus: 174, metros: 2, cap: 1000}), {workers: 9, parallel: true, total: 18, reason: 'memory'});
});

test('planMetroWorkers: 8 GiB → one after another; tiny memory → one after another with 1 worker; few cores never side by side', () => {
  assert.deepEqual(planMetroWorkers({available: 8 * GIB, cpus: 174, metros: 2}), {workers: 4, parallel: false, total: 4, reason: 'tight', tightBy: 'memory'});
  assert.deepEqual(planMetroWorkers({available: 1 * GIB, cpus: 174, metros: 2}), {workers: 1, parallel: false, total: 1, reason: 'tight', tightBy: 'memory'});
  assert.deepEqual(planMetroWorkers({available: 0, cpus: 8, metros: 1}), {workers: 1, parallel: false, total: 1, reason: 'memory'});
  assert.deepEqual(planMetroWorkers({available: 600 * GIB, cpus: 3, metros: 2}), {workers: 3, parallel: false, total: 3, reason: 'tight', tightBy: 'cpus'});
});

test('planMetroWorkers: cores × memory matrix — total workers never exceed cores, memory budget or the ceiling', () => {
  // [cpus, available GiB] → [per-Metro workers, side by side] for --platform both.
  const expected = {
    '2,4': [1, false], '2,16': [2, false], '2,64': [2, false],
    '4,4': [1, false], '4,16': [2, true], '4,64': [2, true],
    '8,4': [1, false], '8,8': [4, false], '8,16': [4, true], '8,64': [4, true],
    '16,8': [4, false], '16,16': [4, true], '16,512': [8, true],
    '64,6': [3, false], '64,12': [3, true], '64,512': [8, true],
    '174,8': [4, false], '174,16': [4, true], '174,32': [8, true], '174,700': [8, true],
  };
  for (const [key, [workers, parallel]] of Object.entries(expected)) {
    const [cpus, gib] = key.split(',').map(Number);
    const plan = planMetroWorkers({available: gib * GIB, cpus, metros: 2});
    assert.deepEqual([plan.workers, plan.parallel], [workers, parallel], `${cpus} CPUs, ${gib} GiB`);
    const metros = plan.parallel ? 2 : 1;
    assert.ok(plan.total <= Math.max(1, cpus), `${key}: ≤ cores`);
    assert.ok(plan.total <= DEFAULT_MAX_WORKERS, `${key}: ≤ ceiling`);
    if (plan.total > metros) assert.ok(metros * 1.5 * GIB + plan.total * 1.5 * GIB <= gib * GIB, `${key}: within memory`);
    // One platform (preview serve --platform ios) gets at most the whole ceiling.
    assert.ok(planMetroWorkers({available: gib * GIB, cpus, metros: 1}).workers <= Math.min(cpus, DEFAULT_MAX_WORKERS));
  }
});

test('planMetroWorkers: an override sets the per-Metro count; side by side only when memory holds both', () => {
  assert.deepEqual(planMetroWorkers({available: 64 * GIB, cpus: 16, metros: 2, override: 3}), {workers: 3, parallel: true, total: 6, reason: 'set'});
  assert.deepEqual(planMetroWorkers({available: 8 * GIB, cpus: 174, metros: 2, override: 6}), {workers: 6, parallel: false, total: 6, reason: 'set'});
});

test('availableMemory: cgroup v2 limit at this process\'s cgroup or a parent, working set without inactive cache, min with MemAvailable', () => {
  const files = {
    '/proc/self/cgroup': '0::/system.slice/run-1.scope\n',
    '/proc/meminfo': `MemTotal: ${700 * 1024 * 1024} kB\nMemAvailable: ${600 * 1024 * 1024} kB\n`,
    '/sys/fs/cgroup/system.slice/run-1.scope/memory.max': 'max\n',
    '/sys/fs/cgroup/system.slice/memory.max': `${8 * GIB}\n`,
    '/sys/fs/cgroup/system.slice/memory.current': `${3 * GIB}\n`,
    '/sys/fs/cgroup/system.slice/memory.stat': `anon 1000\ninactive_file ${2 * GIB}\n`,
  };
  const memory = availableMemory(linux(files));
  assert.equal(memory.available, 7 * GIB);
  assert.equal(memory.cgroup.path, '/sys/fs/cgroup/system.slice');
  assert.match(memory.source, /cgroup v2 limit 8\.0 GB/);
  // No limit anywhere: MemAvailable.
  const free = availableMemory(linux({...files, '/sys/fs/cgroup/system.slice/memory.max': 'max\n'}));
  assert.equal(free.available, 600 * GIB);
  assert.equal(free.source, 'available memory');
  // A container with its own cgroup namespace sees "/".
  assert.equal(availableMemory(linux({'/proc/self/cgroup': '0::/\n', '/proc/meminfo': `MemAvailable: ${600 * 1024 * 1024} kB\n`, '/sys/fs/cgroup/memory.max': `${4 * GIB}\n`})).available, 4 * GIB);
});

test('availableMemory: cgroup v1 memory.limit_in_bytes; the v1 "no limit" value counts as none', () => {
  const files = {
    '/proc/self/cgroup': '12:cpu,cpuacct:/docker/abc\n9:memory:/docker/abc\n',
    '/proc/meminfo': `MemAvailable: ${100 * 1024 * 1024} kB\n`,
    '/sys/fs/cgroup/memory/docker/abc/memory.limit_in_bytes': `${6 * GIB}\n`,
    '/sys/fs/cgroup/memory/docker/abc/memory.usage_in_bytes': `${1 * GIB}\n`,
    '/sys/fs/cgroup/memory/docker/abc/memory.stat': 'total_inactive_file 0\n',
  };
  assert.equal(availableMemory(linux(files)).available, 5 * GIB);
  assert.equal(cgroupMemory(linux({...files, '/sys/fs/cgroup/memory/docker/abc/memory.limit_in_bytes': '9223372036854771712\n'}), 700 * GIB), null);
});

test('availableCpus: a cgroup CPU quota lowers the affinity count (v2 cpu.max at a parent, v1 cfs quota); none or "max" keeps it', () => {
  const v2 = {
    '/proc/self/cgroup': '0::/kubepods/pod1/ctr\n',
    '/sys/fs/cgroup/kubepods/pod1/ctr/cpu.max': 'max 100000\n',
    '/sys/fs/cgroup/kubepods/pod1/cpu.max': '350000 100000\n',
  };
  assert.equal(cgroupCpus(linux(v2)), 4);
  assert.deepEqual(availableCpus(linux(v2)), {cpus: 4, quota: 4});
  assert.deepEqual(availableCpus(linux({...v2, '/sys/fs/cgroup/kubepods/pod1/cpu.max': 'max 100000\n'})), {cpus: 174, quota: null});
  // A quota above the affinity count changes nothing; a quota under one CPU still counts as one.
  assert.deepEqual(availableCpus(linux({...v2, '/sys/fs/cgroup/kubepods/pod1/cpu.max': '50000000 100000\n'}, {cpus: 8})), {cpus: 8, quota: null});
  assert.equal(cgroupCpus(linux({...v2, '/sys/fs/cgroup/kubepods/pod1/cpu.max': '20000 100000\n'})), 1);
  const v1 = {
    '/proc/self/cgroup': '12:cpu,cpuacct:/docker/abc\n9:memory:/docker/abc\n',
    '/sys/fs/cgroup/cpu,cpuacct/docker/abc/cpu.cfs_quota_us': '200000\n',
    '/sys/fs/cgroup/cpu,cpuacct/docker/abc/cpu.cfs_period_us': '100000\n',
  };
  assert.equal(cgroupCpus(linux(v1)), 2);
  assert.equal(cgroupCpus(linux({...v1, '/sys/fs/cgroup/cpu,cpuacct/docker/abc/cpu.cfs_quota_us': '-1\n'})), null);
  // v1 mounted as /sys/fs/cgroup/cpu (no combined directory).
  assert.equal(cgroupCpus(linux({'/proc/self/cgroup': '4:cpu,cpuacct:/ci\n', '/sys/fs/cgroup/cpu/ci/cpu.cfs_quota_us': '300000\n', '/sys/fs/cgroup/cpu/ci/cpu.cfs_period_us': '100000\n'})), 3);
  // macOS and Windows: no cgroups.
  assert.deepEqual(availableCpus({platform: 'darwin', readFile: () => { throw new Error('not read'); }, cpus: () => 16}), {cpus: 16, quota: null});
});

test('metroWorkerPlan: a container (cgroup memory + CPU quota) on a many-core host is sized by the container', () => {
  const container = linux({
    '/proc/self/cgroup': '0::/\n',
    '/proc/meminfo': `MemAvailable: ${600 * 1024 * 1024} kB\n`,
    '/sys/fs/cgroup/memory.max': `${16 * GIB}\n`,
    '/sys/fs/cgroup/cpu.max': '200000 100000\n',
  });
  const plan = metroWorkerPlan({env: {}, memorySystem: container}, {metros: 2});
  assert.deepEqual([plan.workers, plan.parallel, plan.total], [2, false, 2]);
  assert.match(plan.line, /2 workers each, one after another \(few CPUs\) — 16\.0 GB free \(cgroup v2 limit 16\.0 GB\), 2 CPUs \(cgroup quota\);/);
  const big = metroWorkerPlan({env: {}, memorySystem: linux({'/proc/self/cgroup': '0::/\n', '/proc/meminfo': `MemAvailable: ${600 * 1024 * 1024} kB\n`})}, {metros: 2});
  assert.deepEqual([big.workers, big.parallel], [8, true]);
  assert.match(big.line, /^Metro: {8}8 workers each, side by side — 600\.0 GB free \(available memory\), 174 CPUs, default ceiling 16;/);
  // An explicit count is never capped by the ceiling.
  assert.equal(metroWorkerPlan({env: {ASTRYX_MAX_WORKERS: '32'}, memorySystem: linux({'/proc/self/cgroup': '0::/\n', '/proc/meminfo': `MemAvailable: ${600 * 1024 * 1024} kB\n`})}, {metros: 2}).workers, 32);
});

test('availableMemory: macOS counts half of physical memory when the OS free count is smaller', () => {
  assert.equal(availableMemory({platform: 'darwin', readFile: () => null, totalmem: () => 64 * GIB, freemem: () => GIB, cpus: () => 16}).available, 32 * GIB);
});

test('workerOverride and metroWorkerPlan: the flag wins over ASTRYX_MAX_WORKERS; bad values are usage errors', () => {
  assert.equal(workerOverride(null, {}), null);
  assert.equal(workerOverride(null, {ASTRYX_MAX_WORKERS: '5'}), 5);
  assert.equal(workerOverride(2, {ASTRYX_MAX_WORKERS: '5'}), 2);
  assert.throws(() => workerOverride(null, {ASTRYX_MAX_WORKERS: '-1'}), {name: 'UsageError', message: /ASTRYX_MAX_WORKERS -1/});
  assert.throws(() => parseMaxWorkers('1.5'), /a whole number/);
  const machine = linux({'/proc/self/cgroup': '0::/ci\n', '/proc/meminfo': `MemAvailable: ${600 * 1024 * 1024} kB\n`, '/sys/fs/cgroup/ci/memory.max': `${8 * GIB}\n`});
  const plan = metroWorkerPlan({env: {}, memorySystem: machine}, {metros: 2});
  assert.deepEqual([plan.workers, plan.parallel], [4, false]);
  assert.match(plan.line, /^Metro: {8}4 workers each, one after another \(memory is tight\) — 8\.0 GB free \(cgroup v2 limit 8\.0 GB\), 174 CPUs; --max-workers <n> or ASTRYX_MAX_WORKERS sets it$/);
});
