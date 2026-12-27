// Copyright (c) Meta Platforms, Inc. and affiliates.

// The CLI's injectable environment and its exit-code errors. A verb's `run(argv, io)` reads and writes the world
// through `io` only (never `process`, `os`, `child_process` or `fetch` directly), so a test runs it against a fake
// machine; `defaultIo()` is the real one. The dispatcher (index.js) maps a thrown error to an exit code: `UsageError`
// → 2, `EnvironmentError` → 3, anything else → 1 (the verb's failure). A verb throws a BARE message ("Xcode is not
// installed"): the dispatcher prefixes it with the verb's name, so a verb that prefixes its own prints it twice.
'use strict';

const EXIT = Object.freeze({OK: 0, FAILURE: 1, USAGE: 2, ENVIRONMENT: 3});

/** A wrong flag, a missing value, an unknown verb: the dispatcher prints the message and the verb's usage, exit 2. */
class UsageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UsageError';
    this.exitCode = EXIT.USAGE;
  }
}

/** The machine lacks what the verb needs (a tool, a version, a port): the message says what to install, exit 3. */
class EnvironmentError extends Error {
  constructor(message) {
    super(message);
    this.name = 'EnvironmentError';
    this.exitCode = EXIT.ENVIRONMENT;
  }
}

/**
 * The real machine. Every member is read at call time (not captured here), so a test that stubs `process.stdout.write`
 * around an older entry point still sees the output.
 */
function defaultIo() {
  return {
    stdout: {write: chunk => process.stdout.write(chunk)},
    stderr: {write: chunk => process.stderr.write(chunk)},
    cwd: () => process.cwd(),
    env: process.env,
    platform: process.platform,
    arch: process.arch,
    nodeVersion: process.version,
    homedir: () => require('os').homedir(),
    networkInterfaces: () => require('os').networkInterfaces(),
    /** A verb runs a tool through this (child_process.spawnSync's shape) so a test replaces the tools it probes. */
    spawnSync: (...args) => require('child_process').spawnSync(...args),
    /** A long-running tool (Metro, a build): child_process.spawn's shape. */
    spawn: (...args) => require('child_process').spawn(...args),
    /** The network: the global fetch. */
    fetch: (...args) => globalThis.fetch(...args),
    /** The clock, in milliseconds since the epoch. */
    now: () => Date.now(),
    /** Waits `ms` milliseconds. */
    sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
    /** Runs `handler` on SIGINT/SIGTERM (a long-running verb stops its child); returns the function that unregisters it. */
    onSignal: handler => {
      const signals = ['SIGINT', 'SIGTERM'];
      const listeners = signals.map(signal => [signal, () => handler(signal)]);
      for (const [signal, listener] of listeners) process.on(signal, listener);
      return () => {
        for (const [signal, listener] of listeners) process.off(signal, listener);
      };
    },
    /** Resolves true when nothing listens on the TCP port (it is bound and released). */
    portFree: port => new Promise(resolve => {
      const server = require('net').createServer();
      server.once('error', () => resolve(false));
      server.listen(port, () => server.close(() => resolve(true)));
    }),
  };
}

/** A fake machine for tests: output is collected, the environment and platform are what the test says. */
function captureIo(overrides = {}) {
  const out = [];
  const err = [];
  const {cwd, env, platform, arch, nodeVersion, homedir, networkInterfaces, spawnSync, spawn, fetch, portFree, now, sleep, onSignal, ...rest} = overrides;
  const noTools = () => ({status: 1, error: new Error('no tools in a captured io'), stdout: '', stderr: ''});
  const handlers = [];
  return {
    stdout: {write: chunk => (out.push(String(chunk)), true)},
    stderr: {write: chunk => (err.push(String(chunk)), true)},
    /** `cwd` and `homedir` may be given as the folder itself or as a function. */
    cwd: typeof cwd === 'function' ? cwd : () => cwd ?? process.cwd(),
    env: env ?? {},
    platform: platform ?? process.platform,
    arch: arch ?? process.arch,
    nodeVersion: nodeVersion ?? process.version,
    homedir: typeof homedir === 'function' ? homedir : () => homedir ?? '/captured-home',
    networkInterfaces: networkInterfaces ?? (() => ({})),
    spawnSync: spawnSync ?? noTools,
    spawn: spawn ?? (() => { throw new Error('no tools in a captured io'); }),
    fetch: fetch ?? (async () => { throw new Error('no network in a captured io'); }),
    portFree: portFree ?? (async () => true),
    now: now ?? (() => 0),
    sleep: sleep ?? (async () => {}),
    /** Signal handlers are collected, never registered; a test fires one with `io.signal('SIGINT')`. */
    onSignal: onSignal ?? (handler => {
      handlers.push(handler);
      return () => handlers.splice(handlers.indexOf(handler), 1);
    }),
    signal: name => handlers.forEach(handler => handler(name)),
    ...rest, // anything else a verb reads through io
    /** What the run wrote so far. */
    get out() {
      return out.join('');
    },
    get err() {
      return err.join('');
    },
  };
}

module.exports = {EXIT, UsageError, EnvironmentError, defaultIo, captureIo};
