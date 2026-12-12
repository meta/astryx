// Copyright (c) Meta Platforms, Inc. and affiliates.

// The one Watchman rule every dev Metro follows — shared by the `preview` (bundle) and `run` (dev server) verbs. In a shell where the
// Watchman client crashes or hangs (a sandboxed shell cannot write its LaunchAgent: `watchman version` exits 1 with a crash trace), Metro's crawl waits forever instead of falling
// back — seen in a demo: a bundle at 0% CPU for 3.5 minutes. So every Metro is started only after this probe, with
// `resolver.useWatchman: false` when it says no, and one line says so.
'use strict';

const {metroLookupSource} = require('./metroLookup');

/** How long `watchman version` gets to answer. */
const WATCHMAN_PROBE_MS = 3000;
/** Environment overrides that turn Watchman off without probing (`ASTRYX_WATCHMAN=0`). */
const WATCHMAN_OFF_ENV = ['ASTRYX_WATCHMAN'];

/**
 * `{ok: true}` when `watchman version` answers 0 within 3 s (run directly, no shell; a hung one is killed), else
 * `{ok: false, why}`. `ASTRYX_WATCHMAN=0` turns it off without asking.
 */
function watchmanUsable(io) {
  const env = io.env ?? {};
  for (const name of WATCHMAN_OFF_ENV) if (env[name] === '0') return {ok: false, why: `${name}=0`};
  const r = io.spawnSync('watchman', ['version'], {env, timeout: WATCHMAN_PROBE_MS, killSignal: 'SIGKILL', stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8'});
  if (r.error?.code === 'ENOENT') return {ok: false, why: 'watchman is not installed'};
  if (r.error?.code === 'ETIMEDOUT' || r.signal) return {ok: false, why: `watchman did not answer within ${WATCHMAN_PROBE_MS / 1000} s`};
  if (r.error) return {ok: false, why: `watchman could not run (${r.error.code ?? r.error.message})`};
  if (r.status !== 0) return {ok: false, why: `watchman version exited ${r.status}`};
  return {ok: true};
}

/** The one line said when Watchman is off. */
const watchmanOffLine = why => `watchman off (${why}): Metro crawls the project with Node (slower on big projects)`;

/**
 * The text of a Metro config file that loads the project's own config and turns Watchman off: written beside the
 * project by the verb that starts Metro (`--config <file>`), removed when that Metro is gone. `pid` is the owner's.
 */
function watchmanOffConfigSource({verb, pid}) {
  return `// Written by astryx-react-native ${verb} (Watchman off) while Metro runs; removed afterwards.
// owner-pid: ${pid}
'use strict';
const path = require('path');
${metroLookupSource(`astryx-react-native ${verb}: cannot find Metro (the react-native CLI\u2019s bundler) in this project`)}
module.exports = async function astryxWatchmanOffConfig(defaults) {
  const found = await metro().resolveConfig(undefined, __dirname);
  if (!found || found.isEmpty) throw new Error(\`No Metro config found in \${__dirname}\`);
  let config = found.config;
  if (typeof config === 'function') config = await config(defaults);
  config = (await config) ?? {};
  // Watchman does not answer in this shell (the verb probed \`watchman version\`): Metro's own crawler and watcher instead of a wait that never ends.
  return {...config, resolver: {...(config.resolver ?? {}), useWatchman: false}};
};
`;
}

module.exports = {WATCHMAN_PROBE_MS, WATCHMAN_OFF_ENV, watchmanUsable, watchmanOffLine, watchmanOffConfigSource};
