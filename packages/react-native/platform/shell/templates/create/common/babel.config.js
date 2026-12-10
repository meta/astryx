// Copyright (c) Meta Platforms, Inc. and affiliates.

// React Compiler (babel-plugin-react-compiler, exact pin) for this app's own sources only: automatic memoization, so a
// state change re-renders less. node_modules (the Astryx package included) and test files are not compiled; a function
// the compiler cannot handle stays as written (panicThreshold 'none').
const fs = require('fs');
const path = require('path');

// __dirname is the real path; a file can reach Babel through a symlinked path (a project under /tmp on macOS).
const app = __dirname + path.sep;
const real = file => {
  try {
    return fs.realpathSync(file);
  } catch {
    return file;
  }
};
const nodeModules = `${path.sep}node_modules${path.sep}`;
const isTest = file => /(\.test\.|[\\/](__tests__|__mocks__|__fixtures__)[\\/])/.test(file);
const compiles = file => !!file && !file.includes(nodeModules) && !isTest(file) && (file.startsWith(app) || real(file).startsWith(app));

const reactCompiler = {target: '19', panicThreshold: 'none', sources: compiles};

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    ['babel-plugin-react-compiler', reactCompiler],
    // The package's import rewrite: one import from '@astryxdesign/react-native' bundles the modules it names, not the
    // catalog (the package's README, "Bundle size").
    '@astryxdesign/react-native/babel',
  ],
};
