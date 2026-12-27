// Copyright (c) Meta Platforms, Inc. and affiliates.

// The package as an Astryx CLI integration (`astryx.integration.mjs` beside package.json is how `@astryxdesign/cli`
// finds one: a project that declares this package as a dependency loads it, config entry or not). It contributes what
// the integration contract carries — a docs topic (`astryx docs react-native`), the component docs (`astryx component
// <Name>`: each component's `<Name>.doc.mjs` beside its source), the agent-docs lines, the command its users type, and
// a discover source — and no code: the React Native commands are this package's own bin, `astryx-react-native`
// (platform/cli/index.js). The contract's keys: `components`, `templates`, `codemods`, `docs`,
// `themes`, `experimental`, `agentDocs`, `issuesUrl`, `docsiteUrl`, `cliCommand`, `providerId`, `base`; named exports
// `debug`, `gapReport`, `discover`. The package is a base (`base`): an app that installs it and no Core reads it as its
// base. It declares no adapters, so it serves content only (astryx.integration.test.mjs).
// `cliCommand` is NOT set: in the Astryx CLI's contract it is the prefix users type to run the ASTRYX CLI (the CLI
// prints every follow-up with it, `<cliCommand> docs …`), not this package's bin — `astryx-react-native docs` is an
// unknown verb (exit 2). The CLI's own default prefix is right for our users; the agent-doc line names our bin.
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {name, version, description} = require('./package.json');

/** @type {import('./astryx.integration').AstryxIntegrationManifest} */
export default {
  /** The package is a base that serves content only: it declares no adapters. */
  base: {},
  /** Reference topics `astryx docs` serves beside the built-in ones: `platform/docs/cli/react-native.doc.mjs`. */
  docs: './platform/docs/cli',
  /** Component docs `astryx component <Name>` serves: `src/<Folder>/<Name>.doc.mjs`, each beside its `<Name>.tsx`. */
  components: './src',
  /** What the CLI appends to the agent block it manages in a project that installs this package. */
  agentDocs: {
    append: [
      `${name}: ios/ and android/ are generated, never hand-edited. Run \`npx astryx-react-native shell\` after changing astryx.shell in package.json.`,
      'Run `npx astryx-react-native doctor` when a build or install fails: one line per item with its fix (`--json` for a script).',
      'React Native commands are the package\'s own bin, `astryx-react-native <verb>` (`--help` lists them); `astryx` has none.',
    ],
  },
};

/**
 * What `astryx discover` shows for this package: one package, this version, its one topic. A static source — the
 * package knows only itself — so `complete` is false and the CLI's own sources add the rest.
 * @type {import('./astryx.integration').DiscoverSource}
 */
export async function discover() {
  return {
    schemaVersion: 1,
    source: {name, generatedAt: new Date().toISOString(), complete: false},
    packages: [
      {
        package: name,
        integration: name,
        aliases: ['react-native', 'rn'],
        description,
        latest: version,
        versions: [{version, publishedAt: null, prerelease: /-/.test(version), status: 'current'}],
        contributions: [
          {kind: 'doc', name: 'react-native', title: 'Astryx for React Native', summary: 'The package, its generated app shells and its command line.', keywords: ['react-native', 'ios', 'android', 'shell', 'doctor']},
          {kind: 'agent-doc', name: 'react-native', summary: 'The commands an agent runs in a React Native app on the platform.'},
        ],
      },
    ],
  };
}
