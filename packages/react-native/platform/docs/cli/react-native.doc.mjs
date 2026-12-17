// Copyright (c) Meta Platforms, Inc. and affiliates.

// The `react-native` topic `astryx docs` serves when a project installs this package (astryx.integration.mjs `docs`):
// what the package is, how an app's native projects are generated, and the command line. Facts only; the README has
// the detail.
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {name, version} = require('../../../package.json');

/** @type {import('../../../astryx.integration').ReferenceDoc} */
export default {
  type: 'generic',
  name: 'react-native',
  title: 'Astryx for React Native',
  description: `${name} ${version}: the components, the native platform layer with opt-in capabilities, the configuration plugin, and the command line that generates and checks an app's native projects.`,
  category: 'platforms',
  keywords: ['react-native', 'ios', 'android', 'shell', 'doctor', 'native'],
  sections: [
    {
      id: 'package',
      title: 'One package',
      content: [
        {type: 'prose', text: `Install ${name} with its peers (react, react-native). Components import from the package root; each native capability is its own entry (\`${name}/storage\`, \`/camera\`, \`/controls\`, \`/media\`, \`/microphone\`, \`/navigation\`, \`/pdf\`, \`/photos\`, \`/web\`) and is linked only when the app's package.json lists it under \`astryx.capabilities\`.`},
      ],
    },
    {
      id: 'shell',
      title: 'Generated native projects',
      content: [
        {type: 'prose', text: 'An app on the platform is JavaScript only: its ios/ and android/ folders are generated from the `astryx.shell` block in package.json and never committed or hand-edited.'},
        {type: 'code', lang: 'sh', code: '{@pm exec astryx-react-native shell}          # write ios/ and android/\n{@pm exec astryx-react-native shell --check}  # regenerate to memory and diff (exit 1 on a hand edit)'},
      ],
    },
    {
      id: 'cli',
      title: 'Command line',
      content: [
        {type: 'prose', text: 'The React Native commands are this package\'s own bin, `astryx-react-native <verb>`; the `astryx` command has no React Native commands. `--help` lists the verbs, `<verb> --help` its flags, `--version` the package version. Exit codes: 0 done, 1 the verb failed, 2 usage, 3 the machine lacks a tool the verb needs.'},
        {type: 'code', lang: 'sh', code: '{@pm exec astryx-react-native doctor}         # what the machine and the app need, one line per item with its fix\n{@pm exec astryx-react-native doctor --json}  # the same as data'},
      ],
    },
  ],
};
