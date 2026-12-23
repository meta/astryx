// Copyright (c) Meta Platforms, Inc. and affiliates.

// The `react-native` topic `astryx docs` serves when a project installs this package (astryx.integration.mjs `docs`):
// what the package is, its component docs, how an app's native projects are generated, and the command line. Facts only; the README has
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
        {type: 'prose', text: `Install ${name} with its peers (react, react-native). Components import from the package root, apart from a few the component docs name with their entry (the navigation and host components); each opt-in native capability is its own entry (\`${name}/camera\`, \`/media\`, \`/microphone\`, \`/pdf\`, \`/photos\`, \`/web\`) and is linked only when the app's package.json lists it under \`astryx.capabilities\`. The native controls (\`/controls\`), the navigation hosts (\`/navigation\`) and core (storage, files, network, haptics, clipboard, permissions, glass, symbols) link in every app.`},
      ],
    },
    {
      id: 'components',
      title: 'Component docs',
      content: [
        {type: 'prose', text: `{@command component <Name>} answers from ${name}: what the component is for, its React Native props (a prop one platform alone offers says so) and, where the component has them, code examples, then where it differs from the web component and what it adds on iOS and Android. The examples ship with the package, beside each component's doc. They are code to read and copy into an app, and they render only in an app on a device or a simulator.`},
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
